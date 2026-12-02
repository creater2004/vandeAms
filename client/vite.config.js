import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '')
  const port = Number(env.PORT ?? 5173)
  const apiProxyTarget = env.VITE_API_PROXY_TARGET ?? 'http://127.0.0.1:5001'

  return {
    plugins: [react(), tailwindcss()],
    server: {
      port,
      proxy: {
        '/api': apiProxyTarget,
        '/uploads': apiProxyTarget,
      },
    },
  }
})
