# BookShelf · Avance N°2

![Logo de BookShelf](docs/img/readme/logo-bookshelf.svg)

Catálogo personal de libros: se registra un ejemplar escaneando su ISBN con la
cámara del teléfono, se guarda en MongoDB Atlas a través de una API propia y se
sigue su estado de lectura. La app no usa datos de ejemplo: todo lo que se ve
viene de la base.

## Arquitectura

Monorepo con tres paquetes y npm workspaces.

```
apps/api         API REST: Express + Mongoose + Zod
apps/mobile      App Expo (SDK 58) para Android, corre en Expo Go
packages/shared  Contratos Zod y cálculos que comparten la app y la API
database/        Validadores $jsonSchema, semilla y ejecutor contra Atlas
docs/            Bitácora y las imágenes de cada avance
```

El recorrido de un dato, de la pantalla a la base:

1. `apps/mobile/app/scan.tsx` abre la cámara y lee el código de barras del ISBN.
2. `app/pending.tsx` revisa la captura; al confirmarla se arma el comando del
   libro. Si el proveedor no conoce el ISBN, cae en `app/draft/[isbn].tsx`.
3. `apps/mobile/features/catalog/lib/api-catalog.ts` es el único archivo que
   conoce las rutas, y `apps/mobile/lib/api.ts` el único que conoce la URL y el
   token: manda `PUT /books/:clientId` y todas las pantallas leen `GET /books`
   con react-query.
4. `apps/api/src/modules/books/` valida el cuerpo con el contrato de
   `packages/shared`, aplica la regla en el servicio y escribe con Mongoose.
5. MongoDB Atlas guarda `books`, `authors`, `reading_sessions`, `accounts` e
   `isbn_metadata`.

Las peticiones viven en `apps/mobile/features/*/lib/**` y los componentes solo
piden datos por hooks: ninguna pantalla llama a `fetch`.

Sin red, el catálogo se lee del espejo local y las escrituras esperan en la cola
de salida (`apps/mobile/lib/offline/`), así que abrir la app sin conexión muestra
lo último que se vio.

### Rutas de la API

| Método y ruta | Autenticación | Qué hace |
| --- | --- | --- |
| `POST /accounts` | pública | Crea la cuenta y devuelve el token una sola vez |
| `GET /accounts/me` | token | Valida un código de restauración |
| `GET /books` | token | Catálogo de la cuenta, con `?status=` y `?q=` |
| `GET /books/:clientId` | token | Ficha de un ejemplar |
| `PUT /books/:clientId` | token | Crea o reemplaza el ejemplar: idempotente por `clientId` |
| `DELETE /books/:clientId` | token | Borra el ejemplar; el historial de estados permanece |
| `GET /isbn/:isbn` | pública, con límite de tasa | Metadatos del ISBN: caché y proveedores |

El token viaja en `Authorization: Bearer` y `middleware/auth.ts` resuelve el
`accountId`; ninguna ruta acepta el `accountId` desde el cuerpo.

## Modelo de datos

Cinco colecciones del dominio, con una decisión de modelado explícita:

| Colección | Qué guarda | Por qué |
| --- | --- | --- |
| `books` | El ejemplar: `accountId`, `clientId`, `isbn`, `title`, `authors[]`, `authorKeys[]`, `status`, `rating`, `editedAt` | Es lo que la grilla lee de una sola pasada, sin join |
| `authors` | `nameKey` (normalizado, único), `name` | Sostiene el índice único que impide cargar dos veces al mismo autor escrito distinto |
| `reading_sessions` | `bookClientId`, `fromStatus`, `toStatus`, `changedAt` | Cada transición de estado deja un registro; el historial sobrevive al borrado del libro |
| `accounts` | `accountId`, `tokenHash` | Dueño del catálogo; guarda el hash del token, nunca el token |
| `isbn_metadata` | Metadatos del ISBN, `source`, `complete`, `fieldProvenance`, `resolvedAt` | Caché de lo que devolvieron los proveedores, con TTL para no quedar congelada |

