/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter Variable', 'system-ui', 'sans-serif'],
        serif: ['Newsreader Variable', 'Georgia', 'serif'],
      },
      colors: {
        bg: {
          DEFAULT: 'rgb(var(--rgb-bg) / <alpha-value>)',
          surface: 'rgb(var(--rgb-surface) / <alpha-value>)',
        },
        raised: 'rgb(var(--rgb-raised) / <alpha-value>)',
        border: {
          DEFAULT: 'rgb(var(--rgb-line) / 0.14)',
          active:  'rgb(var(--rgb-line) / 0.30)',
        },
        text: {
          primary: 'rgb(var(--rgb-text-primary) / <alpha-value>)',
          muted:   'rgb(var(--rgb-text-muted) / <alpha-value>)',
          dim:     'rgb(var(--rgb-text-dim) / <alpha-value>)',
        },
        accent:  'rgb(var(--rgb-accent) / <alpha-value>)',
        success: 'rgb(var(--rgb-success) / <alpha-value>)',
        warning: 'rgb(var(--rgb-warning) / <alpha-value>)',
        danger:  'rgb(var(--rgb-danger) / <alpha-value>)',
      },
    },
  },
  plugins: [],
}
