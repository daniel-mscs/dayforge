import process from 'node:process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

const noApk = process.env.DAYFORGE_APK === '1'

export default defineConfig({
  // Build de produção sem console.log/debug (Play Store); erros continuam
  esbuild: {
    pure: ['console.log', 'console.debug', 'console.info'],
    drop: ['debugger'],
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // No APK os arquivos já vêm dentro: o cache do PWA só fazia abrir a versão
      // anterior depois de atualizar. Lá o sw.js apaga o cache antigo e se remove.
      selfDestroying: noApk,
      injectRegister: noApk ? null : 'auto',
            devOptions: { enabled: true },
            workbox: {
              maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
              globPatterns: ['**/*.{js,css,html,ico,png,svg}'],
        navigateFallback: 'index.html',
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/.*\.supabase\.co\/.*/i,
            handler: 'NetworkOnly',
          }
        ]
      },
      manifest: {
        name: 'DayForge',
        version: '2',
        short_name: 'DayForge',
        description: 'Forje seu dia. Treino, rotina, saude e habitos.',
        theme_color: '#0f1113',
        background_color: '#0f1113',
        display: 'standalone',
        orientation: 'any',
        scope: '/',
        start_url: '/',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png'
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable'
          }
        ]
      }
    })
  ],
})