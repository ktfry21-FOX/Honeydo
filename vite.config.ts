import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '')
  const allowedHosts = (env.PREVIEW_ALLOWED_HOSTS ?? '')
    .split(',')
    .map((host) => host.trim())
    .filter(Boolean)

  return {
    base: env.VITE_BASE || '/',
    plugins: [react()],
    server: {
      host: true,
      port: 3001,
      allowedHosts,
    },
    preview: {
      host: true,
      port: 3001,
      allowedHosts,
    },
  }
})
