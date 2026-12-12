import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

function offlineShell() {
  const worker = readFileSync(new URL('./src/service-worker.js', import.meta.url), 'utf8')
  const publicAssets = ['manifest.webmanifest', 'overthinker.svg', 'overthinker-192.png', 'overthinker-512.png']
  return {
    name: 'overthinker-offline-shell',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const files = Object.keys(bundle).sort()
        if (!files.includes('index.html')) throw new Error('The offline app shell is missing index.html.')
        const digest = createHash('sha256').update(worker)
        for (const file of files) {
          const output = bundle[file]
          digest.update(file).update(output.type === 'asset' ? output.source : output.code)
        }
        for (const file of publicAssets) {
          digest.update(readFileSync(new URL(`./public/${file}`, import.meta.url)))
        }
        const version = digest.digest('hex').slice(0, 16)
        const assets = [...files, ...publicAssets].map(file => `/${file}`)
        this.emitFile({
          type: 'asset',
          fileName: 'sw.js',
          source: `const SHELL_VERSION = ${JSON.stringify(version)};\nconst SHELL_ASSETS = ${JSON.stringify(assets)};\n${worker}`,
        })
      },
    },
  }
}

export default defineConfig({
  plugins: [react(), offlineShell()],
})
