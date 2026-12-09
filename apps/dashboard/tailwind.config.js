/** @type {import('tailwindcss').Config} */
module.exports = {
  presets: [require('@tradestack/ui/tailwind.config')],
  content: [
    './src/**/*.{ts,tsx}',
    '../../packages/ui/src/**/*.{ts,tsx}',
  ],
};
