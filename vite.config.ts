import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import pkg from './package.json' with { type: 'json' };

// `base: './'` keeps every asset path relative so the build runs from any
// static host or sub-path (GitHub Pages, Netlify, Cloudflare Pages). NF-1, NF-3.
export default defineConfig({
  base: './',
  plugins: [react()],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  build: { target: 'es2020', sourcemap: true },
  test: { environment: 'jsdom', include: ['src/**/*.test.ts'] },
});
