/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Surfaces sampled from the approved wireframe
        ink: { 950: '#090b0d', 900: '#0d1115', 800: '#11161b', 700: '#181f26', 600: '#232c34' },
        line: { DEFAULT: '#232c34', strong: '#2f3a44' },
        fg: { DEFAULT: '#e9eef1', dim: '#a3b0ba', faint: '#74818c' },
        // Interactive accent (wireframe cyan, nudged slightly toward turquoise)
        accent: { DEFAULT: '#62d9e6', strong: '#8ae6f0', deep: '#12252d' },
        // Brand mint, taken from the logo's "A"
        mint: { DEFAULT: '#2af5a8', deep: '#10281f' },
        // Warm tone picked from the copper orb in the in-game reactor
        copper: { DEFAULT: '#e39a5d', deep: '#2b1d12' },
        danger: { DEFAULT: '#ec8b8b', deep: '#2b1517' },
      },
      fontFamily: {
        display: ['"Barlow Condensed"', 'Impact', 'ui-sans-serif', 'sans-serif'],
        sans: ['"IBM Plex Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      maxWidth: { page: '76rem' },
    },
  },
  plugins: [],
}
