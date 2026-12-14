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
   libro. Si el proveedor no conoce el ISBN, se completa a mano en la misma
   revisión o en `app/register.tsx` (y cualquier ejemplar en `app/book/[clientId].tsx`
   puede enriquecerse después por ISBN).
3. `apps/mobile/lib/offline/api-catalog.ts` conoce las rutas del catálogo (junto
   con `lib/identity.ts` para cuentas y `lib/isbn-lookup.ts` para ISBN); `lib/api.ts`
   expone `baseUrl` y `lib/client.ts` gestiona el token y el transporte: manda
   `PUT /books/:clientId` y todas las pantallas leen `GET /books` con react-query.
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
| `GET /health` | pública | Estado del servidor y la base (`503 DB_UNAVAILABLE` si no hay conexión) |
| `POST /accounts` | pública, con límite de tasa | Crea la cuenta y devuelve el token una sola vez |
| `GET /accounts/me` | token, con límite de tasa | Valida un código de restauración |
| `DELETE /accounts/me` | token, con límite de tasa | Marca la cuenta como eliminada (`401 ACCOUNT_GONE`) y borra libros y sesiones |
| `GET /books` | token, con límite de tasa | Catálogo de la cuenta, con `?status=`, `?q=`, `?limit=`, `?cursor=` y `?since=` |
| `GET /books/:clientId` | token, con límite de tasa | Ficha de un ejemplar |
| `GET /books/:clientId/sessions` | token, con límite de tasa | Historial de transiciones de estado del ejemplar |
| `PUT /books/:clientId` | token, con límite de tasa | Crea o reemplaza el ejemplar: idempotente por `clientId` |
| `DELETE /books/:clientId` | token, con límite de tasa | Borra el ejemplar; el historial de estados permanece |
| `GET /export/catalog` | token, con límite de tasa | Exportación paginada del catálogo (respaldo CSV/JSON) |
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

Índices declarados en los esquemas Mongoose (`apps/api/src/modules/*/schema.ts` y `model.ts`):
único `{ accountId, clientId }` y `{ accountId, isbn }` en `books`, que son la
clave de idempotencia del `PUT` y el freno al ejemplar duplicado;
`{ accountId, status }` para el filtro, `{ accountId, updatedAt: -1 }` para
sincronización incremental y paginación, y un índice de texto `{ title, authors }`
para Buscar, con `{ default_language: "none", language_override: "_textLanguage" }`:
`books.language` guarda códigos ISO o MARC (`cs`, `ja`, `spa`, `eng`) que el
stemmer rechaza con el error 17262 si no se le aparta de esa columna; único
`{ nameKey }` en `authors`; `{ accountId, bookClientId, changedAt: -1 }` en
`reading_sessions`; únicos `{ tokenHash }` y `{ accountId }` en `accounts`;
único `{ isbn }` más un TTL sobre `resolvedAt` en `isbn_metadata`.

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
| `OPEN_LIBRARY_TIMEOUT_MS` | no (8000) | Espera máxima al proveedor de respaldo |
| `ISBN_RESOLUTION_DEADLINE_MS` | no | Plazo total para resolver un ISBN entre caché y proveedores |
| `TRUST_PROXY` | no (1) | Número de proxies confiables delante de Express para rate limit |
| `MONGODB_DB` | no (`bookshelf`) | Base usada por `database/run.mjs` (`apps/api` usa el nombre incluido en `MONGO_URI`) |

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
Acepta `schema`, `seed`, `reject`, `reset`, `clean`, `all` y `--self-check` (esta
última verifica el ejecutor y el parseo de `database/**/*.js` sin abrir conexión).
`clean` hace los dos pasos que antes pedían `mongosh`: borra el índice de texto
heredado de `books` y vacía la caché de ISBN, que se re-resuelve sola.

Si el cluster ya tiene las colecciones de una versión anterior del modelo, los
validadores no se pueden aplicar sobre documentos con la forma vieja. En ese caso,
primero:

```bash
node --env-file-if-exists=apps/api/.env database/run.mjs reset
node --env-file-if-exists=apps/api/.env database/run.mjs all
```

`reset` borra las cinco colecciones (`books`, `authors`, `reading_sessions`, `accounts` e `isbn_metadata`). Es destructivo y por eso no forma parte de `all`.

### Cambiar un índice que ya existe

MongoDB no actualiza un índice cuando cambian sus opciones: un `createIndex` con
el mismo nombre y opciones distintas falla con `IndexOptionsConflict` (código 85)
y el índice viejo se queda en su sitio. Para cambiarlo, bórralo con el ejecutor del
repo y deja que la API lo recree:

```bash
node --env-file-if-exists=apps/api/.env database/run.mjs clean
npm run server
```

`clean` borra el índice de texto heredado de `books` y vacía la caché
`isbn_metadata`; es idempotente, así que repetirlo no falla. Con la API arrancada,
Mongoose crea al conectar los índices que falten.

**Los índices viven en la base, no en el proceso**, así que este paso no necesita
a Render; lo que sí necesita un `push` es el código que declara el índice, porque
Render despliega desde el repositorio. Un despliegue de Render con el código viejo
que arrancara entre el borrado y tu `npm run server` volvería a crear el índice
viejo.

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

## Descarga del APK

La versión **1.0.1** se distribuye como APK de distribución interna, compilado por EAS
Build con el perfil `preview` (SDK 58, `versionCode` 2, canal `preview`):

https://expo.dev/accounts/peepoclown/projects/bookshelf/builds/8bdff008-b749-4a08-ba00-05e5d45bf099

En esa página está el código QR. Se escanea desde el teléfono y Android pide habilitar
*Instalar aplicaciones de origen desconocido*. El artefacto directo es
`https://expo.dev/artifacts/eas/Jqq_zf9m0qVFd-gBAkIYrlA1XU3xr3mmin5HCar0KeU.apk`.

Cada build tiene su propio enlace y su propio QR: los de versiones anteriores siguen
apuntando a esas versiones. Una versión nueva se instala encima de la anterior y conserva
la cuenta y el catálogo, porque mantienen el mismo `package` y la misma firma.

### Actualizar sin compilar

El APK incluye `expo-updates`, así que los cambios de JavaScript (textos, estilos, lógica
de pantallas) se publican al canal `preview` sin compilar de nuevo:

```bash
npx eas-cli@latest update --channel preview --environment preview --message "Corrige el texto de la portada"
```

La app descarga la actualización en segundo plano y la aplica al reiniciarse. Solo alcanza
a los APK con la misma `version`: `runtimeVersion` usa la política `appVersion`, así que
una actualización publicada para la 1.0.1 no llega a un APK 1.0.0 ni a uno futuro 1.1.0.
Cualquier cambio nativo —una librería nueva, un permiso, el ícono o el splash— sigue
exigiendo un build completo.

### Compilar

El APK se compila desde `apps/mobile` con `eas build -p android --profile preview`; el
perfil usa `autoIncrement`, así que cada build sube el `versionCode` solo.

La URL del API no viaja desde `.env` (está en `.gitignore`): el bundle la toma de la
variable `EXPO_PUBLIC_API_URL` del entorno `preview` en EAS, así que cambiarla exige
registrarla con `eas env:set` y compilar de nuevo. Sin esa variable la app no arranca,
porque `resolveApiConfig` lanza en lugar de caer a un valor por defecto.

El teléfono necesita internet y la API despierta: en el plan gratuito de Render la
instancia se suspende tras quince minutos sin tráfico.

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
