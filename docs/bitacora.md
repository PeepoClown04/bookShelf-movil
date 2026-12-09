# Bitácora de BookShelf

Tecnologías Web y Móviles · Ingeniería Civil en Informática

BookShelf es una aplicación Android para ordenar los libros que una persona ya
tiene en su casa. Nació de un problema concreto: saber qué libros hay en el
estante, cuáles se están leyendo y cuáles quedaron pendientes, sin tener que
revisar el estante físico ni repetir el registro de un libro que ya se posee.
El código de barras es el medio previsto para incorporar un libro rápido; la
identidad del producto (tener el catálogo propio a mano) aparece antes que el
escáner.

Este documento tiene dos partes independientes, cada una con su propia
numeración. La primera es el Avance N°1: el diseño y las tres pantallas que
trabajaban con datos en memoria. La segunda es el Avance N°2: la aplicación que
lee y escribe en MongoDB Atlas e incorpora la cámara. Cada parte se entiende sin
la otra.

**Enlaces de la entrega**

- Repositorio: <https://github.com/PeepoClown04/bookShelf-movil>
- API desplegada: <https://bookshelf-movil.onrender.com>
- Diseño en Penpot: <https://design.penpot.app/?screen=viewer&file-id=7b7d55f9-965b-8000-8008-f7168f298bbb&page-id=7b7d55f9-965b-8000-8008-f7168f298bbc&section=interactions&index=0&share-id=b36fccfd-1f1c-4a11-bae5-d9d4867a0f07>

---

## Avance N°1 · Diseño y frontend móvil

La primera entrega fue el diseño completo en Penpot y tres interfaces
funcionales en React Native con Expo SDK 58 (**Biblioteca**, **Registrar libro**
y **Ficha del libro**), con datos de ejemplo y estado en memoria. El recorrido
que se podía hacer era:

> Biblioteca → Registrar libro → Biblioteca → Ficha del libro → Biblioteca filtrada en Leído

### 1. Identidad de marca y UI Kit base

#### Nombre y propósito

**BookShelf** nombra directamente lo que la aplicación administra: el estante
propio. No es un nombre metafórico ni un juego de palabras; la persona que lo
lee entiende que ahí se guardan libros.

#### Logo e ícono

El material de marca vive en `docs/img/readme/`, porque lo comparten este
apartado y el README del repositorio.

| Pieza | Archivo | Uso |
|---|---|---|
| Logo vectorial | <img src="img/readme/logo-bookshelf.svg" width="90"> | Fuente de la marca: tres lomos en un estante, el último inclinado y con señalador |
| Logo de la app | <img src="../apps/mobile/assets/brand/logo.png" width="90"> · <img src="../apps/mobile/assets/brand/logo-dark.png" width="90"> | Cabecera y splash: verde `#22654B` en claro, `#6FC59B` en oscuro |
| Ícono de aplicación | <img src="img/readme/icono-bookshelf.svg" width="90"> · <img src="img/readme/icono-bookshelf.png" width="90"> · <img src="../apps/mobile/assets/brand/icon.png" width="90"> | Ícono de presentación (1024 × 1024, fondo papel) |
| Ícono adaptativo Android | <img src="../apps/mobile/assets/brand/icon-foreground.png" width="90"> | Primer plano transparente sobre fondo papel, dentro de la zona segura circular |
| Pantalla de carga | <img src="img/readme/splash-bookshelf.svg" width="90"> | Splash de inicio |

El logo se dibujó como vector, no como imagen exportada: se lee a 48 px, no
tiene artefactos de compresión y puede escalarse al tamaño de ícono sin pérdida.
La app no consume el SVG: usa exportaciones PNG de 1024 × 1024 con la marca
centrada.

#### Paleta

Los colores son obligatorios en Penpot como estilos y en el código como
constantes: la paleta clara y la oscura viven en
`apps/mobile/lib/theme-preference.ts`, que también decide cuál se pinta
(`system`, `light` o `dark`). Ningún archivo de `app/`, `components/` ni
`features/` escribe un color propio: todo pasa por `useThemeColors()`.

| Rol | `light` | `dark` | Uso |
|---|---|---|---|
| Papel | `#FBF8F2` | `#14110D` | Fondo de toda la aplicación |
| Superficie | `#F1EBE0` | `#1E1A15` | Campos, avisos y estados vacíos |
| Superficie elevada | `#F6F0E6` | `#241F19` | Tarjetas y tiles de métricas, un escalón sobre la superficie |
| Tinta | `#241E17` | `#F3EDE3` | Texto principal |
| Texto secundario | `#5E5548` | `#B8AE9E` | Autor, ISBN, ayudas y conteos |
| Verde biblioteca | `#22654B` | `#6FC59B` | Única acción y estados activos; puntuación de estrellas |
| Sobre el verde | `#FFFFFF` | `#08281B` | Texto e íconos sobre la acción |
| Latón | `#B7791F` | `#E0B15C` | Acento de marca; ninguna pantalla lo pinta, se conserva como señalador del logo |
| Peligro | `#97281B` | `#F08A7C` | Error de validación, aviso de red y borrado |
| Borde | `#8A8272` | `#7A7264` | Límite de un control: inputs, botones con contorno, hoja modal |
| Separador | `#E4DBCB` | `#2C2720` | Línea fina entre filas; no identifica un control |

Contrastes calculados con la fórmula WCAG 2.1 contra el fondo de cada tema:

| Combinación | Claro | Oscuro | Lectura |
|---|---|---|---|
| Texto sobre papel | 15,56:1 | 16,16:1 | AAA |
| Texto secundario sobre papel | 6,91:1 | 8,59:1 | AA; sobre superficie, 6,17:1 y 7,90:1 |
| Verde sobre papel | 6,54:1 | 9,08:1 | AA |
| Texto sobre el verde | 6,93:1 | 7,62:1 | AA |
| Peligro sobre papel | 7,52:1 | 7,74:1 | AA |
| Borde sobre papel | 3,59:1 | 3,96:1 | Elemento gráfico, nunca texto |
| Latón sobre papel | 3,43:1 | 9,51:1 | En claro no alcanza para texto: por eso no pinta ni botones ni etiquetas |

Ningún texto de la interfaz baja de 4,5:1. Los dos valores por debajo del
umbral se usan como gráfico: el borde es el contorno de un control y el latón
quedó reducido al acento de la marca.

El fondo cálido evoca papel de libro sin llegar al blanco puro, que cansa en
lectura prolongada; la tinta es más suave que el negro absoluto; el verde de
lomo encuadernado identifica la acción sin competir con el texto. El tema
oscuro conserva la misma jerarquía con el verde aclarado sobre un fondo casi
negro.

#### Tipografía

El display es **Lora**, empaquetada en `assets/fonts` y cargada en
`app/_layout.tsx` con `expo-font`; el texto de interfaz (campos, etiquetas,
conteos) va en la fuente del sistema, que es la que el lector ya tiene
configurada. Los dos pesos se cargan como familias propias porque Android no
sintetiza bien la negrita de una fuente empaquetada.

