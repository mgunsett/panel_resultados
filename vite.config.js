import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// En el deploy de producción de Netlify los archivos se piden con la
// dirección completa del sitio (URL la pone Netlify): así el mismo build
// funciona también cargado desde https://ledsportsmarketing.com/panel
// (ver src/lib/panelUrl.js). En local y en los previews, rutas normales.
const { CONTEXT, URL: SITE } = process.env
const base = CONTEXT === 'production' && SITE ? `${SITE}/` : '/'

export default defineConfig({
  base,
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        // Nombre fijo: el index.html de la web de LED Sports los carga
        // siempre con el mismo nombre. Netlify los revalida en cada visita.
        entryFileNames: 'assets/panel.js',
        assetFileNames: (a) => (a.names?.includes('index.css') ? 'assets/panel.css' : 'assets/[name]-[hash][extname]'),
        // El SDK de Firebase es la mitad del peso y casi nunca cambia:
        // en su propio chunk se cachea aparte del código del panel.
        manualChunks: {
          firebase: [
            'firebase/app',
            'firebase/auth',
            'firebase/firestore',
            'firebase/storage',
          ],
        },
      },
    },
  },
})
