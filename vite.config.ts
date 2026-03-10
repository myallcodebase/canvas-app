import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  optimizeDeps: {
    // pdfjs-dist uses dynamic imports; exclude to avoid pre-bundling issues
    exclude: ['pdfjs-dist'],
  },
  worker: {
    format: 'es',
  },
})