| Nivel | Fuente | Tamaño / interlínea | Uso |
|---|---|---|---|
| Título de pantalla | Lora Bold | 34 / 44 | Biblioteca, Buscar, Progreso, Perfil |
| Título | Lora Bold | 26 / 32 | Título de un libro en la ficha |
| Encabezado | Lora Bold | 20 / 26 | Secciones de la ficha y del formulario |
| Cuerpo | Sistema | 16 / 24 | Todo texto de lectura y campos |
| Etiqueta | Sistema SemiBold | 14 / 20 | Botones y etiquetas de campo |
| Leyenda | Sistema | 14 / 20 | Autor, ISBN, ayudas |

La serif aporta el tono editorial del producto; la sans mantiene legible la
interfaz. El cuerpo nunca baja de 16, que es el mínimo cómodo en un teléfono y
el que fija la rúbrica. La interlínea de 44 en el título grande no es estética:
Lora tiene descendentes profundas y con 40 la «g» se recortaba contra la caja
de línea en Android.

---

### 2. Arquitectura y flujo de usuario

#### Storyboard de cinco viñetas

El caso de uso principal es incorporar un libro al estante propio y seguir su
lectura. El storyboard lo cuenta con Camila, de pie en una feria del libro, con
el teléfono en una mano y el libro en la otra: el escenario real donde la app se
usa, con una sola mano y sin señal garantizada.

![Storyboard de cinco viñetas](img/avance-1/storyboard.png)

| Viñeta | Situación | Qué resuelve la app |
|---|---|---|
| 1. En la feria | Camila encuentra *Doctor Sueño*. Sostiene el libro en una mano y el teléfono en la otra | El registro tiene que ser rápido y con una sola mano |
| 2. Biblioteca | Toca «Agregar libro» desde su estantería | El alta está siempre en el mismo lugar, al alcance del pulgar |
| 3. Registro | Usa un ISBN de muestra, escribe el título y elige «Por leer» | Solo dos datos obligatorios: no frena el registro |
| 4. Guarda y abre | Guarda y toca la portada en Biblioteca para abrir la ficha | El libro guardado aparece de inmediato en la lista |
| 5. Seguimiento | Más adelante lo marca como «Leído» y lo encuentra con el filtro | El estado cambia y el libro se ve en su nuevo filtro |

#### Mapa de navegación

![Mapa de navegación del diseño del Avance N°1](img/avance-1/mapa-navegacion.png)

El mapa separa tres recorridos: el alta (Biblioteca → Registrar → Biblioteca), la
consulta de un ejemplar (Biblioteca → Ficha) y el seguimiento (Ficha → Biblioteca
filtrada en «Leído»). Escanear quedaba como variante, no como paso obligatorio.

La navegación del código de esa entrega era un `Stack` de Expo Router:

| Archivo | Pantalla |
|---|---|
| `src/app/_layout.tsx` | Envolvía el stack en `KeyboardProvider` y `CatalogProvider` |
| `src/app/index.tsx` | Biblioteca |
| `src/app/registrar.tsx` | Registrar libro |
| `src/app/libros/[id].tsx` | Ficha del libro (ruta dinámica por ID) |

El regreso usaba `router.dismissTo('/')` en lugar de apilar pantallas: después de
guardar o de ver un libro, la persona volvía a la Biblioteca y no a un historial
de formularios.

---

### 3. Evolución visual

Los wireframes son de baja fidelidad, en escala de grises y en marcos de
360 × 800 dp; los mockups son el mismo recorrido en alta fidelidad, con la paleta
y la tipografía definitivas. La comparación va lado a lado, pantalla por pantalla.
Son material del Avance N°1 y se conservan como registro del método: primero la
estructura, después el acabado.

![Wireframe y mockup de Biblioteca](img/avance-1/comparacion-biblioteca.png)

![Wireframe y mockup de Registrar](img/avance-1/comparacion-registrar.png)

![Wireframe y mockup de la Ficha](img/avance-1/comparacion-ficha.png)

Lo que cambió entre ambos niveles, y por qué:

- **Jerarquía.** En el wireframe el foco era el título del libro; en el mockup la
  portada y el título comparten el primer plano y el estado de lectura baja a una
  etiqueta, porque la decisión de la persona es «¿qué libro abro?», no «¿qué
  estado tiene?».
- **Zonas de alcance.** La acción principal bajó al tercio inferior, al alcance
  del pulgar, con 328 × 48 en el prototipo y `MIN_TOUCH_TARGET = 48` en el código.
- **Densidad.** El wireframe reservaba una fila por dato; el mockup agrupó autor
  e ISBN en la ficha y dejó la tarjeta con lo mínimo para reconocer el libro.
- **Color con significado.** El wireframe no distingue estados; el mockup usa el
  verde para la acción, sin depender del color para comunicar el estado de
  lectura: cada estado lleva su palabra.

---

### 4. Evidencia del frontend

Capturas tomadas en el teléfono físico (Android, Expo Go, SDK 58), no en un
emulador ni en el editor. Son las tres pantallas del Avance N°1:

| Pantalla | Captura |
|---|---|
| Biblioteca con filtros | <img src="img/avance-1/biblioteca.png" width="200"> |
| Registrar libro | <img src="img/avance-1/registrar.png" width="200"> |
| Ficha del libro | <img src="img/avance-1/ficha.png" width="200"> |

Las tres pantallas trabajaban sobre un catálogo en memoria de tres libros de
ejemplo: registrar añadía a la lista, la ficha cambiaba el estado y la biblioteca
filtraba por estado. Nada se guardaba entre reinicios.

### 5. Justificación técnica y ergonómica

**Una decisión por pantalla.** Biblioteca responde «¿qué tengo?», Registrar
responde «¿qué agrego?» y la Ficha responde «¿qué sé de este libro?». Ninguna
pantalla intenta hacer las tres cosas, y por eso cada una cabe en una lectura
sin desplazamiento en un teléfono de 6 pulgadas.

**Jerarquía visual antes que color.** La portada y el título usan el mayor
contraste y tamaño; el estado se distingue por texto («Leyendo», «Leído», «Por
leer»), no solo por color. Esto importa porque una persona con daltonismo
necesita leer el estado, y porque el color solo no comunica estado en un
formulario.

**Tamaño táctil.** Toda acción mide 48 dp de alto como mínimo
(`touchTarget = 48`), el botón principal ocupa el ancho útil de la pantalla y se
ubica en la zona inferior. Los filtros segmentados tienen 48 px de alto y el área
táctil cubre la etiqueta completa, no solo el texto.

**Teclado.** Registrar usa un contenedor que desplaza el contenido cuando el
teclado aparece. Sin él, el botón «Guardar libro» quedaba debajo del teclado en
Android y el formulario era intransitable. Fue el defecto más serio detectado en
dispositivo y se corrigió con `react-native-keyboard-controller`.

