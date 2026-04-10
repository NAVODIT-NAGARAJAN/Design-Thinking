/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          50:  '#f0fdf4',
          100: '#dcfce7',
          200: '#bbf7d0',
          300: '#86efac',
          400: '#4ade80',
          500: '#22c55e',
          600: '#16a34a',
          700: '#15803d',
          800: '#166534',
          900: '#14532d',
        },
        earth: {
          50:  '#fdf8f0',
          100: '#faefd9',
          200: '#f5ddb3',
          300: '#eec47f',
          400: '#e5a34d',
          500: '#db8529',
          600: '#c06820',
          700: '#9e4e1d',
          800: '#813f1f',
          900: '#6a341d',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      backgroundImage: {
        'field-gradient': 'linear-gradient(135deg, #14532d 0%, #166534 40%, #15803d 70%, #4ade80 100%)',
      },
    },
  },
  plugins: [],
}
