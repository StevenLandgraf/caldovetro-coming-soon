// Splits the traced logo into its subpaths and writes a "CV" signet SVG built from the
// subpaths that belong to the script C and V. Usage: node scripts/split-logo.mjs [--list]
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const svg = await readFile(path.join(root, 'src/assets/logo.svg'), 'utf8')
const d = [...svg.matchAll(/ d="([^"]+)"/g)].map((m) => m[1]).join(' ')
const subs = d.split(/(?=M)/).map((s) => s.trim()).filter(Boolean)

const bbox = (p) => {
  const nums = p.match(/-?\d+(\.\d+)?/g).map(Number)
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (let i = 0; i + 1 < nums.length; i += 2) {
    x0 = Math.min(x0, nums[i]); x1 = Math.max(x1, nums[i])
    y0 = Math.min(y0, nums[i + 1]); y1 = Math.max(y1, nums[i + 1])
  }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 }
}

const items = subs.map((p, i) => ({ i, p, b: bbox(p) }))
if (process.argv.includes('--list')) {
  for (const { i, b } of items) if (b.w * b.h > 2000) console.log(i, Math.round(b.x0), Math.round(b.y0), Math.round(b.w), Math.round(b.h))
  process.exit(0)
}

const pick = (process.argv[2] ?? '').split(',').filter(Boolean).map(Number)
const chosen = items.filter((it) => pick.includes(it.i))
const B = chosen.reduce(
  (a, { b }) => ({ x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) }),
  { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity },
)
const pad = 10
const vb = `${Math.floor(B.x0 - pad)} ${Math.floor(B.y0 - pad)} ${Math.ceil(B.x1 - B.x0 + 2 * pad)} ${Math.ceil(B.y1 - B.y0 + 2 * pad)}`
const out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"><path fill="currentColor" fill-rule="evenodd" d="${chosen.map((c) => c.p).join(' ')}"/></svg>\n`
await writeFile(path.resolve(root, process.argv[3] ?? 'src/assets/signet.svg'), out)
console.log('wrote', vb)
