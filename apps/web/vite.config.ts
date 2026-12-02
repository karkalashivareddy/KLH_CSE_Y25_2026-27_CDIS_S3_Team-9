import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

const apiTarget = process.env.E2E_API_TARGET ?? 'http://localhost:8080'

export default defineConfig({
  plugins: [react()],
  test: { include: ['src/**/*.test.{ts,tsx}'], environment: 'jsdom', setupFiles: './src/test-setup.ts', coverage: { reporter: ['text', 'html'] } },
  server: { port: 5173, strictPort: true, proxy: { '/api': apiTarget } },
  build: {
    target: 'es2022',
    cssCodeSplit: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/gsap') || id.includes('node_modules/@gsap')) return 'gsap'
          if (id.includes('node_modules/lenis')) return 'lenis'
          if (id.includes('node_modules/react-dom') || id.includes('node_modules/react/') || id.includes('node_modules/scheduler')) return 'react-vendor'
          if (id.includes('node_modules/react-router') || id.includes('node_modules/@remix-run')) return 'router-vendor'
          if (id.includes('node_modules/lucide-react')) return 'icons-vendor'
        },
      },
    },
  },
})
