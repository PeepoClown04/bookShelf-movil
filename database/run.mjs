#!/usr/bin/env node
// database/run.mjs — ejecutor en Node puro de los scripts mongosh de database/.
//
// Reemplaza a database/run.sh + compose.yaml: sin Docker y sin mongosh, los
// scripts corren tal cual contra MongoDB Atlas (el despliegue acordado).
//
// Comandos:
//   schema        aplica los validadores $jsonSchema (database/schema/0*.js)
//   seed          carga la semilla idempotente (database/seed/seed.js)
//   reject        prueba que los validadores rechacen lo inválido
//                 (database/schema/probar-rechazo.js)
//   reset         vacía las colecciones (database/reset.js)
//   all           schema → seed
//   --self-check  verificación sin red del puente y del parseo de database/**/*.js
//
// Invocación exacta. La cadena de conexión vive solo en el .env del backend;
// este archivo no abre ni parsea ningún .env: eso lo hace Node.
//   node --env-file=apps/api/.env database/run.mjs all
//   node database/run.mjs --self-check
//
// Variables de entorno: MONGO_URI (obligatoria), MONGODB_DB (opcional;
// por defecto "bookshelf").
//
// Cómo funciona: los scripts están escritos al estilo mongosh (síncronos:
// try/catch alrededor de insertOne, conteos interpolados en strings), pero el
// driver de Node es asíncrono. Un worker thread posee el MongoClient y un
// puente SharedArrayBuffer + Atomics convierte cada llamada en síncrona para
// el script. Cada .js corre en un contexto vm con globals de mongosh: db (un
// Proxy que resuelve colecciones por nombre), ObjectId, ISODate, EJSON,
// print y printjson.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Worker } from 'node:worker_threads';
import { EJSON, ObjectId as RealObjectId } from 'bson';

const DB_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.dirname(DB_DIR);
const DB_NAME_DEFAULT = 'bookshelf';
const DATA_CAP = 8 * 1024 * 1024; // capacidad del puente por respuesta, en bytes
const OP_TIMEOUT_MS = 5 * 60 * 1000; // techo por operación (red lenta incluida)

const relPath = (file) => path.relative(ROOT, file).split(path.sep).join('/');

