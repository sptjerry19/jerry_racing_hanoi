import { defineConfig } from 'vite';
import { openFolder } from './tools/vite/open-folder.ts';

export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  plugins: [openFolder('music'), openFolder('traffic')],
  // The work copies change all the time; the game never uses them.
  server: { port: 5191, watch: { ignored: ['**/.work/**'] } },
  build: { chunkSizeWarningLimit: 900, license: { fileName: 'licenses.md' } },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
} as never);
