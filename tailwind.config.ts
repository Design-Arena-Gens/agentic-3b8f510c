import type { Config } from 'tailwindcss'

export default {
  content: [
    './app/**/*.{js,ts,jsx,tsx}',
    './components/**/*.{js,ts,jsx,tsx}'
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef6ff',
          100: '#d9ebff',
          200: '#b8d8ff',
          300: '#8bbdff',
          400: '#5d9cff',
          500: '#377bff',
          600: '#1e5df5',
          700: '#1749cc',
          800: '#153ca3',
          900: '#13367f'
        }
      }
    }
  },
  plugins: []
} satisfies Config