**Zonas seguras.** Las tres pantallas respetan los insets del sistema: el
contenido no queda bajo el notch ni bajo la barra de gestos.

**Carga cognitiva.** El formulario pide solo dos datos obligatorios (título y
estado) y precarga el ISBN de muestra. Un autor ausente no impide guardar: la
ficha se marca como incompleta en lugar de bloquear el registro.

**Estado y confianza.** Al marcar un libro como leído, la aplicación cambia el
filtro a «Leído» antes de volver. Sin eso, el libro desaparecería de la vista
anterior y parecería borrado. La interfaz muestra el resultado de la acción en
lugar de dejar que la persona lo deduzca.

---

### 6. Bitácora de IA generativa

Durante el avance usé **Gemini en su chat web** para tres consultas puntuales:
revisar la paleta, decidir dónde vive la validación del título y diagnosticar un
problema de teclado en Android. Cada consulta partió de una decisión concreta del
proyecto y terminó en el teléfono, no en el chat. Este apartado registra qué le
pedí, qué respondió, qué tenía de equivocado y qué hice finalmente.

#### Herramienta y forma de trabajo

| Herramienta | Forma de uso | Para qué se usó |
|---|---|---|
| Gemini | Chat web (gemini.google.com) | Revisar la paleta y el contraste, decidir dónde vive el estado compartido del catálogo y diagnosticar el teclado que tapaba el botón Guardar |

La IA propuso y yo decidí. Se usaron dos formas de trabajo:

- **Para revisar una decisión ya tomada:** le entregué la paleta y los valores
  reales, y le pedí que señalara problemas de contraste o de jerarquía. Acepté lo
  que pude comprobar y descarté lo que no correspondía al proyecto.
- **Para diagnosticar un defecto:** le describí el síntoma, la plataforma y lo que
  ya había probado, y le pedí causas posibles. Después probé cada hipótesis en el
  dispositivo.

Cada respuesta pasó por estos pasos antes de quedar en el proyecto:

1. Darle contexto concreto: los valores HEX, el archivo o el síntoma exacto.
2. Leer la respuesta completa y no copiar el código tal como venía.
3. Comprobar el resultado con TypeScript, las pruebas y el teléfono.
4. Registrar qué se aceptó y qué se descartó, y por qué.

#### Caso 1. Revisión de la paleta y del contraste

**Qué le pedí:**

> «Estoy diseñando una app Android para ordenar los libros que una persona ya tiene en su casa. Mi paleta es: fondo #FBF8F2, texto #241E17, verde #22654B para la acción principal, latón #8F5A10 para acentos y borde #8A8272. ¿Funciona para una app de lectura? ¿Qué problemas de contraste o de jerarquía ves? Sé breve.»

**Qué respondió:** que la paleta funciona porque el fondo cálido evoca papel y
reduce el deslumbramiento. Calculó los contrastes: texto 15,58:1, verde 6,54:1
sobre el fondo y 6,93:1 con texto blanco, latón 5,45:1, borde 3,59:1. Advirtió
que el borde no sirve como texto y que el latón y el verde tienen brillo
parecido, así que compiten por atención.

**Qué tenía de equivocado:** supuso que faltaba un tono intermedio para el autor y
el texto secundario, y que el estado de lectura se distinguía solo por color.
Ninguna de las dos cosas era cierta: el proyecto usa `#5E5548` (6,91:1) para
texto secundario y el estado siempre lleva su etiqueta escrita.

**Qué corregí en la consulta:** se lo dije y volvió a evaluar. Reconoció que los
dos puntos quedaban resueltos y mantuvo solo dos observaciones: el peso de una
insignia de latón frente al botón verde, y los bordes marcados en listas largas.

**Qué quedó en el proyecto:** el latón se usa solo en etiquetas pequeñas y en el
número de ejemplares, nunca en una acción; el borde se reserva para separadores e
inputs, no para rodear cada tarjeta de la lista.

![Revisión de la paleta con Gemini](img/avance-1/caso-1-paleta.png)

![Corrección de la suposición y evaluación final](img/avance-1/caso-1-correccion.png)

#### Caso 2. Dónde vive el estado del catálogo

**Qué le pedí:**

> «Estoy armando una app Android con React Native y Expo. Tiene tres pantallas: biblioteca, registro y ficha del libro. El catalogo se comparte entre las tres: al guardar un libro en registro, la biblioteca tiene que mostrarlo; al cambiar el estado en la ficha, la biblioteca tiene que verlo. ¿Donde conviene guardar ese estado y por que? Dame dos alternativas y su costo. Responde corto.»

**Qué respondió:** que el estado vaya por encima del navegador, en el layout raíz
que envuelve las tres pantallas, porque las pantallas se desmontan al navegar. Dio
dos alternativas con su costo: **Context con `useReducer`**, nativo y sin
dependencias, pero cualquier cambio vuelve a renderizar todo lo suscrito y el
estado es volátil; y un **store global con selectores**, por ejemplo Zustand, con
suscripciones granulares, a cambio de una dependencia externa y más arquitectura
cuando haya que sincronizar con un servidor.

**Qué acepté:** la ubicación del estado por encima del navegador. En el Avance
N°1 eso fue `CatalogProvider` en `src/app/_layout.tsx`; en el Avance N°2 el
mismo lugar lo ocupa react-query, que además trae los datos del API.

**Qué ajusté:** no usé `useReducer` ni Zustand. Con cuatro operaciones y un
catálogo de tres libros de ejemplo, `useState` alcanza; el costo que señaló
(volver a renderizar todo lo suscrito) es real pero irrelevante a esta escala.
Zustand tendría sentido cuando el catálogo crezca o se sincronice, y en ese
momento entrará también TanStack Query para los datos de red.

**Qué quedó en el proyecto:** guardar en Registro y cambiar el estado en la Ficha
se ven en Biblioteca sin pasar libros completos por la ruta. La pantalla de la
Ficha recibe solo el `id` y busca el libro en el catálogo compartido.

![Consulta sobre dónde vive el estado](img/avance-1/caso-estado.png)

#### Caso 3. El teclado tapaba el botón Guardar

**Qué le pedí:**

> «En Android con React Native y Expo, al abrir el teclado el boton Guardar queda tapado y no se puede pulsar. Probe KeyboardAvoidingView con la altura del header y no se mueve. ¿Que causas posibles hay y que probarias? Responde corto.»

**Qué respondió:** cuatro causas posibles. Primero, el modo de teclado de Android:
`softwareKeyboardLayoutMode` viene en `resize` y, combinado con un
`KeyboardAvoidingView` mal configurado, la vista no se desplaza. Segundo, el modo
Edge-to-Edge de los SDK recientes, que cambia la medición de los insets. Tercero,
la jerarquía de estilos: sin `flex: 1` o fuera de un `ScrollView` con
`flexGrow: 1`, el botón no tiene margen para subir. Cuarto, un `ScrollView` sin
`keyboardShouldPersistTaps="handled"`, donde el primer toque solo cierra el
teclado.

