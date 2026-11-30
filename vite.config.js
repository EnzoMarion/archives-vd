import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

const require = createRequire(import.meta.url)
const languages = ['fra', 'eng'].map((code) => ({
  name: `${code}.traineddata.gz`,
  path: join(dirname(require.resolve(`@tesseract.js-data/${code}/package.json`)), '4.0.0_best_int', `${code}.traineddata.gz`),
}))

const localOcrLanguages = {
  name: 'local-ocr-languages',
  buildStart() {
    if (this.meta.watchMode && this.environment?.mode === 'dev') return
    for (const { name, path } of languages) {
      this.emitFile({ type: 'asset', fileName: `ocr/${name}`, source: readFileSync(path) })
    }
  },
  configureServer(server) {
    server.middlewares.use('/ocr', (request, response, next) => {
      const language = languages.find(({ name }) => request.url === `/${name}`)
      if (!language) return next()
      response.setHeader('Content-Type', 'application/gzip')
      response.end(readFileSync(language.path))
    })
  },
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), localOcrLanguages],
})
