/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: '#183D35',
        emerald: '#23856D',
        cream: '#FFF9F0',
        softwhite: '#FFFFFF',
        charcoal: '#252A28',
        mutedorange: '#E99B59',
        sage: '#DDEBE2',
        beige: '#F2EBDD',
        warmgrey: '#858B87',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Inter"', 'system-ui', 'sans-serif'],
        body: ['"Inter"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 10px 30px -10px rgba(24, 61, 53, 0.08)',
        card: '0 4px 20px -2px rgba(37, 42, 40, 0.06)',
        elevated: '0 20px 45px -15px rgba(24, 61, 53, 0.16)',
      },
    },
  },
  plugins: [],
}
