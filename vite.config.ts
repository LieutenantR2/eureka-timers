import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// BASE_PATH is the GitHub Pages path prefix (e.g. '/eureka-timers'), empty or
// unset when served from the domain root.
const basePath = process.env.BASE_PATH?.replace(/\/+$/, '') ?? ''

// https://vite.dev/config/
export default defineConfig({
  base: `${basePath}/`,
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [react()],
  server: {
    proxy: {
      // Tracker import (dev only): ffxiv-eureka.com's socket refuses connections whose Origin is
      // another site, so the dev server relays them without one.
      '/eureka-tracker-socket': {
        target: 'wss://ffxiv-eureka.com',
        ws: true,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/eureka-tracker-socket/, '/socket'),
        configure: (proxy) => {
          proxy.on('proxyReqWs', (proxyReq) => proxyReq.removeHeader('origin'))
        },
      },
    },
  },
})
