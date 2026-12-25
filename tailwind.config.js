/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        canvas: '#F5F6FA',
        surface: '#FFFFFF',
        borderSubtle: '#EEF0F6',
        brand: {
          50: '#FAF5FF',
          100: '#F3E8FF',
          200: '#EDE9FE',
          300: '#D8B4FE',
          400: '#C084FC',
          500: '#9333EA',
          600: '#7C2AE8',
          700: '#6D28D9',
          800: '#5B21B6',
          900: '#4C1D95',
        },
      },
      boxShadow: {
        card: '0 4px 20px rgba(17, 24, 39, 0.04)',
        cardHover: '0 8px 28px rgba(124, 42, 232, 0.08)',
      },
    },
  },
  plugins: [],
};