**Qué verifiqué:** el diagnóstico era correcto en lo esencial. En el teléfono el
botón quedaba en y=2092, debajo del teclado, y el `KeyboardAvoidingView` estándar
no lo movía en Android API 36.

**Qué quedó en el proyecto:** en el Avance N°1 se reemplazó el contenedor por
`react-native-keyboard-controller`, que mide el teclado real en lugar de
estimarlo: el botón pasó a y=1219 y se pudo pulsar con el teclado abierto. En el
Avance N°2 esa dependencia salió y la solución es la de la §5.

![Diagnóstico del teclado que tapaba el botón](img/avance-1/caso-3-teclado.png)

#### Lecciones sobre el uso de la IA

- **La IA acierta el diagnóstico y se equivoca en el alcance.** Las tres causas del
  teclado eran plausibles; las dos alternativas de estado eran correctas, pero la
  decisión de no agregar dependencias era mía. Sirve para enumerar posibilidades,
  no para decidir qué entra al proyecto.
- **Sin contexto real, inventa.** Al no conocer `#5E5548`, concluyó que faltaba un
  tono intermedio. Con el dato exacto, corrigió su evaluación.
- **La verificación no se delega.** El teclado solo se confirmó con el teléfono en
  la mano: en el editor y en el chat el formulario parecía correcto.

---

Estos casos se conservan tal como ocurrieron. Dos de sus conclusiones ya no
rigen: el estado del catálogo no vive en un contexto de React, y el contenedor
del teclado se reemplazó por una medición del alto real.

---

## Avance N°2 · Integración NoSQL y funcionalidad nativa

La aplicación trabaja contra una base real: la app móvil (Expo SDK 58,
ejecutándose en Expo Go) y la API (Express + Mongoose, con contratos validados
por Zod) viven en un mismo monorepo, y los contratos compartidos entre ambas
están en `packages/shared`.

El recorrido es escanear el ISBN, resolverlo contra los proveedores, guardar el
ejemplar con su sesión de lectura, leerlo en la biblioteca, buscarlo y seguir el
progreso; y hacerlo también sin red, con el espejo local y la cola de salida.

El catálogo es por cuenta, con un token como credencial: sin identidad el
`accountId` no tendría de dónde salir y cualquiera podría leer el catálogo ajeno.
El espejo local con cola de salida también forma parte del alcance: sin él, un
alta hecha sin señal se perdería, y la app se usa en una feria del libro.

Las ocho pantallas y lo que hacen hoy:

| Pantalla | Acciones reales |
|---|---|
| Biblioteca | Lee `GET /books`, filtra por estado y año, ordena, muestra los rechazos del servidor que quedaron sin guardar y abre la ficha o el escáner |
| Escáner | Pide permiso de cámara, lee códigos de barras, agrupa lecturas y envía a revisión o a borrador si el proveedor no conoce el ISBN |
| Pendientes | Confirma la captura, corrige los campos dudosos o la descarta; sin título no se pierde nada |
| Registrar | Valida con el contrato compartido, resuelve metadatos del ISBN, muestra el error junto al campo y guarda con `PUT /books/:clientId` |
| Ficha | Recibe el `clientId` por la ruta, muestra el ejemplar, permite editarlo, cambiar su estado, valorarlo y borrarlo |
| Buscar | Filtra el catálogo por texto, estado y año, con estado vacío cuando no hay coincidencias |
| Progreso | Calcula las métricas en el cliente sobre el catálogo ya leído: reparto por estado, años de publicación y últimas lecturas |
| Perfil | Cambia el tema, muestra el código de restauración de la cuenta y las capturas pendientes |

### 1. Arquitectura de la integración

La ruta elegida es **MongoDB Atlas con API REST propia** (Express + Mongoose).
Se descartó Firebase porque el dominio necesita garantías que se aplican en la
base y no en el cliente: búsqueda por texto con índice propio (`$text` sobre
`title` y `authors`), dos índices únicos que hacen idempotente el alta
(`accountId` + `clientId` y `accountId` + `isbn`) y validadores `$jsonSchema`
que rechazan un documento mal formado aunque el servidor tenga un error. Con el
SDK del proveedor desde la app, esas garantías quedarían repartidas en el
cliente y sin un lugar único donde validar.

El costo de tener API propia es un servidor que desplegar y proteger; se paga
con tres piezas: el token en `Authorization`, validación Zod en
`middleware/validate.ts` y límite de tasa en las rutas de ISBN, que son las que
salen a internet.

La API corre desplegada en Render en <https://bookshelf-movil.onrender.com>,
sobre el plan gratuito: la instancia se suspende tras quince minutos sin tráfico
y el primer pedido tarda entre 30 y 60 segundos, así que `GET /health` la despierta
antes de abrir la app. La cadena de conexión vive solo como variable del
proveedor, nunca en el repositorio.

El recorrido de un dato, de la pantalla a la base y de vuelta:

```
  Pantalla (app/(tabs)/index.tsx, features/catalog/…)
        │  no hace fetch: llama a un servicio
        ▼
  services  ·  apps/mobile/features/catalog/lib/api-catalog.ts
        │  arma la consulta del dominio
        ▼
  lib/api.ts  ·  único lugar que conoce EXPO_PUBLIC_API_URL y el token
        │  HTTPS + Authorization: Bearer <token>
        ▼
  Express  ·  apps/api/src/modules/books/routes.ts
        │  middleware/auth.ts resuelve el accountId desde el token
        ▼
  controller.ts → service.ts → repository.ts
        │  Mongoose
        ▼
  MongoDB Atlas  ·  books, authors, reading_sessions, accounts, isbn_metadata
        │  respuesta JSON
        ▼
  lib/api.ts → servicio → estado del componente → interfaz
```

Los estados de carga y error viven en las pantallas conectadas, no en el
servicio: `ShelfSkeleton` mientras llega la primera página, `ShelfLoadError` con
acción de reintentar, `ShelfEmpty` cuando la consulta vuelve vacía y
`ConnectionBanner` para la pérdida de red. Si no hay conexión, la operación se
encola: el espejo del teléfono (`lib/offline/catalog-sync.ts`) guarda lo que se
vio y el `outbox` (`lib/offline/outbox.ts` + `sync.ts`) retiene el comando hasta
que vuelva la red, en lugar de perderlo.

Rutas del recorrido (las de ISBN son auxiliares del alta):

| Método y ruta | Autenticación | Qué hace |
|---|---|---|
| `POST /accounts` | pública | Crea la cuenta y devuelve el token una sola vez |
| `GET /accounts/me` | `Authorization: Bearer` | Valida un código de restauración antes de reemplazar la sesión |
| `GET /books` | token | Lista el catálogo de la cuenta, con `?status=` y `?q=` |
| `GET /books/:clientId` | token | Ficha de un ejemplar |
| `PUT /books/:clientId` | token | Crea o reemplaza el ejemplar: idempotente por `clientId` |
| `DELETE /books/:clientId` | token | Borrado real; el historial de estados sobrevive |
| `GET /isbn/:isbn` | pública, con límite de tasa | Metadatos del ISBN: caché y después proveedores |

