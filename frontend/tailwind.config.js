/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '"InterVariable"',
          '"Plus Jakarta Sans"',
          'Inter',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          'sans-serif',
        ],
        mono: [
          '"JetBrains Mono"',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Monaco',
          'Consolas',
          'monospace',
        ],
      },
      colors: {
        paper: {
          50: '#FAF9F6',
          100: '#F7F5F0',
          200: '#EFECE4',
          300: '#E3E0D8',
        },
        ink: {
          950: '#0C0A09',
          900: '#181715',
          800: '#292524',
          700: '#44403C',
          600: '#57534E',
          500: '#78716C',
          400: '#A8A29E',
        },
        hairline: {
          subtle: '#EDEAE2',
          DEFAULT: '#E3E0D8',
          strong: '#D4D0C7',
        },
        brand: {
          50: '#F5F3EE',
          100: '#ECE8DF',
          200: '#E3E0D8',
          300: '#D4D0C7',
          400: '#A8A29E',
          500: '#57534E',
          600: '#181715',
          700: '#292524',
          800: '#11100E',
          900: '#181715',
          950: '#0C0A09',
        },
        navy: {
          900: '#181715',
          950: '#0C0A09',
        },
      },
      boxShadow: {
        'elevation-1': '0 1px 2px 0 rgba(24, 23, 21, 0.04)',
        'elevation-2': '0 4px 12px -2px rgba(24, 23, 21, 0.06), 0 1px 3px 0 rgba(24, 23, 21, 0.04)',
        'elevation-3': '0 10px 24px -4px rgba(24, 23, 21, 0.08), 0 4px 8px -2px rgba(24, 23, 21, 0.04)',
        'card': '0 1px 2px 0 rgba(24, 23, 21, 0.04)',
        'card-hover': '0 3px 10px -2px rgba(24, 23, 21, 0.07), 0 1px 3px 0 rgba(24, 23, 21, 0.04)',
        'subtle': '0 1px 2px 0 rgba(24, 23, 21, 0.03)',
        'xs': '0 1px 1px 0 rgba(24, 23, 21, 0.04)',
      },
      borderRadius: {
        'sm': '0.25rem',  /* 4px */
        'md': '0.5rem',   /* 8px */
        'lg': '0.75rem',  /* 12px */
        'xl': '1rem',     /* 16px */
        '2xl': '1.25rem', /* 20px */
      },
      transitionDuration: {
        '150': '150ms',
        '250': '250ms',
      },
      transitionTimingFunction: {
        'smooth': 'cubic-bezier(0.16, 1, 0.3, 1)',
      },
      keyframes: {
        'fade-in': {
          '0%': { opacity: '0', transform: 'translateY(4px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'shimmer': {
          '100%': { transform: 'translateX(100%)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'shimmer': 'shimmer 1.5s infinite',
      },
    },
  },
  plugins: [],
}
