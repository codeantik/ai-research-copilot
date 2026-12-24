/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter Variable', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono Variable', 'JetBrains Mono', 'monospace'],
      },
      colors: {
        // Colors use rgb(var(--rgb-*) / <alpha-value>) so that /10 /20 /50 etc. work
        bg: {
          DEFAULT: 'rgb(var(--rgb-bg) / <alpha-value>)',
          surface: 'rgb(var(--rgb-surface) / <alpha-value>)',
        },
        raised: 'rgb(var(--rgb-raised) / <alpha-value>)',
        border: {
          subtle:  'rgb(255 255 255 / 0.06)',
          DEFAULT: 'rgb(255 255 255 / 0.10)',
          active:  'rgb(255 255 255 / 0.22)',
        },
        text: {
          primary: 'rgb(var(--rgb-text-primary) / <alpha-value>)',
          muted:   'rgb(var(--rgb-text-muted) / <alpha-value>)',
          dim:     'rgb(var(--rgb-text-dim) / <alpha-value>)',
        },
        accent: {
          DEFAULT: 'rgb(var(--rgb-accent) / <alpha-value>)',
          glow:    'rgb(var(--rgb-accent) / 0.22)',
          muted:   'rgb(45 47 122 / <alpha-value>)',
        },
        success: 'rgb(var(--rgb-success) / <alpha-value>)',
        warning: 'rgb(var(--rgb-warning) / <alpha-value>)',
        danger:  'rgb(var(--rgb-danger) / <alpha-value>)',
      },
      borderRadius: {
        sm:    '6px',
        DEFAULT: '8px',
        md:    '10px',
        lg:    '12px',
        xl:    '16px',
        '2xl': '20px',
      },
      boxShadow: {
        glow:     '0 0 20px var(--color-accent-glow)',
        'glow-sm':'0 0 8px var(--color-accent-glow)',
        surface:  '0 1px 3px rgba(0,0,0,0.4), 0 1px 2px rgba(0,0,0,0.3)',
        raised:   '0 4px 16px rgba(0,0,0,0.5)',
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4,0,0.6,1) infinite',
        'spin-slow':  'spin 2s linear infinite',
      },
    },
  },
  plugins: [],
}
