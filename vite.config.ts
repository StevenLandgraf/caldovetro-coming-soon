import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'

/** The `/*` block of public/_headers, so `vite preview` serves the production policy. */
function siteHeaders(): Record<string, string> {
  const headers: Record<string, string> = {}
  let inBlock = false
  for (const line of readFileSync(new URL('./public/_headers', import.meta.url), 'utf8').split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue
    if (!line.startsWith(' ')) {
      inBlock = line.trim() === '/*'
      continue
    }
    const i = line.indexOf(':')
    if (inBlock && i > 0) headers[line.slice(0, i).trim()] = line.slice(i + 1).trim()
  }
  // Local preview runs on plain http
  headers['Content-Security-Policy'] = headers['Content-Security-Policy']?.replace('; upgrade-insecure-requests', '')
  return headers
}

/** GitHub Pages can't send response headers, so the production HTML carries the policy as
 *  a meta tag (frame-ancestors only works as a header and is left out). Build only: the dev
 *  server needs inline scripts for hot reload. */
function cspMeta(): Plugin {
  const policy = siteHeaders()
    ['Content-Security-Policy'].split(';')
    .map((d) => d.trim())
    .filter((d) => d && !d.startsWith('frame-ancestors'))
    .join('; ') // (GitHub Pages enforces HTTPS itself)
  return {
    name: 'csp-meta',
    apply: 'build',
    transformIndexHtml: (html) =>
      html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`),
  }
}

// https://vite.dev/config/
export default defineConfig({
  // Relative asset URLs: the same build works at https://<user>.github.io/<repo>/ and at the domain root
  base: './',
  plugins: [react(), cspMeta()],
  preview: { headers: siteHeaders() },
})
