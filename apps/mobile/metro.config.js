const path = require("node:path");

const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// Metro indexa las raices del workspace (`watchFolders`) y resuelve cada paquete
// desde un `node_modules`. `@bookshelf/shared` es un enlace de npm cuyo destino
// es una ruta absoluta de la unidad real, asi que al construir desde otra raiz
// (la unidad sustituida `X:` del APK local) el paquete queda fuera de las
// raices indexadas y el bundle falla con «@bookshelf/shared could not be found
// within the project or in these directories: ..\..\node_modules». Mapearlo a
// su ruta lexical mantiene la resolucion dentro de las raices en ambas formas,
// sin cambiar la resolucion normal: el mapeo solo se consulta cuando el
// `node_modules` no encontro el paquete.
const sharedPackageRoot = path.resolve(__dirname, "../../packages/shared");

config.resolver.extraNodeModules = {
  ...config.resolver.extraNodeModules,
  "@bookshelf/shared": sharedPackageRoot,
};

// Expo ya incluye ese directorio en `watchFolders` cuando el workspace se
// detecta; se asegura sin duplicar raices para que la ruta mapeada siempre este
// indexada, tambien si el globbing del workspace no ve la unidad sustituida.
config.watchFolders = [
  ...new Set([...(config.watchFolders ?? []), sharedPackageRoot]),
];

// `@bookshelf/shared` declara sus imports relativos con extension `.js`, que es
// la forma correcta en ESM de Node. Metro no la mapea al `.ts` fuente por su
// cuenta, asi que un import valido para tsc y para tsx no resuelve aqui.
// Alias `@/` a la raiz de `apps/mobile`: `@/lib/api` resuelve a `<apps-mobile>/lib/api`,
// igual que el `paths` del tsconfig. El prefijo se convierte a ruta absoluta y el
// resolutivo por defecto hace el resto (extensiones, plataforma, paquete).
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const isAppAlias = moduleName.startsWith("@/");
  if (isAppAlias) {
    moduleName = path.resolve(__dirname, moduleName.slice(2));
  }

  // El mismo tratamiento `.js` -> `.ts` del alias y de los imports relativos:
  // sin un .ts detras, se intenta la resolucion normal.
  if ((isAppAlias || moduleName.startsWith(".")) && moduleName.endsWith(".js")) {
    try {
      return context.resolveRequest(context, moduleName.slice(0, -3), platform);
    } catch {
      // Sin un .ts detras, se intenta la resolucion normal.
    }
  }

  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
