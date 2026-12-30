import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// L'aperçu applique la même politique de sécurité que le serveur : les tests e2e voient ce qu'elle bloque.
const nginx = readFileSync(new URL('./deploy/nginx.conf', import.meta.url), 'utf8')
const policy = /Content-Security-Policy "([^"]+)"/.exec(nginx)?.[1]
if (!policy) throw new Error('Politique de sécurité introuvable dans deploy/nginx.conf')

// Même adresse que le site, comme derrière nginx.
const proxy = { '/api': 'http://127.0.0.1:5288' }

export default defineConfig({
  plugins: [react()],
  // La politique de sécurité refuse les polices intégrées au CSS.
  build: { assetsInlineLimit: 0 },
  server: { proxy },
  preview: { proxy, host: '127.0.0.1', port: 4174, strictPort: true, headers: { 'Content-Security-Policy': policy } },
  test: { include: ['src/**/*.test.{ts,tsx}'] },
})