Las métricas del Progreso no son otra consulta: se calculan en el teléfono con
`computeMetrics` de `packages/shared` sobre el catálogo ya leído, así que el
mismo cálculo sirve a la pantalla y, cuando vuelva la exportación, al archivo.

Las pantallas y su lugar en el árbol de rutas, todas con Expo Router:

| Archivo | Pantalla | Qué hace |
|---|---|---|
| `apps/mobile/app/_layout.tsx` | Raíz | Carga las fuentes, tiñe la ventana nativa, hidrata el tema y envuelve el árbol en `QueryClientProvider`, la configuración del API y `IdentityGate` |
| `apps/mobile/app/(tabs)/_layout.tsx` | Pestañas | Cuatro destinos con barra propia (`BottomNav`) |
| `apps/mobile/app/(tabs)/index.tsx` | Biblioteca | La estantería: filtros por estado y año, orden, rechazos sin guardar y acceso al escáner |
| `apps/mobile/app/(tabs)/buscar.tsx` | Buscar | Texto, estado y año sobre el catálogo completo |
| `apps/mobile/app/(tabs)/seguimiento.tsx` | Progreso | Métricas del catálogo: reparto por estado, años de publicación y últimas lecturas |
| `apps/mobile/app/(tabs)/perfil.tsx` | Perfil | Tema de la app, código de restauración y capturas pendientes |
| `apps/mobile/app/scan.tsx` | Escáner | Cámara y lectura del código de barras |
| `apps/mobile/app/pending.tsx` | Pendientes | Revisión de lo capturado: confirmar, corregir o descartar |
| `apps/mobile/app/register.tsx` | Registrar | Alta manual con ISBN, metadatos y estado |
| `apps/mobile/app/book/[clientId].tsx` | Ficha | Detalle, edición, cambio de estado y borrado |
| `apps/mobile/app/draft/[isbn].tsx` | Borrador | Alta que nació sin metadatos y se completa a mano |

Los flujos entran desde abajo y el detalle desde el costado: la dirección dice
si es un paso del mismo trabajo o un destino nuevo. El regreso, tras guardar o
promover un borrador, usa `router.dismissTo('/')` en lugar de apilar pantallas:
la persona vuelve a la Biblioteca y no a un historial de formularios.

Cada pantalla conectada resuelve sus cuatro estados: esqueleto mientras llega la
primera página, error con acción de reintentar, vacío con un mensaje útil y el
contenido real. `ConnectionBanner` cubre la pérdida de red sin tapar la lista.

#### Estados, red y límites de la interfaz

**Teclado.** El borde inferior fijo (la barra con «Guardar») se retira mientras
el teclado está abierto y vuelve al cerrarlo, para que el campo que se está
escribiendo nunca quede debajo de una acción. La medida no se estima con la
geometría: `lib/keyboard.ts` escucha los eventos reales del teclado y la única
regla es su visibilidad, porque cualquier cuenta de píxeles depende del
dispositivo. Registrar, la ficha y el perfil combinan esa señal con
`KeyboardAvoidingView`.

**Zonas seguras.** Las pantallas respetan los insets del sistema con
`useSafeAreaInsets`, `useTabTopInset` y `useTabBarHeight`: el contenido no queda
bajo el notch, bajo la barra de gestos ni bajo la barra de pestañas.

**Carga cognitiva.** El alta pide un ISBN (escaneado o tecleado) y el título; el
estado viene elegido y los metadatos se resuelven del proveedor. Si el proveedor
no conoce el libro, la captura no se pierde: cae en un borrador que se completa a
mano y después se promueve a ejemplar.

**Estado y confianza.** Guardar devuelve a la Biblioteca, que vuelve a leer del
API y del espejo local: el ejemplar aparece sin refrescar a mano. Si no hay red,
la operación se encola en el `outbox` y la persona ve que quedó pendiente en
lugar de creer que se guardó o que se perdió. El borrado no tiene deshacer y la
interfaz lo dice antes de confirmar.

**Sin señal, sin pantalla en blanco.** El catálogo se lee del espejo del
teléfono, así que abrir la app sin red muestra lo último que se vio, con el aviso
de conexión; solo una escritura nueva espera en la cola.

**Un solo lugar conoce las rutas.** `features/catalog/lib/api-catalog.ts` arma
las consultas y `lib/api.ts` es el único archivo que conoce la URL y el token.
Ninguna pantalla llama a `fetch` ni compone una URL.

### 2. Modelo de datos

Cinco colecciones, todas del caso de uso principal. Las tres primeras sostienen
el catálogo; las dos últimas son la identidad y la caché de metadatos que el
escáner necesita.

**`books`**: un ejemplar del catálogo. Se embebe lo que se lee siempre con el
libro y no cambia: los nombres en `authors`, para que la grilla los pinte sin un
`$lookup` por fila. La referencia va en `authorKeys`, que apunta a
`authors.nameKey` en el mismo orden que `authors`, y sirve para contar libros por
autor sin comparar cadenas con tildes. `accountId` referencia la cuenta dueña.
La identidad del libro es `accountId` + `clientId`: el `clientId` lo genera el
teléfono, y por eso el guardado es un `PUT` idempotente y no un `POST` que
duplicaría al reintentar.

```json
{
  "_id": ObjectId("6710a1b2c3d4e5f6071829f0"),
  "accountId": "3f2a1c88-9b7e-4e21-8a55-0c1d2e3f4a5b",
  "clientId": "b41d9e07-2c6a-4f13-9d8b-7e5a0c3b1f92",
  "isbn": "9788437604572",
  "title": "Cien años de soledad",
  "authors": ["Gabriel García Márquez"],
  "authorKeys": ["garcia marquez gabriel"],
  "publisher": "Sudamericana",
  "publishedYear": 1967,
  "pageCount": 471,
  "coverUrl": "https://covers.openlibrary.org/b/isbn/9788437604572-L.jpg",
  "synopsis": "La historia de la familia Buendía en Macondo.",
  "language": "es",
  "status": "read",
  "rating": 5,
  "notes": null,
  "editedAt": ISODate("2026-11-02T18:20:00Z"),
  "deletedAt": null,
  "updatedAt": ISODate("2026-11-02T18:20:00Z")
}
```

**`authors`**: el autor como entidad propia, porque el mismo nombre escrito con
otra capitalización o con tildes debe caer en una sola fila y se cuenta cuántos
libros tiene. La identidad es `nameKey`, la forma normalizada del nombre, con
índice único.

