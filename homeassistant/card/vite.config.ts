import { defineConfig } from 'vite';

// `npm run build` → dist/sonora-card.js: one minified ES module with everything inlined, ready
// for /config/www or HACS. `npm run dev` serves the mock-hass harness at /dev/index.html.
export default defineConfig({
  build: {
    target: 'es2022',
    outDir: 'dist',
    emptyOutDir: true,
    reportCompressedSize: false,
    rollupOptions: {
      input: 'src/card.ts',
      preserveEntrySignatures: 'strict',
      output: {
        format: 'es',
        entryFileNames: 'sonora-card.js',
        inlineDynamicImports: true,
      },
    },
  },
  server: {
    port: 5175,
    open: false,
  },
});
