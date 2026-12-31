import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const api = 'http://localhost:4000'
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
  server: { port: 5173, strictPort: true, proxy: { '/api': api, '/uploads': api, '/bon': api, '/manifest.webmanifest': api } },
  build: {
    target: 'es2022', manifest: true,
    // Les bibliothèques changent rarement : à chaque mise à jour du site, seul le code de la boutique est retéléchargé.
    rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'vendor', test: /node_modules[\\/](react|react-dom|scheduler|react-router|@tanstack|i18next|react-i18next|sonner|tailwind-merge)[\\/]/ }] } } },
  },
})