```json
{
  "_id": ObjectId("6710a1b2c3d4e5f60718293b"),
  "nameKey": "garcia marquez gabriel",
  "name": "Gabriel García Márquez",
  "createdAt": ISODate("2026-10-28T11:02:00Z"),
  "updatedAt": ISODate("2026-10-28T11:02:00Z")
}
```

**`reading_sessions`**: un cambio de estado de lectura. Va en colección propia
porque crece sin límite y el historial sobrevive al borrado del libro. La
referencia es `bookClientId`, no el `_id` de `books`: es la misma clave de
idempotencia que usa la app. En el alta, `fromStatus` es `null`: no hubo estado
anterior en el servidor.

```json
{
  "_id": ObjectId("6710a1b2c3d4e5f6071829f1"),
  "accountId": "3f2a1c88-9b7e-4e21-8a55-0c1d2e3f4a5b",
  "bookClientId": "b41d9e07-2c6a-4f13-9d8b-7e5a0c3b1f92",
  "fromStatus": "reading",
  "toStatus": "read",
  "changedAt": ISODate("2026-11-02T18:20:00Z"),
  "note": null
}
```

**`accounts`**: la cuenta dueña del catálogo. Guarda el SHA-256 del token, nunca
el token: si esta colección se filtra, no hay credencial que reutilizar.

```json
{
  "_id": ObjectId("6710a1b2c3d4e5f6071829f2"),
  "accountId": "3f2a1c88-9b7e-4e21-8a55-0c1d2e3f4a5b",
  "tokenHash": "9f2c7a1e5b8d3f604a1c2e7b9d5f3a8c1e4b7d2f9a5c3e8b1d6f4a7c2e9b5d31",
  "createdAt": ISODate("2026-10-27T09:15:00Z")
}
```

**`isbn_metadata`**: caché de lo que devolvieron los proveedores al escanear. Se
guarda lo que el proveedor trajo, sin normalizar, más `fieldProvenance` para
saber quién aportó cada campo, `complete` para saber si la ficha sirve tal cual
y `conflicts` cuando Google Books y Open Library no coinciden en un campo. El
índice TTL sobre `resolvedAt` hace que un metadato viejo caduque solo, en lugar
de quedar congelado para siempre. La poda la hace el servicio, no el cliente:
`reportCount` y `reportedBy` siguen ahí para conocer la calidad de un registro.

```json
{
  "_id": ObjectId("6710a1b2c3d4e5f6071829f3"),
  "isbn": "9788437604572",
  "title": "Cien años de soledad",
  "authors": ["Gabriel García Márquez"],
  "publisher": "Sudamericana",
  "publishedYear": 1967,
  "pageCount": 471,
  "coverUrl": "https://covers.openlibrary.org/b/isbn/9788437604572-L.jpg",
  "source": "open_library",
  "complete": true,
  "fieldProvenance": { "title": "open_library", "coverUrl": "open_library" },
  "resolvedAt": ISODate("2026-11-20T12:00:00Z"),
  "reportCount": 0,
  "reportedBy": []
}
```

Índices que la app usa de verdad: `{ accountId, clientId }` único y
`{ accountId, isbn }` único en `books`, que son lo que hace idempotente el
guardado y evita el mismo ejemplar dos veces; `{ accountId, status }` para el
filtro de la Biblioteca; un índice de texto sobre `title` y `authors` para
Buscar; `{ nameKey }` único en `authors`; `{ bookClientId, changedAt: -1 }` en
`reading_sessions` para el historial; `{ tokenHash }` único en `accounts`; y
`{ isbn }` único más el TTL de `resolvedAt` en `isbn_metadata`.

### 3. Evidencia de la base

El catálogo real se revisa en **MongoDB Atlas** (o en Compass, con la misma
cadena): la base del avance se llama `bookshelf` y sus colecciones son las cinco
de la sección anterior.

Las capturas están tomadas en el Data Explorer de Atlas, con las colecciones ya
pobladas. Los conteos son los de la fecha de la entrega: la app sigue
escribiendo, así que la base puede mostrar alguno más.

| Colección | Captura | Qué muestra |
|---|---|---|
| Colecciones | <img src="img/avance-2/08-atlas-colecciones.png" width="480"> | las cinco colecciones con documentos e índices: `books` 13 y 5, `reading_sessions` 22 y 2, `authors` 12 y 2, `isbn_metadata` 6 y 3, `accounts` 2 y 2 |
| `books` | <img src="img/avance-2/08-atlas-books.png" width="480"> | 13 documentos con `accountId`, `clientId`, `authorKeys`, `status`, `rating` y las fechas como `ISODate` |
| Índices de `books` | <img src="img/avance-2/08b-atlas-indices-books.png" width="480"> | los cinco índices en `READY`: el único de idempotencia, el único de ISBN, el compuesto de estado y el `$text` de búsqueda |
| `authors` | <img src="img/avance-2/09-atlas-authors.png" width="480"> | 12 autores: `nameKey` en minúsculas y sin tildes junto al `name` tal como lo escribió el proveedor |
| `reading_sessions` | <img src="img/avance-2/10-atlas-sessions.png" width="480"> | 22 cambios de estado con `fromStatus` (nulo en el alta), `toStatus`, `changedAt` y `note`, el comentario del cambio |
| `accounts` | <img src="img/avance-2/11-atlas-accounts.png" width="480"> | las dos cuentas con `accountId`, `createdAt` y `tokenHash`; el token en claro no aparece en ninguna parte |
| `isbn_metadata` | <img src="img/avance-2/12-atlas-isbn.png" width="480"> | 6 fichas con `source`, `complete`, `resolvedAt` y `fieldProvenance`; el TTL sobre `resolvedAt` es el tercer índice de la colección |
| Validador | <img src="img/avance-2/13-atlas-validador.png" width="480"> | el `$jsonSchema` aplicado a `books`: campos requeridos, `additionalProperties: false`, `Action: Error` y `Level: Strict` |

Los conteos son los de la fecha de la entrega. Doce de los catorce ejemplares de
la semilla siguen ahí —dos se borraron desde la ficha de la app, y eso es la
prueba de que el `DELETE` del ejemplar borra en la base y deja el historial en
`reading_sessions`—, más uno registrado desde otra cuenta, que es la prueba de
que el catálogo está aislado por `accountId`. El historial suma las veinte
transiciones sembradas, el alta y un cambio hechos desde el teléfono; las
sesiones que escribe la app llevan `note: null` porque el flujo no pide
comentario, mientras las de la semilla traen la nota del momento. Las seis fichas
de `isbn_metadata` son las que la app resolvió al escanear, con la fecha de la
resolución en `resolvedAt`.

La base se verifica con el ejecutor de `database/`, el mismo que la crea:

```bash
node --env-file=apps/api/.env database/run.mjs schema
node --env-file=apps/api/.env database/run.mjs reject
```

`schema` informa, colección por colección, que el validador `$jsonSchema` quedó
aplicado. `reject` intenta cuatro inserciones inválidas y la base las rechaza
todas, más una válida que sí entra:

