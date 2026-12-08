/** @type {import('tailwindcss').Config} */
const sans = ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'];

module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // App design tokens (see screens-png)
        ink: { DEFAULT: '#0F1B2D', soft: '#33415C', muted: '#5B6B7F', faint: '#8A97A8' },
        primary: { DEFAULT: '#0B5ED7', dark: '#0A3D91', deep: '#082C6B', soft: '#EAF2FD', line: '#C9DDF8' },
        cta: { DEFAULT: '#C94A0C', dark: '#A93D08', soft: '#FDEDE4' },
        ok: { DEFAULT: '#2E7D32', soft: '#EAF4EA' },
        warn: { DEFAULT: '#B45309', soft: '#FEF3E2' },
        danger: { DEFAULT: '#C62828', soft: '#FDECEC' },
        surface: { DEFAULT: '#F3F5F9', 2: '#EEF2F7' },
        line: { DEFAULT: '#E6EAF0', strong: '#D5DCE5' },

        // Legacy keys, remapped so every older screen and the admin panel
        // pick up the new palette without touching their markup.
        brand: {
          gold: '#C94A0C',
          pink: '#0B5ED7',
          beige: '#EAF2FD',
          cream: '#EEF2F7',
          dark: '#0F1B2D',
          light: '#F3F5F9',
        }
      },
      fontFamily: {
        sans,
        serif: sans,
        decorative: sans,
      },
      borderRadius: {
        '4xl': '2rem',
      },
      boxShadow: {
        card: '0 1px 2px rgba(15, 27, 45, 0.04), 0 2px 8px rgba(15, 27, 45, 0.04)',
        raised: '0 8px 24px -8px rgba(15, 27, 45, 0.18)',
        bar: '0 -1px 0 rgba(15, 27, 45, 0.06), 0 -8px 24px -12px rgba(15, 27, 45, 0.12)',
      },
      spacing: {
        safe: 'env(safe-area-inset-bottom)',
      },
      keyframes: {
        'sheet-in': { from: { transform: 'translateY(100%)' }, to: { transform: 'translateY(0)' } },
        'fade-in': { from: { opacity: 0 }, to: { opacity: 1 } },
        'drawer-in': { from: { transform: 'translateX(-100%)' }, to: { transform: 'translateX(0)' } },
      },
      animation: {
        'sheet-in': 'sheet-in 260ms cubic-bezier(0.2, 0.8, 0.2, 1)',
        'fade-in': 'fade-in 200ms ease-out',
        'drawer-in': 'drawer-in 240ms cubic-bezier(0.2, 0.8, 0.2, 1)',
      },
    },
  },
  plugins: [],
}
