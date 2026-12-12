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
        canvas: {
          light: '#F5F4F0',
          dark: '#0A0B0D',
        },
        surface: {
          light: '#FFFFFF',
          dark: '#141519',
          hoverLight: '#EFECE6',
          hoverDark: '#1C1E24',
        },
        border: {
          subtleLight: 'rgba(20, 20, 19, 0.08)',
          subtleDark: 'rgba(255, 255, 255, 0.08)',
        },
        accent: {
          DEFAULT: '#FF5C35',
          hover: '#E24A24',
          subtle: 'rgba(255, 92, 53, 0.14)',
        },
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
