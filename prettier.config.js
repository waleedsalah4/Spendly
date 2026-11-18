/** @type {import('prettier').Config} */
// prettier-plugin-tailwindcss sorts Tailwind/NativeWind classes in `className`
// using our tailwind.config.js, so class order stays consistent across the app.
module.exports = {
  singleQuote: true,
  semi: true,
  trailingComma: 'all',
  printWidth: 100,
  tabWidth: 2,
  plugins: ['prettier-plugin-tailwindcss'],
  tailwindAttributes: ['className'],
  tailwindConfig: './tailwind.config.js',
};
