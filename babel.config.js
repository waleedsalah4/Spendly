// babel-preset-expo already wires react-native-worklets (Reanimated 4) and the
// React Compiler (enabled via app.config.ts experiments). NativeWind adds its
// jsxImportSource transform + preset so `className` is understood on RN components.
module.exports = function (api) {
  api.cache(true);
  return {
    presets: [['babel-preset-expo', { jsxImportSource: 'nativewind' }], 'nativewind/babel'],
  };
};
