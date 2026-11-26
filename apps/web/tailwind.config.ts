import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: 'var(--bg-canvas)',
        surface: 'var(--bg-surface)',
        ink: 'var(--text-ink)',
        muted: 'var(--text-muted)',
        border: 'var(--border-subtle)',
        accent: 'var(--brand-accent)',
      },
    },
  },
  plugins: [],
};

export default config;
