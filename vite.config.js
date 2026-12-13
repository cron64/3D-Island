import { defineConfig } from 'vite';

// base './' para que el build funcione desde cualquier carpeta (o como artifact).
export default defineConfig({
  base: './',
  build: { target: 'es2020', chunkSizeWarningLimit: 1500 },
});
