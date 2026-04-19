import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        canvas:  'var(--canvas)',
        surface: 'var(--surface)',
        card:    'var(--card)',
        border:  'var(--border-color)',
        hover:   'var(--hover)',
        text: {
          primary:   'var(--text-primary)',
          secondary: 'var(--text-secondary)',
          muted:     'var(--text-muted)',
        },
        acc: {
          a: 'var(--acc-a)',
          b: 'var(--acc-b)',
          c: 'var(--acc-c)',
        },
        indigo: {
          DEFAULT: '#6366f1',
          400: '#818cf8',
          500: '#6366f1',
          600: '#4f46e5',
        },
        success: '#22c55e',
        warning: '#f59e0b',
        danger:  '#ef4444',
        accent:  '#f97316',
      },
      fontFamily: {
        sans:      ['Plus Jakarta Sans', 'system-ui', 'sans-serif'],
        display:   ['Fraunces', 'Georgia', 'serif'],
        cormorant: ['Cormorant Garamond', 'Georgia', 'serif'],
        mono:      ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      animation: {
        'float':       'float-gentle 7s ease-in-out infinite',
        'pulse-slow':  'pulse 3s ease-in-out infinite',
        'spin-slow':   'spin 8s linear infinite',
        'shimmer':     'shimmer 2.5s ease-in-out infinite',
      },
      keyframes: {
        'float-gentle': {
          '0%,100%': { transform: 'translateY(0px) rotate(0deg)' },
          '40%':     { transform: 'translateY(-10px) rotate(0.6deg)' },
          '70%':     { transform: 'translateY(-5px) rotate(-0.4deg)' },
        },
        shimmer: {
          '0%':   { backgroundPosition: '-200% center' },
          '100%': { backgroundPosition: '200% center' },
        },
      },
    },
  },
  plugins: [],
}
export default config