**Qué se embebe y qué se referencia.** El nombre del autor se embebe en
`books.authors` porque la biblioteca lo muestra en cada tarjeta y un `$lookup` por
fila sería pagar un join para leer un texto. El autor como entidad se referencia
con `authorKeys`, que apunta a `authors.nameKey`: ahí sí importa la unicidad,
porque dos libros del mismo autor no deben crear dos autores. La duplicación se
acepta y se paga en un solo sitio: al registrar.

Índices declarados en los esquemas Mongoose (`apps/api/src/modules/*/schema.ts`):
único `{ accountId, clientId }` y `{ accountId, isbn }` en `books`, que son la
clave de idempotencia del `PUT` y el freno al ejemplar duplicado;
`{ accountId, status }` para el filtro y un índice de texto `{ title, authors }`
para Buscar; único `{ nameKey }` en `authors`; `{ bookClientId, changedAt: -1 }`
en `reading_sessions`; único `{ tokenHash }` en `accounts`; único `{ isbn }` más
un TTL sobre `resolvedAt` en `isbn_metadata`.

## Variables de entorno

Ningún archivo `.env` se versiona; cada paquete lleva su ejemplo con los nombres
sin valores. Copia `apps/api/.env.example` a `apps/api/.env` y
`apps/mobile/.env.example` a `apps/mobile/.env`. El resto de esta sección dice
cuáles son obligatorias, sus valores por defecto y qué significa cada una.

`apps/api/.env`

| Variable | Obligatoria | Qué es |
| --- | --- | --- |
| `MONGO_URI` | sí | Cadena de conexión del cluster de Atlas; solo la conoce el backend |
| `PORT` | no (4000) | Puerto donde escucha la API |
| `NODE_ENV` | no (`development`) | Entorno del proceso |
| `GOOGLE_BOOKS_API_KEY` | no | Metadatos de ISBN. Sin ella el servidor arranca y las ediciones se resuelven con Open Library |
| `GOOGLE_BOOKS_TIMEOUT_MS` | no (5000) | Espera máxima a Google Books |
| `OPEN_LIBRARY_TIMEOUT_MS` | no (20000) | Espera máxima al proveedor de respaldo |

`apps/mobile/.env`

| Variable | Obligatoria | Qué es |
| --- | --- | --- |
| `EXPO_PUBLIC_API_URL` | sí | URL base de la API. Apunta a la API desplegada (`https://bookshelf-movil.onrender.com`) o, si corres la API en tu equipo, a su IP en la red local: en el teléfono `localhost` es el teléfono |

`EXPO_PUBLIC_API_URL` es pública por diseño: viaja dentro del bundle. Por eso solo
puede contener una URL, nunca credenciales. **La cadena de conexión de MongoDB
nunca llega a la app**: la app solo conoce la URL del API.

## Cómo ejecutar

Requiere Node 22 (`.nvmrc`): con `nvm`, `nvm use` antes de instalar. Además, npm y
Expo Go para SDK 58 en el teléfono.

```bash
nvm use
npm ci
```

`npm ci` y no `npm install`: respeta el lockfile. Con npm 11, `npm install`
reescribe `package-lock.json` y deja el repositorio sucio. Antes de los comandos
que leen la configuración, copia los ejemplos:

```bash
cp apps/api/.env.example apps/api/.env
cp apps/mobile/.env.example apps/mobile/.env
```

El de la API necesita además la cadena de Atlas en `MONGO_URI`; el de la app, la
URL del API en `EXPO_PUBLIC_API_URL`.

Base de datos, una sola vez (crea colecciones con sus validadores, siembra los
datos y comprueba que la base rechaza un documento inválido). Este paso sale a
internet y necesita la cadena de Atlas en `apps/api/.env`:

```bash
node --env-file-if-exists=apps/api/.env database/run.mjs all
node --env-file-if-exists=apps/api/.env database/run.mjs reject
```

`--env-file-if-exists` deja que el ejecutor explique qué falta cuando el archivo
no está; con `--env-file` a secas, Node aborta antes con un `not found` que no
dice nada de `MONGO_URI`. `database/run.sh` ya usa la variante tolerante.

`database/run.mjs` es el único ejecutor: no hace falta Docker ni `mongosh`.
Acepta `schema`, `seed`, `reject`, `reset`, `all` y `--self-check` (esta última
verifica el ejecutor y el parseo de `database/**/*.js` sin abrir conexión).

