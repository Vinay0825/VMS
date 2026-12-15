import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Get target from environment (for E2E tests)
const apiTarget = process.env.VITE_BACKEND_PORT || '5000'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: `http://localhost:${apiTarget}`,
        changeOrigin: true,
        secure: false,
      },
    },
  },
})