```
rechazado: caso 1: books con clientId que no es UUID
rechazado: caso 2: books con status "leyendo"
rechazado: caso 3: books con editedAt como texto y no como fecha BSON
rechazado: caso 4: books válido pero sin accountId
aceptado: caso 5: books válido del modelo nuevo
Resumen: 4 de 4 inserciones inválidas del modelo nuevo rechazadas
```

Los índices los crea la API al arrancar y se leen de la propia base: nueve
propios, más el `_id_` de cada una de las cinco colecciones, catorce en total.
`accounts.tokenHash` y `authors.nameKey` únicos; `books` con
`(accountId, clientId)`, `(accountId, isbn)`, `(accountId, status)` y el índice
`$text` de búsqueda; `reading_sessions` con `(bookClientId, changedAt)`; y el TTL
de 90 días sobre `isbn_metadata.resolvedAt`.

El único de `(accountId, clientId)` es el que sostiene el alta idempotente: el
contador de uso de Atlas lo muestra con 22 operaciones desde el 9 de diciembre,
una por cada `PUT /books/:clientId`. El de estado y el de texto quedan para las
consultas del servidor; hoy la app filtra sobre el catálogo ya leído, para que
el mismo filtro funcione sin red contra el espejo local.

### 4. Seguridad y validación

La validación ocurre en tres capas, y la tercera no se puede saltar desde la app.

1. **Formulario.** Los contratos Zod de `packages/shared` son los mismos que usa
   el servidor, así que el cliente no puede inventar reglas más laxas. El botón
   se desactiva mientras guarda, para no duplicar por doble toque.
2. **Servidor.** `middleware/validate.ts` valida el comando con Zod antes de
   tocar la base, y el esquema Mongoose de cada módulo
   (`apps/api/src/modules/*/schema.ts`) impone tipos, `required`, `enum` y
   `min`. El `accountId` lo escribe `middleware/auth.ts` a partir del token y de
   ningún otro lado: aceptarlo del cuerpo permitiría escribir en el catálogo
   ajeno.
3. **Base.** Cada una de las cinco colecciones tiene un validador `$jsonSchema`
   en `database/schema/01-books.js` … `05-isbn.js`, aplicado con `collMod`,
   `validationLevel: "strict"` y `validationAction: "error"`. Un documento
   inválido se rechaza aunque la API tenga un error.

La prueba de rechazo es `database/schema/probar-rechazo.js`:
`node --env-file=apps/api/.env database/run.mjs reject` inserta un documento
inválido y muestra el error de la base.

Las credenciales viven fuera del repositorio: los `.env` reales están ignorados y
el repositorio solo lleva los archivos de ejemplo, con los nombres y sin valores.

| Archivo | Variable | Obligatoria | Qué es |
|---|---|---|---|
| `apps/api/.env` | `MONGO_URI` | sí | Cadena de conexión del cluster de Atlas; solo la conoce el backend |
| `apps/api/.env` | `PORT` | no (4000) | Puerto donde escucha la API |
| `apps/api/.env` | `NODE_ENV` | no (`development`) | Entorno del proceso |
| `apps/api/.env` | `GOOGLE_BOOKS_API_KEY` | no | Metadatos de ISBN; sin ella se resuelve con Open Library |
| `apps/api/.env` | `GOOGLE_BOOKS_TIMEOUT_MS` | no (5000) | Espera máxima a Google Books |
| `apps/api/.env` | `OPEN_LIBRARY_TIMEOUT_MS` | no (20000) | Espera máxima al proveedor de respaldo |
| `apps/mobile/.env` | `EXPO_PUBLIC_API_URL` | sí | URL base de la API; en el teléfono, la IP del equipo |
| entorno del comando | `MONGODB_DB` | no (`bookshelf`) | Base que usan los scripts de `database/` |

`EXPO_PUBLIC_API_URL` es pública por diseño: el prefijo `EXPO_PUBLIC_` hace que
Expo compile la variable **dentro del bundle**, así que cualquiera puede leerla
con un `strings` del binario. Por eso solo contiene una URL y nunca una
credencial. La cadena de MongoDB no tiene prefijo público y no se importa desde
la app: el teléfono no conoce la base, solo la URL de la API.

### 5. Funcionalidad nativa: cámara

La funcionalidad nativa es la **cámara**, dentro del caso de uso principal: es
el modo normal de dar de alta un libro. Escanear el código de barras del ISBN
evita teclear trece dígitos.

El recorrido es `app/scan.tsx` → `app/pending.tsx` → alta del ejemplar. El
escáner lee códigos EAN-13 con `expo-camera`, acumula lecturas en una sesión (no
exige una por una) y las deja en la cola local de capturas. En pendientes se
revisa cada captura: si el proveedor conoce el ISBN, se confirma el título y el
ejemplar se crea con `PUT /books/:clientId`; si no lo conoce o no hay red, la
captura cae en un **borrador** (`app/draft/[isbn].tsx`) que se completa a mano y
se promueve a ejemplar. Nada se pierde por no saber su título.

El dato obtenido en el teléfono termina en la base: el ISBN escaneado es el
mismo que se ve después en la ficha, y al guardar se escribe el documento en
`books` con su fila en `reading_sessions`.

Los permisos se piden con `expo-camera` al entrar al escáner, con el mensaje
declarado en `app.json` («BookShelf usa la cámara para escanear el ISBN de tus
libros»). Si el usuario rechaza el permiso, `components/CameraPermissionGate.tsx`
intercepta el caso: explica qué se pierde y ofrece la salida manual, así que la
app no se rompe ni queda en una pantalla en blanco. El micrófono está bloqueado
explícitamente en `app.json` porque la app no graba audio.

Funciona en Expo Go con SDK 58, sin development build.

Las capturas están tomadas en el teléfono físico (Android 17, Expo Go):

| Momento | Captura |
|---|---|
| La app explica para qué pide la cámara, antes de tocar nada | <img src="img/avance-2/15-permiso-camara.png" width="185"> |
| El diálogo del sistema operativo, sobre esa explicación | <img src="img/avance-2/15-permiso-sistema.png" width="185"> |
| El escáner con la cámara abierta y el marco de lectura | <img src="img/avance-2/14-escaner.png" width="185"> |
| La cola de pendientes con la captura de un ISBN esperando revisión | <img src="img/avance-2/16-pendientes.png" width="185"> |
| El ejemplar ya guardado, con el ISBN escaneado y sus metadatos | <img src="img/avance-2/17-ficha-isbn.png" width="185"> |

El diálogo del sistema aparece a nombre de **Expo Go**, no de BookShelf: es la app
que ejecuta el bundle en desarrollo. La explicación previa y la salida manual sí
son de la aplicación.

---

### 6. Bitácora de IA generativa

#### Herramienta y forma de trabajo

| Herramienta | Forma de uso | Para qué se usó |
|---|---|---|
| Gemini | Chat web (gemini.google.com) | Elegir la base de datos, decidir cómo modelar los autores y resolver la lectura del código de barras |

