import { defineConfig } from 'vite';

declare const process: { env: Record<string, string | undefined> };
import { viteSingleFile } from 'vite-plugin-singlefile';

// Builds the add-on panel into one self-contained dist/index.html (no asset paths to get wrong
// behind Home Assistant ingress). `npm run dev` proxies /api to a local sonora-server.
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  build: {
    target: 'es2022',
    outDir: 'dist',
    emptyOutDir: true,
    reportCompressedSize: false,
  },
  server: {
    port: 5174,
    proxy: {
      '/api': { target: process.env.SONORA_SERVER ?? 'http://127.0.0.1:8099', changeOrigin: true },
    },
  },
});