// ---------------------------------------------------------------------------
// Worker del puente: posee el MongoClient y resuelve una operación por vez.
// ---------------------------------------------------------------------------
const WORKER_SOURCE = String.raw`
'use strict';
const { parentPort, workerData } = require('node:worker_threads');
const mongodb = require('mongodb');
const bson = require('bson');
const MongoClient = mongodb.MongoClient;
const EJSON = bson.EJSON;

const sig = new Int32Array(workerData.sig);
const data = new Uint8Array(workerData.data);
const encoder = new TextEncoder();

let client = null;
let database = null;

// Un worker que muere (módulo ausente, error fatal) avisa por el SAB antes de
// salir: así la espera síncrona del main no necesita eventos del event loop.
// Va antes de los require: un require que falla es exactamente este caso.
process.on('uncaughtException', fatalReply);
process.on('unhandledRejection', fatalReply);
function fatalReply(error) {
  const bytes = encoder.encode(JSON.stringify({
    message: error && error.message ? error.message : String(error),
  }));
  data.set(bytes);
  Atomics.store(sig, 1, bytes.byteLength);
  Atomics.store(sig, 0, 2);
  Atomics.notify(sig, 0);
}

// Convierte resultados con getters (UpdateResult, BulkWriteResult, Collection)
// en objetos planos conservando ObjectId, Date y demás tipos BSON intactos.
function plainify(value) {
  if (value == null) return value;
  const type = typeof value;
  if (type !== 'object') return value;
  if (value._bsontype || value instanceof Date) return value;
  if (Array.isArray(value)) return value.map(plainify);
  const out = {};
  for (let level = value; level && level !== Object.prototype; level = Object.getPrototypeOf(level)) {
    for (const key of Object.keys(level)) {
      if (key in out) continue;
      const descriptor = Object.getOwnPropertyDescriptor(level, key);
      if (!descriptor) continue;
      if (descriptor.get) {
        try {
          const got = value[key];
          if (typeof got !== 'function') out[key] = plainify(got);
        } catch (error) { /* getter no disponible: se omite */ }
      } else if (descriptor.value !== undefined && typeof descriptor.value !== 'function') {
        out[key] = plainify(descriptor.value);
      }
    }
  }
  return out;
}

function parseArgs(msg) {
  return msg.argsJson == null ? [] : EJSON.parse(msg.argsJson, { relaxed: false });
}

function reply(ok, value) {
  let json;
  try {
    json = EJSON.stringify(ok ? plainify(value) : value, null, null, { relaxed: false });
  } catch (error) {
    ok = false;
    json = JSON.stringify({ message: 'respuesta no serializable: ' + error.message });
  }
  let bytes = encoder.encode(json);
  if (bytes.byteLength > data.byteLength) {
    ok = false;
    bytes = encoder.encode(JSON.stringify({
      message: 'respuesta de ' + bytes.byteLength + ' bytes, mayor que el puente (' + data.byteLength + ')',
    }));
  }
  data.set(bytes);
  Atomics.store(sig, 1, bytes.byteLength);
  Atomics.store(sig, 0, ok ? 1 : 2);
  Atomics.notify(sig, 0);
}

function fail(error) {
  reply(false, {
    message: error && error.message ? error.message : String(error),
    code: error && error.code,
  });
}

async function handle(msg) {
  try {
    if (msg.op === 'init') {
      client = new MongoClient(msg.uri, { appName: 'database-run.mjs', serverSelectionTimeoutMS: 15000 });
      await client.connect();
      database = client.db(msg.dbName);
      reply(true, { ok: true });
      return;
    }
    if (msg.op === 'close') {
      reply(true, { ok: true });
      const closing = client;
      client = null;
      if (closing) await closing.close();
      return;
    }
    if (msg.op === 'db') {
      // getCollectionNames y getCollectionInfos son ayudantes del shell, no del
      // driver: database[method] es undefined y el script revienta con un error opaco.
      if (msg.method === 'getCollectionNames') {
        const infos = await database.listCollections().toArray();
        reply(true, infos.map((info) => info.name));
        return;
      }
      if (msg.method === 'getCollectionInfos') {
        // El filtro importa: sin el, la lista viene completa y el que llama lee
        // la primera coleccion del cluster en vez de la que pregunto.
        const infoArgs = parseArgs(msg);
        reply(true, await database.listCollections(infoArgs[0] ?? {}).toArray());
        return;
      }
      // En el shell el comando se llama runCommand; en el driver, command.
      if (msg.method === 'runCommand') {
        const commandArgs = parseArgs(msg);
        reply(true, await database.command.apply(database, commandArgs));
        return;
      }
      // createCollection devuelve el objeto Collection del driver, que es cíclico y
      // no cruza el puente. El shell devuelve lo mismo que un comando: { ok: 1 }.
      if (msg.method === 'createCollection') {
        const createArgs = parseArgs(msg);
        await database.createCollection.apply(database, createArgs);
        reply(true, { ok: 1, name: String(createArgs[0]) });
        return;
      }
      const dbMethod = database[msg.method];
      if (typeof dbMethod !== 'function') {
        throw new Error('database/run.mjs: Db.' + msg.method + ' no existe en el driver de Node');
      }
      const args = parseArgs(msg);
      reply(true, await dbMethod.apply(database, args));
      return;
    }
    if (msg.op === 'coll') {
      const collection = database.collection(msg.coll);
      // En el driver, getIndexes se llama indexes; el shell conserva el nombre viejo.
      const collMethod = msg.method === 'getIndexes' ? 'indexes' : msg.method;
      const collFn = collection[collMethod];
      if (typeof collFn !== 'function') {
        throw new Error('database/run.mjs: Collection.' + msg.method + ' no existe en el driver de Node');
      }
      const args = parseArgs(msg);
      reply(true, await collFn.apply(collection, args));
      return;
    }
    if (msg.op === 'cursor') {
      const collection = database.collection(msg.coll);
      const options = msg.optsJson == null ? {} : EJSON.parse(msg.optsJson, { relaxed: false });
      let cursor;
      if (msg.type === 'aggregate') {
        const pipeline = msg.pipelineJson == null ? [] : EJSON.parse(msg.pipelineJson, { relaxed: false });
        const aggregateOptions = { ...(options.aggregate || {}) };
        if (options.allowDiskUse != null) aggregateOptions.allowDiskUse = options.allowDiskUse;
        cursor = collection.aggregate(pipeline, aggregateOptions);
      } else {
        const findOptions = {};
        if (msg.projectionJson != null) findOptions.projection = EJSON.parse(msg.projectionJson, { relaxed: false });
        const filter = msg.filterJson == null ? {} : EJSON.parse(msg.filterJson, { relaxed: false });
        cursor = collection.find(filter, findOptions);
      }
      if (options.sort) cursor = cursor.sort(options.sort);
      if (options.limit != null) cursor = cursor.limit(options.limit);
      if (options.skip != null) cursor = cursor.skip(options.skip);
      if (options.hint) cursor = cursor.hint(options.hint);
      if (msg.final === 'explain') {
        reply(true, await cursor.explain.apply(cursor, msg.finalArgs || []));
      } else {
        reply(true, await cursor.toArray());
      }
      return;
    }
    fail(new Error('operación desconocida del puente: ' + msg.op));
  } catch (error) {
    fail(error);
  }
}

parentPort.on('message', (msg) => { handle(msg); });
`;

