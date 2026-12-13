const path = require("node:path");

const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// Mapeo lexical para `@bookshelf/shared` cuando se construye desde una unidad sustituida (`X:`).
const sharedPackageRoot = path.resolve(__dirname, "../../packages/shared");

config.resolver.extraNodeModules = {
  ...config.resolver.extraNodeModules,
  "@bookshelf/shared": sharedPackageRoot,
};

config.watchFolders = [
  ...new Set([...(config.watchFolders ?? []), sharedPackageRoot]),
];

// `@bookshelf/shared` usa extensiones `.js` en ESM y Metro no las mapea a `.ts` por su cuenta; también resuelve el alias `@/`.
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const isAppAlias = moduleName.startsWith("@/");
  if (isAppAlias) {
    moduleName = path.resolve(__dirname, moduleName.slice(2));
  }

  if ((isAppAlias || moduleName.startsWith(".")) && moduleName.endsWith(".js")) {
    try {
      return context.resolveRequest(context, moduleName.slice(0, -3), platform);
    } catch {
      // Fallback a resolución estándar si no hay `.ts` detrás.
    }
  }

  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
