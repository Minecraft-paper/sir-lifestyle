/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: '#0e0d0b', 2: '#191714', 3: '#26231e', soft: '#3a352d' },
        gold: { DEFAULT: '#c9a55c', light: '#e3c888', deep: '#8a6a2c' },
        ivory: '#f7f4ee',
        sand: '#efeae1',
        line: '#e4ded3',
        muted: '#6b645a',
      },
      fontFamily: {
        display: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['"Instrument Sans"', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      maxWidth: { shop: '80rem' },
      boxShadow: {
        lift: '0 1px 2px rgba(14,13,11,.06), 0 8px 24px -12px rgba(14,13,11,.18)',
        sheet: '0 24px 64px -24px rgba(14,13,11,.45)',
      },
    },
  },
  plugins: [],
  // hover styles only on devices with a real pointer, so a tap on a phone never leaves a card "stuck" in its hover look
  future: { hoverOnlyWhenSupported: true },
}
