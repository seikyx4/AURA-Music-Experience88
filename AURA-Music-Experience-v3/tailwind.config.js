/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'SF Pro Display', 'sans-serif'],
      },
      colors: {
        aura: {
          bg: '#050505',
          soft: '#0B0B0D',
          card: '#16161A',
          text: '#FFFFFF',
          muted: '#A1A1AA',
          purple: '#8B5CF6',
          blue: '#3B82F6',
          pink: '#EC4899',
          red: '#EF4444',
        },
      },
    },
  },
  plugins: [],
};
