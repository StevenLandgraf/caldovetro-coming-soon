import { Mesh, Program, Renderer, Texture, Triangle } from 'ogl'
import { useEffect, useState, type RefObject } from 'react'
import { fragment, vertex } from './lightShader'
import { gsap, introDone, isFinePointer, prefersReducedMotion } from './motion'

export type GlState = 'pending' | 'ready' | 'off'

/**
 * Mounts the WebGL light shader into `host` (it fills it). Returns the state so the
 * plain <img> can be hidden while WebGL is pending and shown as the fallback.
 */
export function useLightHero(
  host: RefObject<HTMLElement | null>,
  section: RefObject<HTMLElement | null>,
  /** focus: like CSS object-position (0..1); defaults to the home hero's framing */
  image: { url: string; srcSet: string; width: number; height: number; focus?: [number, number] },
) {
  const [state, setState] = useState<GlState>(() => (prefersReducedMotion() ? 'off' : 'pending'))

  useEffect(() => {
    const el = host.current
    const sec = section.current
    if (!el || !sec || prefersReducedMotion()) {
      setState('off')
      return
    }

    let renderer: Renderer
    try {
      renderer = new Renderer({ dpr: Math.min(window.devicePixelRatio || 1, 1.75), alpha: false, antialias: false })
    } catch {
      setState('off')
      return
    }
    const gl = renderer.gl
    if (!gl) {
      setState('off')
      return
    }
    gl.clearColor(0.102, 0.102, 0.102, 1)
    const canvas = gl.canvas as HTMLCanvasElement
    canvas.setAttribute('aria-hidden', 'true')
    Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', opacity: '0' })
    el.appendChild(canvas)

    const portrait = () => window.matchMedia('(max-aspect-ratio: 4/5)').matches
    const texture = new Texture(gl, { generateMipmaps: false })
    const program = new Program(gl, {
      vertex,
      fragment,
      uniforms: {
        tImage: { value: texture },
        uRes: { value: [1, 1] },
        uImg: { value: [image.width, image.height] },
        uFocus: { value: image.focus ?? (portrait() ? [0.53, 0.5] : [0.5, 0.55]) },
        uProgress: { value: 0 },
        uTime: { value: 0 },
        uMouse: { value: [0, 0] },
        uScroll: { value: 0 },
        uPointer: { value: [0.5, 0.5] },
        uPointerOn: { value: 0 },
        // Plain Array on purpose: OGL only resolves `uDrops[0]` for Array.isArray values
        uDrops: { value: new Array<number>(32).fill(0) },
      },
    })
    const mesh = new Mesh(gl, { geometry: new Triangle(gl), program })
    const u = program.uniforms

    const resize = () => {
      const w = el.clientWidth
      const h = el.clientHeight
      renderer.setSize(w, h)
      u.uRes.value = [w, h]
      u.uFocus.value = image.focus ?? (portrait() ? [0.53, 0.5] : [0.5, 0.55])
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(el)

    // Pick the texture size the screen needs
    const big = el.clientWidth * (window.devicePixelRatio || 1) > 1300 || el.clientHeight * 2.35 > 1300
    const src = big ? image.url : image.url.replace('-2400.', '-1200.')
    let disposed = false
    let visible = true
    let raf = 0
    const start = performance.now()

    const mouse = { x: 0, y: 0 }
    const target = { x: 0, y: 0 }
    const now = () => (performance.now() - start) / 1000

    // Cursor lens + ripple trail (ring buffer of 8 drops: x, y, start time, strength)
    const fine = isFinePointer()
    const lens = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, on: 0, ton: 0 }
    const drops = u.uDrops.value as number[]
    let dropIndex = 0
    let last = { x: -1, y: -1 }
    const addDrop = (x: number, y: number, strength: number) => {
      drops.splice(dropIndex * 4, 4, x, y, now(), strength)
      dropIndex = (dropIndex + 1) % 8
      last = { x, y }
    }
    const local = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      const x = (e.clientX - r.left) / r.width
      const y = (e.clientY - r.top) / r.height
      return { x, y, inside: x >= 0 && x <= 1 && y >= 0 && y <= 1, aspect: r.width / r.height }
    }

    const onMove = (e: PointerEvent) => {
      target.x = (e.clientX / window.innerWidth) * 2 - 1
      target.y = (e.clientY / window.innerHeight) * 2 - 1
      if (e.pointerType === 'touch') return
      const p = local(e)
      lens.ton = p.inside ? 1 : 0
      if (!p.inside) return
      lens.tx = p.x
      lens.ty = p.y
      // Drop a new ring every few centimetres of travel
      const dist = Math.hypot((p.x - last.x) * p.aspect, p.y - last.y)
      if (dist > 0.07) addDrop(p.x, p.y, 0.55)
      kick()
    }
    const onDown = (e: PointerEvent) => {
      const p = local(e)
      if (p.inside) {
        addDrop(p.x, p.y, 1.25)
        kick()
      }
    }
    const onLeave = () => (lens.ton = 0)
    if (fine) window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerdown', onDown, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)

    // Calm = no pointer motion settling, no live ripple, the light-on tween finished. Then
    // only the slow ambient shimmer moves, and every second frame is enough (≈ 30 fps).
    let skip = false
    const calm = (t: number) => {
      if (Math.abs(target.x - mouse.x) > 1e-3 || Math.abs(target.y - mouse.y) > 1e-3) return false
      if (Math.abs(lens.tx - lens.x) > 1e-3 || Math.abs(lens.ty - lens.y) > 1e-3 || Math.abs(lens.ton - lens.on) > 1e-3) return false
      for (let k = 0; k < 8; k++) if (drops[k * 4 + 3] > 0 && t - drops[k * 4 + 2] < 3.3) return false
      return u.uProgress.value === 0 || u.uProgress.value === 1 ? !gsap.isTweening(u.uProgress) : false
    }
    const frame = () => {
      raf = 0
      if (disposed || !visible || document.hidden) return
      if (calm(now())) {
        skip = !skip
        if (skip) {
          raf = requestAnimationFrame(frame)
          return
        }
      }
      mouse.x += (target.x - mouse.x) * 0.05
      mouse.y += (target.y - mouse.y) * 0.05
      u.uMouse.value = [mouse.x, mouse.y]
      lens.x += (lens.tx - lens.x) * 0.14
      lens.y += (lens.ty - lens.y) * 0.14
      lens.on += (lens.ton - lens.on) * 0.06
      u.uPointer.value = [lens.x, lens.y]
      u.uPointerOn.value = lens.on
      u.uTime.value = now()
      renderer.render({ scene: mesh })
      raf = requestAnimationFrame(frame)
    }
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(frame)
    }

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      kick()
    })
    io.observe(sec)
    document.addEventListener('visibilitychange', kick)

    // (The full site scrubs uScroll as the hero scrolls away; this page doesn't scroll.)

    const img = new Image()
    img.decoding = 'async'
    img.src = src
    let isReady = false
    const fallback = window.setTimeout(() => !disposed && !isReady && setState('off'), 5000)
    img
      .decode()
      .then(() => {
        if (disposed) return
        texture.image = img
        isReady = true
        window.clearTimeout(fallback)
        renderer.render({ scene: mesh })
        canvas.style.opacity = '1'
        setState('ready')
        kick()
        // Light turns on once the preloader veil has lifted
        introDone.then(() => {
          if (disposed) return
          // A longer dark moment first, so there is time to play with the cursor light
          gsap.to(u.uProgress, { value: 1, duration: 4.6, ease: 'cv.soft', delay: 2.2 })
        })
      })
      .catch(() => !disposed && setState('off'))

    return () => {
      disposed = true
      window.clearTimeout(fallback)
      cancelAnimationFrame(raf)
      io.disconnect()
      ro.disconnect()
      gsap.killTweensOf(u.uProgress)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onDown)
      document.documentElement.removeEventListener('pointerleave', onLeave)
      document.removeEventListener('visibilitychange', kick)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
      canvas.remove()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [image.url])

  return state
}
