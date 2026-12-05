/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#070F26',
          900: '#0F172A',
          800: '#172554',
          700: '#1E3A8A',
          600: '#1E40AF',
        },
        electric: {
          500: '#2563EB',
          400: '#3B82F6',
          300: '#60A5FA',
          100: '#DBEAFE',
          50: '#EFF6FF',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Manrope', 'system-ui', 'sans-serif'],
        display: ['Manrope', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 4px 20px -2px rgba(15, 23, 42, 0.06)',
        card: '0 1px 3px rgba(15, 23, 42, 0.05), 0 10px 25px -5px rgba(15, 23, 42, 0.04)',
      },
    },
  },
  plugins: [],
}
