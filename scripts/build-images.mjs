// Converts the source photos from the reference folder into web-ready WebP files.
// Source files are only READ. Output goes to public/img.
// Usage: node scripts/build-images.mjs
import sharp from 'sharp'
import { mkdir, writeFile, access } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const SRC = path.resolve(root, '..', 'Context (Reference Images, Brand Book)')
const OUT = path.join(root, 'public', 'img')

/** [output name, source path relative to SRC] */
const scenes = [
  ['home-hero', 'Edit-this-image-keep-the-clear-glass-bl.png'],
  ['home-wall', 'Edit-this-image-keep-the-glass-block-wa.png'],
  ['luna-hero', 'Still-life-in-the-style-of-image-1-a-si.png'],
  ['colonna-hero', 'Edit-this-image-keep-the-fluted-glass-b.png'],
  ['rugiada-hero', 'Recreate-the-scene-of-image-1-same-com-3.png'],
  // Home "Lichtspiel" sequence
  ['seq-luna-pyramid', 'Edit-this-image-keep-the-glass-blocks-2.png'],
  ['seq-colonna-wall', 'Edit-this-image-keep-the-glass-block-wa Kopie.png'],
  ['seq-luna-pair', 'Still-life-in-the-style-of-image-1-two.png'],
  ['seq-luna-stepped', 'Edit-this-image-keep-the-stepped-glass.png'],
  ['seq-colonna-flowers', 'Edit-this-image-keep-the-glass-block-wa-2.png'],
]

const products = [
  ['luna-1', 'block 1 - transparent/Professional-e-commerce-product-photo-of.png'],
  ['luna-2', 'block 1 - transparent/Professional-e-commerce-product-photo-of-2.png'],
  ['luna-3', 'block 1 - transparent/Professional-e-commerce-product-photo-of-3.png'],
  ['luna-4', 'block 1 - transparent/Professional-e-commerce-product-photo-of-4.png'],
  ['luna-5', 'block 1 - transparent/Professional-e-commerce-product-photo-of-5.png'],
  ['luna-6', 'block 1 - transparent/Professional-e-commerce-product-photo-of-6.png'],
  ['colonna-1', 'block 2/Professional-e-commerce-product-photo-of-12.png'],
  ['colonna-2', 'block 2/Professional-e-commerce-product-photo-of-13.png'],
  ['colonna-3', 'block 2/Professional-e-commerce-product-photo-of-14.png'],
  ['rugiada-1', 'block3/Professional-product-photo-of-a-single-s.png'],
]

const force = process.argv.includes('--force')
const exists = (p) => access(p).then(() => true, () => false)

async function emit(name, src, widths, quality) {
  for (const [suffix, w] of widths) {
    const out = path.join(OUT, `${name}-${suffix}.webp`)
    if (!force && (await exists(out))) continue
    await sharp(path.join(SRC, src))
      .resize({ width: w, withoutEnlargement: true })
      .webp({ quality, effort: 5 })
      .toFile(out)
    console.log('✓', path.relative(root, out))
  }
}

// The logo is traced once (src/assets/logo.svg is committed). Re-tracing is opt-in, because
// potrace pulls in an old image stack with known advisories:
//   npm i --no-save potrace && node scripts/build-images.mjs --logo --force
async function logo() {
  const out = path.join(root, 'src', 'assets', 'logo.svg')
  if (!process.argv.includes('--logo')) return
  if (!force && (await exists(out))) return
  let potrace
  try {
    potrace = (await import('potrace')).default
  } catch {
    console.warn('potrace is not installed: npm i --no-save potrace')
    return
  }
  // Upscale and trace the light wordmark (it is light on dark, so trace with blackOnWhite=false).
  const png = await sharp(path.join(SRC, 'logo.jpeg')).resize({ width: 3600 }).greyscale().png().toBuffer()
  const svg = await new Promise((resolve, reject) =>
    potrace.trace(png, { threshold: 110, blackOnWhite: false, turdSize: 20, optTolerance: 0.3, color: 'currentColor', background: 'transparent' }, (err, s) => (err ? reject(err) : resolve(s))),
  )
  await mkdir(path.dirname(out), { recursive: true })
  await writeFile(out, svg)
  console.log('✓', path.relative(root, out))
}

await mkdir(OUT, { recursive: true })
for (const [name, src] of scenes) await emit(name, src, [['2400', 2400], ['1200', 1200]], 80)
// Rugiada's fine hammered texture is expensive to encode; a lower quality is invisible there.
const quality = { 'rugiada-1': 68 }
for (const [name, src] of products) await emit(name, src, [['2048', 2048], ['1200', 1200]], quality[name] ?? 82)
// Collection cards: the source photos frame the blocks very differently (Luna small,
// Rugiada edge to edge). Trim each to the block, then place it at the same share of
// a square white canvas so all three read at the same size on the Calce plate.
const cards = [
  ['card-luna', 'block 1 - transparent/Professional-e-commerce-product-photo-of.png', 0.66],
  ['card-colonna', 'block 2/Professional-e-commerce-product-photo-of-12.png', 0.6],
  ['card-rugiada', 'block3/Professional-product-photo-of-a-single-s.png', 0.63],
]
for (const [name, src, share] of cards) {
  for (const size of [1600, 1000]) {
    const out = path.join(OUT, `${name}-${size}.webp`)
    if (!force && (await exists(out))) continue
    const box = Math.round(size * share)
    const block = await sharp(path.join(SRC, src))
      .linear(1.012, 0) // lift the 252-254 studio white to pure white (no seam on the canvas)
      .trim({ background: '#ffffff', threshold: 25 })
      .resize({ width: box, height: box, fit: 'inside' })
      .toBuffer({ resolveWithObject: true })
    const { width: w, height: h } = block.info
    const left = Math.round((size - w) / 2)
    const top = Math.round((size - h) / 2)
    await sharp(block.data)
      .extend({ left, right: size - w - left, top, bottom: size - h - top, background: '#ffffff' })
      .flatten({ background: '#ffffff' })
      .webp({ quality: name === 'card-rugiada' ? 70 : 82, effort: 5 })
      .toFile(out)
    console.log('✓', path.relative(root, out))
  }
}

await logo()
console.log('done')