// ---------------------------------------------------------------------------
// Puente (lado main): script síncrono + worker asíncrono.
// ---------------------------------------------------------------------------
class Bridge {
  static async start(uri, dbName) {
    const sig = new SharedArrayBuffer(8);
    const data = new SharedArrayBuffer(DATA_CAP);
    const worker = new Worker(WORKER_SOURCE, { eval: true, workerData: { sig, data } });
    const bridge = new Bridge(sig, data, worker);
    try {
      bridge.call({ op: 'init', uri, dbName });
    } catch (error) {
      worker.terminate();
      throw new Error('no se pudo conectar a MongoDB: ' + (error && error.message ? error.message : String(error)));
    }
    return bridge;
  }

  #sig;
  #data;
  #worker;

  constructor(sig, data, worker) {
    this.#sig = new Int32Array(sig);
    this.#data = data;
    this.#worker = worker;
  }

  // Síncrono a propósito: el script mongosh llama sin await y el worker
  // responde vía SharedArrayBuffer; un worker que muere escribe su error en
  // el SAB antes de salir, así que no hace falta ceder el event loop.
  call(op) {
    const sig = this.#sig;
    const message = { ...op };
    if (op.args !== undefined) {
      message.argsJson = EJSON.stringify(op.args, null, null, { relaxed: false });
      delete message.args;
    }
    Atomics.store(sig, 0, 0);
    this.#worker.postMessage(message);
    const deadline = Date.now() + OP_TIMEOUT_MS;
    for (;;) {
      const state = Atomics.wait(sig, 0, 0, 1000);
      if (state === 'ok' || state === 'not-equal') break;
      if (Date.now() > deadline) throw new Error('tiempo agotado esperando la respuesta de MongoDB');
    }
    const length = Atomics.load(sig, 1);
    let payload;
    try {
      const json = new TextDecoder().decode(new Uint8Array(this.#data, 0, length));
      payload = toNumbers(EJSON.parse(json, { relaxed: false }));
    } catch (error) {
      throw new Error('respuesta corrupta del puente: ' + error.message);
    }
    if (Atomics.load(sig, 0) === 2) {
      const error = new Error(payload.message || 'operación de MongoDB fallida');
      if (payload.code != null) error.code = payload.code;
      throw error;
    }
    return payload;
  }

  close() {
    try {
      this.call({ op: 'close' });
    } catch { /* el cierre nunca debe romper la corrida */ }
    this.#worker.unref();
  }
}

// EJSON en modo estricto reconstruye los enteros como Int32/Long; mongosh los
// ve como números ("deletedCount === 1", "upsertedCount === 1").
function toNumbers(value) {
  if (value == null || typeof value !== 'object') return value;
  const bsonType = value._bsontype;
  if (bsonType === 'Int32' || bsonType === 'Double') return value.valueOf();
  if (bsonType === 'Long') {
    const n = value.toNumber();
    return Number.isSafeInteger(n) ? n : value;
  }
  if (bsonType || value instanceof Date) return value;
  if (Array.isArray(value)) return value.map(toNumbers);
  for (const key of Object.keys(value)) value[key] = toNumbers(value[key]);
  return value;
}

// ---------------------------------------------------------------------------
// Globals de mongosh.
// ---------------------------------------------------------------------------
const DB_METHODS = new Set([
  'command', 'runCommand', 'getCollectionNames', 'getCollectionInfos',
  'listCollections', 'createCollection', 'dropCollection', 'dropDatabase',
  'renameCollection', 'getCollection', 'collection', 'createIndex', 'dropIndex',
]);
const CURSOR_METHODS = new Set(['find', 'aggregate']);

function makeCursorProxy(call, collName, type, firstArgs) {
  const state = {
    filter: type === 'find' ? firstArgs[0] ?? {} : undefined,
    projection: type === 'find' ? firstArgs[1] ?? null : null,
    pipeline: type === 'aggregate' ? firstArgs[0] ?? [] : undefined,
    opts: {},
  };
  const chain = {
    sort(spec) { state.opts.sort = spec; return chain; },
    limit(n) { state.opts.limit = n; return chain; },
    skip(n) { state.opts.skip = n; return chain; },
    project(spec) { state.projection = spec; return chain; },
    hint(spec) { state.opts.hint = spec; return chain; },
    allowDiskUse(flag) { state.opts.allowDiskUse = flag; return chain; },
    maxTimeMS(ms) { state.opts.maxTimeMS = ms; return chain; },
    pretty() { return chain; },
    toArray() { return finish('toArray'); },
    explain(...args) { return finish('explain', args); },
  };
  function finish(final, finalArgs = []) {
    const op = {
      op: 'cursor',
      coll: collName,
      type,
      final,
      finalArgs,
      optsJson: EJSON.stringify(state.opts, null, null, { relaxed: false }),
    };
    if (type === 'find') {
      op.filterJson = EJSON.stringify(state.filter, null, null, { relaxed: false });
      if (state.projection != null) {
        op.projectionJson = EJSON.stringify(state.projection, null, null, { relaxed: false });
      }
    } else {
      op.pipelineJson = EJSON.stringify(state.pipeline, null, null, { relaxed: false });
    }
    return call(op);
  }
  return new Proxy(chain, {
    get(target, prop) {
      if (typeof prop !== 'string') return undefined;
      if (prop === 'then') return undefined;
      if (prop in target) return target[prop];
      throw new Error('database/run.mjs: cursor.' + prop + ' no está soportado en el puente');
    },
  });
}

function makeCollectionProxy(collName, call) {
  return new Proxy({}, {
    get(_target, prop) {
      if (typeof prop !== 'string') return undefined;
      if (prop === 'then') return undefined;
      if (prop === 'collectionName') return collName;
      if (CURSOR_METHODS.has(prop)) {
        return (...args) => makeCursorProxy(call, collName, prop, args);
      }
      return (...args) => call({ op: 'coll', coll: collName, method: prop, args });
    },
  });
}

// Para una propiedad que no es método del Db, db.<prop> es la colección: así
// db.books.insertMany(...) funciona como en mongosh.
function makeDbProxy(call) {
  return new Proxy({}, {
    get(_target, prop) {
      if (typeof prop !== 'string') return undefined;
      if (prop === 'then') return undefined;
      // mongosh devuelve un objeto Collection; acá es el mismo proxy que db.<colección>,
      // porque el puente solo puede devolver valores planos.
      if (prop === 'getCollection' || prop === 'collection') {
        return (name) => makeCollectionProxy(String(name), call);
      }
      if (DB_METHODS.has(prop)) return (...args) => call({ op: 'db', method: prop, args });
      return makeCollectionProxy(prop, call);
    },
  });
}

// Formato mongosh: ObjectId("..."), ISODate("..."), claves sin comillas.
function shellFormat(value, indent = 0) {
  const pad = ' '.repeat(indent);
  if (value === null) return 'null';
  if (value === undefined) return 'undefined';
  const type = typeof value;
  if (type === 'string') return "'" + value.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
  if (type === 'number' || type === 'boolean' || type === 'bigint') return String(value);
  if (type !== 'object') return String(value);
  if (value instanceof Date) return 'ISODate("' + value.toISOString() + '")';
  if (value._bsontype === 'ObjectId') return 'ObjectId("' + value.toHexString() + '")';
  if (value._bsontype === 'Long') return String(value.toNumber());
  if (value._bsontype === 'Int32' || value._bsontype === 'Double') return String(value.valueOf());
  if (value._bsontype) return EJSON.stringify(value, null, null, { relaxed: true });
  if (Array.isArray(value)) {
    if (value.length === 0) return '[]';
    const lines = value.map((item) => pad + '  ' + shellFormat(item, indent + 2));
    return '[\n' + lines.join(',\n') + '\n' + pad + ']';
  }
  const keys = Object.keys(value);
  if (keys.length === 0) return '{}';
  const lines = keys.map((key) => {
    const name = /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key) ? key : JSON.stringify(key);
    return pad + '  ' + name + ': ' + shellFormat(value[key], indent + 2);
  });
  return '{\n' + lines.join(',\n') + '\n' + pad + '}';
}

function makeGlobals(call) {
  const db = makeDbProxy(call);
  const print = (...args) => console.log(...args.map((a) => (typeof a === 'string' ? a : shellFormat(a))));

  // Patrones compartidos por los validadores de database/schema/0*.js: cada
  // archivo los declaraba por su cuenta con el mismo valor; acá viven una sola
  // vez y se entregan a los scripts por el global patrones.
  const patrones = {
    UUID_PATTERN: "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$",
    AUTHOR_KEY_PATTERN: "^[a-z0-9.,'-]+( [a-z0-9.,'-]+)*$",
    ISBN_PATTERN: "^[0-9]{13}$",
    SHA256_PATTERN: "^[0-9a-f]{64}$",
  };

  // Alta o actualización del validador de una colección: create si la colección
  // no existe, collMod si ya está. Es el bloque idéntico que repetían los cinco
  // archivos de database/schema/0*.js; el throw de la guarda es el mismo texto
  // que ellos ya usaban.
  const aplicarValidador = (nombreColeccion, validator) => {
    if (!db.getCollectionNames().includes(nombreColeccion)) {
      // El validador se aplica con el comando `create`, el mismo camino que ya
      // se verificó llevando el documento entero hasta el servidor.
      db.runCommand({
        create: nombreColeccion,
        validator,
        validationLevel: "strict",
        validationAction: "error",
      });
      const info = db.getCollectionInfos({ name: nombreColeccion })[0];
      if (!info || !info.options || !info.options.validator) {
        throw new Error(nombreColeccion + ": la colección quedó sin validador, la base estaría abierta");
      }
      print(nombreColeccion + ": colección creada con su validador");
    } else {
      db.runCommand({
        collMod: nombreColeccion,
        validator,
        validationLevel: "strict",
        validationAction: "error",
      });
      print(nombreColeccion + ": validador actualizado con collMod");
    }
  };

  return {
    db,
    print,
    printjson: (value) => console.log(shellFormat(value)),
    // Función normal, no método abreviado: un método no tiene [[Construct]] y los
    // scripts usan tanto ObjectId(x) como new ObjectId(), igual que en el shell.
    ObjectId: function ObjectId(value) {
      return value === undefined ? new RealObjectId() : new RealObjectId(value);
    },
    ISODate: function ISODate(value) {
      return value === undefined ? new Date() : new Date(value);
    },
    EJSON,
    console,
    patrones,
    aplicarValidador,
  };
}

// ---------------------------------------------------------------------------
// Ejecución de scripts y comandos.
// ---------------------------------------------------------------------------
function runScript(bridge, file) {
  const code = fs.readFileSync(file, 'utf8');
  const script = new vm.Script(code, { filename: file });
  const context = vm.createContext(makeGlobals((op) => bridge.call(op)));
  script.runInContext(context);
  return context;
}

function listJs(dir) {
  return fs.readdirSync(dir)
    .filter((name) => name.endsWith('.js'))
    .sort()
    .map((name) => path.join(dir, name));
}

const COMMANDS = {
  schema: () => listJs(path.join(DB_DIR, 'schema')).filter((file) => /^0/.test(path.basename(file))),
  seed: () => [path.join(DB_DIR, 'seed', 'seed.js')],
  reject: () => [path.join(DB_DIR, 'schema', 'probar-rechazo.js')],
  reset: () => [path.join(DB_DIR, 'reset.js')],
};

function usage() {
  console.error('uso: node database/run.mjs {schema|seed|reject|reset|all|--self-check}');
  console.error('invocación con credenciales: node --env-file=apps/api/.env database/run.mjs all');
  console.error('sobre una base con documentos de otra version del modelo: reset y despues all');
}

async function runCommand(command) {
  if (!process.env.MONGO_URI) {
    console.error('database/run.mjs: falta MONGO_URI en el entorno.');
    console.error('La cadena de conexión vive solo en el backend; este archivo no abre ni parsea ningún .env: eso lo hace Node.');
    console.error('Invocación exacta:');
    console.error('  node --env-file=apps/api/.env database/run.mjs all');
    console.error('(sustituye "all" por ' + Object.keys(COMMANDS).join('|') + ')');
    process.exitCode = 1;
    return;
  }

  const plan = command === 'all'
    ? [...COMMANDS.schema(), ...COMMANDS.seed()]
    : COMMANDS[command]();

  const bridge = await Bridge.start(process.env.MONGO_URI, process.env.MONGODB_DB || DB_NAME_DEFAULT);
  try {
    for (const file of plan) {
      const rel = relPath(file);
      console.log('== ' + rel + ' ==');
      try {
        runScript(bridge, file);
      } catch (error) {
        console.error('database/run.mjs: falló ' + rel);
        console.error(error && error.stack ? error.stack : String(error));
        process.exitCode = 1;
        break;
      }
    }
  } finally {
    await bridge.close();
  }
}

// ---------------------------------------------------------------------------
// --self-check: todo sin red.
// ---------------------------------------------------------------------------
function listDatabaseScripts(dir = DB_DIR) {
  const found = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.isDirectory()) found.push(...listDatabaseScripts(path.join(dir, entry.name)));
    else if (entry.name.endsWith('.js')) found.push(path.join(dir, entry.name));
  }
  return found;
}

