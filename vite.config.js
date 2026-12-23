import { defineConfig } from 'vite';

// GitHub Pages serves the site at /multiverse/; local dev stays at /
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/multiverse/' : '/',
  build: { chunkSizeWarningLimit: 1500 },
}));
