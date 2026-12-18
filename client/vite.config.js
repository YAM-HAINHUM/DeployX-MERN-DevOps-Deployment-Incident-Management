import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const clientDirectory = fileURLToPath(new URL('.', import.meta.url));
const serverDirectory = resolve(clientDirectory, '../server');

export default defineConfig(({ mode }) => {
  const demoEnv = loadEnv(mode, serverDirectory, 'DEMO_');
  return {
    plugins: [react(), tailwindcss()],
    define: {
      'import.meta.env.VITE_DEMO_EMAIL': JSON.stringify(demoEnv.DEMO_EMAIL || ''),
      'import.meta.env.VITE_DEMO_PASSWORD': JSON.stringify(demoEnv.DEMO_PASSWORD || ''),
      'import.meta.env.VITE_DEMO_ADMIN_EMAIL': JSON.stringify(demoEnv.DEMO_ADMIN_EMAIL || ''),
      'import.meta.env.VITE_DEMO_ADMIN_PASSWORD': JSON.stringify(demoEnv.DEMO_ADMIN_PASSWORD || ''),
    },
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: process.env.API_PROXY_TARGET || 'http://127.0.0.1:5000',
          changeOrigin: true,
        },
      },
    },
  };
})