Fueron tres consultas puntuales. Cada una partió de una decisión concreta del
proyecto, no de una pregunta general, y terminó en el código o en el teléfono.

La forma de trabajo fue siempre la misma:

1. Dar contexto exacto: los campos del documento, la versión del SDK, el síntoma.
2. Leer la respuesta completa y no copiar código sin entenderlo.
3. Comprobar en el código, con TypeScript, con el lint o en el dispositivo.
4. Anotar qué se aceptó, qué se descartó y por qué.

Lo que no se pudo comprobar no se presentó como cierto: quedó marcado como no
verificado.

#### Prompts principales

> «Estoy haciendo una app móvil en React Native con Expo para catalogar libros
> personales escaneando el ISBN. Cada libro guarda: ISBN, título, autores,
> editorial, año, páginas, portada, estado de lectura (leyendo, leído, por leer),
> puntuación de 1 a 5 y notas privadas. Además necesito búsqueda por texto,
> filtro por estado, un historial de cambios de estado y un agregado de libros
> por autor. Dudo entre Firebase (Firestore) y MongoDB Atlas con una API REST
> propia en Express y Mongoose. ¿Cuál conviene para este dominio y por qué?
> Responde corto.»

> «En MongoDB, para una app de libros donde la lista muestra los autores en cada
> tarjeta y además quiero contar cuántos libros tiene cada autor: ¿embebo los
> nombres de los autores dentro del documento del libro o los guardo en una
> colección aparte con referencias? ¿Y cómo evito que el mismo autor escrito con
> tilde y sin tilde quede duplicado? Responde corto.»

> «En Expo Go con SDK 58, quiero leer el código de barras EAN-13 de un libro
> desde una pantalla de escáner hecha con expo-camera. ¿Qué API de expo-camera
> uso hoy para leer códigos de barras? ¿Y qué hago si el usuario niega el permiso
> de cámara para que la app no quede en blanco? Responde corto.»

#### Caso 1. MongoDB con API propia o Firebase

**Qué respondió:** que conviene MongoDB con API propia, y acertó en los motivos
que el proyecto comprobó después: el agregado por autor se resuelve con
`$unwind` y `$group`, el índice `$text` da búsqueda en español sin servicio
externo, y Firestore estándar no tiene búsqueda de texto. Para el filtro por
estado reconoció que cualquiera de las dos bases sirve.

**Qué tenía de equivocado:** afirmó que las agregaciones dinámicas en Firestore
requieren «Enterprise edition con Pipelines». No es comprobable desde este
proyecto y no se usó: queda como afirmación no verificada, no como hecho.

**Qué faltaba:** la razón que terminó decidiendo el asunto no aparece en su
respuesta. El catálogo es por cuenta y el alta tiene que ser idempotente, y eso
se consigue con dos índices únicos que la base hace cumplir: `accountId` +
`clientId` y `accountId` + `isbn`. Con el SDK desde la app esa garantía viviría
en el cliente.

**Qué quedó en el proyecto:** MongoDB Atlas detrás de una API REST propia, con
los dos índices únicos, `$text` sobre título y autores, y `$jsonSchema` aplicado
en la base.

#### Caso 2. Embeber o referenciar los autores

**Qué respondió:** embeber los nombres dentro del documento del libro para
listar sin `$lookup`, y usar una clave normalizada (minúsculas, sin diacríticos)
para contar y para el índice único. Si hiciera falta una colección de autores
aparte, propuso el patrón de referencia extendida: guardar `{ _id, name }` en el
libro.

**Qué ofreció de más, y se descartó:** resolver los duplicados con
`collation: { locale: "es", strength: 1 }` en vez de un campo extra. La idea es
correcta, pero no advierte el costo: la collation tiene que repetirse en cada
consulta y en cada índice, y una consulta sin ella deja de usar el índice. Se
normaliza en código, en un solo lugar.

**Qué faltaba:** que la clave tiene que ir también en el libro, en el mismo orden
que los nombres, para poder agregar por autor sin comparar cadenas con tildes.

**Qué quedó en el proyecto:** los nombres embebidos en `books.authors`, la clave
en `books.authorKeys` (mismo orden) y el autor como entidad en `authors` con
`nameKey` único.

#### Caso 3. Leer el código de barras con expo-camera

**Qué respondió:** empezó avisando que **no podía verificar la API exacta de
expo-camera en el SDK 58** y que respondería por inferencia desde el SDK 51:
`CameraView` con `barcodeScannerSettings={{ barcodeTypes: ["ean13"] }}` y
`onBarcodeScanned`, el hook `useCameraPermissions()`, y para el rechazo la
bifurcación entre `canAskAgain` (volver a pedir) y `Linking.openSettings()`
(cuando ya no se puede).

**Qué tenía de bueno:** la advertencia. Dijo lo que no sabía antes de responder,
y eso permitió comprobarlo en lugar de confiar. La inferencia resultó correcta:
`app/scan.tsx` usa exactamente esa API y `components/CameraPermissionGate.tsx`
resuelve el rechazo con esa misma bifurcación.

**Qué faltaba:** tres cosas que solo aparecen al ejecutar. Que `onBarcodeScanned`
dispara decenas de veces por segundo y hay que desactivarlo mientras se procesa.
Que una de cada cincuenta lecturas trae un código falso con checksum válido, así
que hay que exigir lecturas repetidas antes de aceptar un ISBN. Y que el mensaje
de permiso y el bloqueo del micrófono se declaran en `app.json`.

**Qué quedó en el proyecto:** el escáner con `CameraView`, la puerta de permiso
con salida manual, la política de confirmar tres lecturas seguidas y la escritura
del ejemplar en `books` con su fila en `reading_sessions`.

#### Verificación

`npm run typecheck` y `npm run lint` en la raíz del monorepo. La base se comprueba
con el ejecutor de `database/`: `--self-check` parsea los scripts sin red,
`schema` informa qué validador quedó aplicado y `reject` demuestra que la base
rechaza los documentos inválidos. Lo que depende del teléfono se comprobó en el
dispositivo: los permisos, la lectura del código y el guardado del ejemplar.

#### Lecciones sobre el uso de la IA

- **La advertencia vale más que la respuesta.** En el caso 3 la IA dijo primero
  que no conocía el SDK 58. Eso convirtió una respuesta en una hipótesis, y la
  hipótesis se comprobó.
- **Acierta la arquitectura y falla en el detalle operativo.** Recomendó la base
  correcta y el modelado correcto, pero no anticipó que la collation hay que
  repetirla en cada consulta ni que el escáner dispara en ráfaga.
- **Lo que decide no siempre es lo que pregunta la IA.** El argumento decisivo
  para la base fueron los índices únicos que hacen idempotente el alta, y no
  apareció en su respuesta.
- **La comprobación no se delega.** Ninguna de las tres respuestas valió sin el
  código, el lint o el teléfono detrás.
