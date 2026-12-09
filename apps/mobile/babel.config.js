// Reanimated 4 no funciona sin su plugin de worklets: sin esto el arrastre de la
// hoja falla en el teléfono con un error que no lo nombra.
module.exports = function babelConfig(api) {
  api.cache(true);
  return {
    presets: ["babel-preset-expo"],
    plugins: ["react-native-worklets/plugin"],
  };
};