Si el cluster ya tiene las colecciones de una versión anterior del modelo, los
validadores no se pueden aplicar sobre documentos con la forma vieja. En ese caso,
primero:

```bash
node --env-file-if-exists=apps/api/.env database/run.mjs reset
node --env-file-if-exists=apps/api/.env database/run.mjs all
```

`reset` borra `books`, `authors`, `reading_sessions` e `isbn_metadata`. Es
destructivo y por eso no forma parte de `all`.

API:

```bash
npm run server
```

Si falta `MONGO_URI`, el proceso hijo muere con `Invalid environment
configuration` pero `tsx watch` sigue vivo esperando el cambio: corrige
`apps/api/.env` y guarda para que reintente, en lugar de buscarlo en el puerto.

App:

```bash
npm run app
```

Necesita `apps/mobile/.env` con `EXPO_PUBLIC_API_URL`; sin esa variable la app
falla con `EXPO_PUBLIC_API_URL is not set`.

Escanea el QR con Expo Go. Con la API desplegada no hace falta que el teléfono y
el equipo compartan red; solo si corres el API en tu equipo,
`EXPO_PUBLIC_API_URL` tiene que apuntar a su IP de LAN, no a `localhost`. Si el
wifi del lugar bloquea el puerto 8081 y la app se queda cargando, arranca con
`npx expo start -c --tunnel` desde `apps/mobile`.

Comprobar los cambios:

```bash
npm run typecheck
npm run lint
npm run build
```

`build` compila `packages/shared` y después `apps/api`: es lo que corre el
despliegue y lo que necesita `npm start` para arrancar desde `dist`.

## API desplegada

La API corre en Render en `https://bookshelf-movil.onrender.com`, conectada al
mismo cluster de Atlas. En el plan gratuito la instancia se suspende tras quince
minutos sin tráfico y el primer pedido tarda entre 30 y 60 segundos: `GET /health`
la despierta y conviene llamarlo antes de usar la app.

```bash
curl -s https://bookshelf-movil.onrender.com/health
# {"success":true,"data":{"status":"ok"}}

curl -s -o /dev/null -w '%{http_code}\n' https://bookshelf-movil.onrender.com/books
# 401: el servidor conectó y el guard del token responde
```

Configuración del servicio en Render, con el repositorio en la raíz:

| Ajuste | Valor |
| --- | --- |
| Build Command | `npm ci --include=dev && npm run build` |
| Start Command | `npm start --workspace @bookshelf/api` |
| Health Check Path | `/health` |
| `NODE_VERSION` | `22.23.5` |
| `NODE_ENV` | `production` |
| `MONGO_URI` | la misma cadena de Atlas, como variable del proveedor |

`--include=dev` no es opcional: con `NODE_ENV=production`, `npm ci` omite las
devDependencies y el build falla con `TS7016` al no encontrar `@types/express`.
El `Start Command` tiene que ser el script del workspace, porque `start` corre
`node --conditions=bookshelf-dist dist/server.js` con `cwd=apps/api`, y la ruta
relativa no existe si el proceso arranca desde la raíz del monorepo.

## Estados y validación

Cada pantalla conectada muestra carga, error con reintentar y vacío con un mensaje
útil. Los formularios validan antes de enviar con el mismo contrato Zod que usa el
servidor, muestran el error junto al campo y desactivan el botón mientras guardan.
La base valida además con `$jsonSchema` (`validationLevel: "strict"`,
`validationAction: "error"`): un documento inválido se rechaza aunque la app tenga
un error.

## Documentación

- [`docs/bitacora.md`](docs/bitacora.md): bitácora de los dos avances, en dos
  partes con numeración independiente. La del Avance N°2 cubre arquitectura,
  modelo, evidencia de la base, seguridad, funcionalidad nativa y uso de IA.
- `docs/img/readme/`: la marca del producto (logo, ícono y splash).
- `docs/img/avance-1/`: las capturas del Avance N°1.
- `docs/img/avance-2/`: las capturas del Avance N°2, incluida la evidencia en el
  teléfono.
