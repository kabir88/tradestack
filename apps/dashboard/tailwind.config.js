/** @type {import('tailwindcss').Config} */
module.exports = {
  presets: [require('@kicksvault/ui/tailwind.config')],
  content: [
    './src/**/*.{ts,tsx}',
    '../../packages/ui/src/**/*.{ts,tsx}',
  ],
};
