/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        bg:      { DEFAULT: '#0d0d0f', 2: '#141417', 3: '#1a1a1f', 4: '#1f1f26' },
        border:  { DEFAULT: '#2a2a35', light: '#363645' },
        text:    { primary: '#e8e8f0', secondary: '#9898aa', muted: '#606075' },
        accent:  { DEFAULT: '#6366f1', hover: '#4f52d9' },
        green:   { DEFAULT: '#22c55e', dim: '#16a34a' },
        red:     { DEFAULT: '#ef4444', dim: '#dc2626' },
        amber:   { DEFAULT: '#f59e0b', dim: '#d97706' },
        teal:    { DEFAULT: '#14b8a6' },
      },
      fontFamily: {
        sans:  ['Inter', 'system-ui', 'sans-serif'],
        mono:  ['JetBrains Mono', 'Fira Code', 'monospace'],
        display: ['Cal Sans', 'Inter', 'sans-serif'],
      },
      animation: {
        'fade-in': 'fadeIn 0.2s ease-out',
        'slide-up': 'slideUp 0.25s ease-out',
        'pulse-slow': 'pulse 3s cubic-bezier(0.4,0,0.6,1) infinite',
      },
      keyframes: {
        fadeIn:  { from: { opacity: 0 }, to: { opacity: 1 } },
        slideUp: { from: { opacity: 0, transform: 'translateY(8px)' }, to: { opacity: 1, transform: 'translateY(0)' } },
      }
    }
  },
  plugins: [],
}
