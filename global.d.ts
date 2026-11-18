/// <reference types="nativewind/types" />

// Metro (NativeWind) resolves CSS side-effect imports; declare the module so
// `import '@/global.css'` typechecks before Expo generates expo-env.d.ts.
declare module '*.css';
