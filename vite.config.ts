/// <reference types="vitest" />
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    port: 5173,
    open: false,
    // Local agent files are many and never served, and watching them can keep a core busy.
    watch: { ignored: ['**/.claude/**', '**/.tools/**', '**/dist/**'] },
  },
  build: { target: 'es2022' },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
