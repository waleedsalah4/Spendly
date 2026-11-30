/** @type {import('prettier').Config} */
// Formatting only. The Tailwind class-sorting plugin was removed on purpose:
// it reordered NativeWind classes on save and made the design work unpredictable.
module.exports = {
  singleQuote: true,
  semi: true,
  trailingComma: 'all',
  printWidth: 100,
  tabWidth: 2,
  // The repo is checked out on Windows with CRLF; preserve each file's endings.
  endOfLine: 'auto',
};
