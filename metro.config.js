// Learn more: https://docs.expo.dev/guides/customizing-metro
const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);

// NativeWind compiles src/global.css (Tailwind + our design-token variables) at build time.
module.exports = withNativeWind(config, { input: './src/global.css' });