function selfCheck() {
  console.log('self-check: verificación sin red del ejecutor y de database/**/*.js');
  const offlineCall = () => { throw new Error('self-check no ejecuta operaciones de MongoDB'); };
  let ok = true;
  const fail = (message) => {
    ok = false;
    console.error('self-check: FALLA: ' + message);
  };

  const globals = makeGlobals(offlineCall);

  const books = globals.db.books;
  if (!books || books.collectionName !== 'books') {
    fail('el Proxy no resuelve db.books a la colección books');
  } else {
    console.log('self-check: db.books → colección "books" ok');
  }

  // db.getCollection(nombre) tiene que dar el mismo proxy que db.<colección>:
  // devolver un valor plano dejaba al script sin countDocuments ni drop.
  const viaGetCollection = globals.db.getCollection('books');
  if (
    !viaGetCollection ||
    viaGetCollection.collectionName !== 'books' ||
    typeof viaGetCollection.countDocuments !== 'function' ||
    typeof viaGetCollection.drop !== 'function'
  ) {
    fail('db.getCollection(nombre) no devuelve el proxy de colección con sus métodos');
  } else {
    console.log('self-check: db.getCollection → proxy de colección ok');
  }

  try {
    const id = globals.ObjectId('66c00000000000000000e101');
    if (!(id instanceof RealObjectId)) throw new Error('no es un ObjectId del driver');
    if (id.toHexString() !== '66c00000000000000000e101') throw new Error('el hex no coincide');
    if (globals.ObjectId().toHexString().length !== 24) throw new Error('ObjectId() sin argumento no genera 24 hex');
    if (!(new globals.ObjectId('66c00000000000000000e102') instanceof RealObjectId)) {
      throw new Error('new ObjectId() no construye: los scripts lo usan igual que en el shell');
    }
    console.log('self-check: ObjectId ok');
  } catch (error) {
    fail('ObjectId: ' + error.message);
  }

  try {
    const date = globals.ISODate('2026-01-05T09:00:00Z');
    if (!(date instanceof Date)) throw new Error('no es un Date');
    if (date.toISOString() !== '2026-01-05T09:00:00.000Z') throw new Error('el ISO no coincide');
    if (!(globals.ISODate() instanceof Date)) throw new Error('ISODate() sin argumento no da la fecha actual');
    console.log('self-check: ISODate ok');
  } catch (error) {
    fail('ISODate: ' + error.message);
  }

  try {
    if (typeof globals.EJSON.stringify !== 'function' || typeof globals.EJSON.parse !== 'function') {
      throw new Error('EJSON no expone stringify/parse');
    }
    const sample = { _id: new RealObjectId('66c00000000000000000b001'), at: new Date('2026-04-12T21:40:00Z') };
    const round = globals.EJSON.parse(globals.EJSON.stringify(sample, null, null, { relaxed: false }), { relaxed: false });
    if (!(round._id instanceof RealObjectId) || !(round.at instanceof Date)) {
      throw new Error('el viaje EJSON no conserva ObjectId/Date');
    }
    console.log('self-check: EJSON ok');
  } catch (error) {
    fail('EJSON: ' + error.message);
  }

  const files = listDatabaseScripts();
  const parsed = [];
  for (const file of files) {
    const rel = relPath(file);
    try {
      new vm.Script(fs.readFileSync(file, 'utf8'), { filename: rel });
      parsed.push(rel);
    } catch (error) {
      fail('no parsea ' + rel + ': ' + error.message);
    }
  }
  console.log('self-check: ' + parsed.length + ' archivos parseados en el contexto vm:');
  for (const rel of parsed) console.log('  ' + rel);

  if (ok) {
    console.log('self-check: ok');
  } else {
    process.exitCode = 1;
  }
}

// ---------------------------------------------------------------------------
// CLI.
// ---------------------------------------------------------------------------
async function main() {
  const command = process.argv[2];
  if (command === '--self-check' || command === 'self-check') {
    selfCheck();
    return;
  }
  if (!command || (command !== 'all' && !COMMANDS[command])) {
    usage();
    process.exitCode = 2;
    return;
  }
  try {
    await runCommand(command);
  } catch (error) {
    console.error('database/run.mjs: ' + (error && error.message ? error.message : String(error)));
    process.exitCode = 1;
  }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  await main();
}

export { Bridge, WORKER_SOURCE, makeCursorProxy, makeCollectionProxy, makeDbProxy, makeGlobals, runScript, selfCheck, shellFormat };
