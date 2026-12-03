import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

const https = process.env.BUON_HTTPS === '1'
  ? {
      cert: readFileSync('.local-https/buon.pem'),
      key: readFileSync('.local-https/buon-key.pem'),
    }
  : undefined

export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      includeAssets: ['apple-touch-icon.png'],
      registerType: 'autoUpdate',
      manifest: {
        id: './',
        name: 'Buon — Wardrobe tracker',
        short_name: 'Buon',
        description: 'A private wardrobe and wear tracker.',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#f7f6f2',
        theme_color: '#f7f6f2',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,png,webmanifest}'] },
    }),
  ],
  server: { https },
  preview: { https },
})
