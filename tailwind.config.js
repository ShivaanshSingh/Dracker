/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '"Sora"',
          '-apple-system',
          'BlinkMacSystemFont',
          'Inter',
          'system-ui',
          'sans-serif',
        ],
      },
      colors: {
        void: '#040F16',
        midnight: '#000022',
        oxford: '#001242',
        ocean: '#005E7C',
        cerulean: '#0094C6',
        canvas: {
          light: '#ECF6FA',
          dark: '#040F16',
        },
        surface: {
          light: '#FFFFFF',
          dark: '#001242',
          hoverLight: '#DFF0F7',
          hoverDark: '#005E7C',
        },
        border: {
          subtleLight: 'rgba(0, 94, 124, 0.12)',
          subtleDark: 'rgba(0, 148, 198, 0.20)',
        },
        accent: {
          DEFAULT: 'rgb(var(--accent-rgb) / <alpha-value>)',
          hover: 'rgb(var(--accent-hover-rgb) / <alpha-value>)',
          subtle: 'var(--accent-subtle)',
        },
        onAccent: 'rgb(var(--on-accent-rgb) / <alpha-value>)',
      },
      borderRadius: {
        '2xl': '16px',
        '3xl': '20px',
      },
      boxShadow: {
        subtle: '0 1px 3px rgba(0, 0, 0, 0.04), 0 1px 2px rgba(0, 0, 0, 0.02)',
        floating: '0 8px 30px rgba(0, 0, 0, 0.08)',
        focus: '0 0 0 3px rgba(10, 132, 255, 0.35)',
      },
    },
  },
  plugins: [],
}
