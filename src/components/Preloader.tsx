import { useLayoutEffect, useRef, useState } from 'react'
import signetUrl from '../assets/signet.svg'
import { de } from '../content/de'
import { gsap, lockScroll, markIntroDone, prefersReducedMotion } from '../lib/motion'
import s from './Preloader.module.css'

const KEY = 'cv-intro-seen'

/** The hero scene for this screen shape, so the preloader can wait for it. */
function landingHero() {
  if (window.matchMedia('(max-aspect-ratio: 4/5)').matches) return `${import.meta.env.BASE_URL}img/home-hero-portrait-768.webp`
  const w = window.innerWidth * Math.min(window.devicePixelRatio || 1, 2) > 1400 ? 2400 : 1200
  return `${import.meta.env.BASE_URL}img/home-hero-${w}.webp`
}

function loadImage(src: string) {
  return new Promise<void>((resolve) => {
    const img = new Image()
    img.onload = img.onerror = () => resolve()
    img.src = src
    img.decode?.().then(() => resolve(), () => resolve())
  })
}

/**
 * First visit per session: Nero screen, the script C fills with amber from the bottom
 * like molten glass, brand name left, 0–100 % right. Then the veil lifts.
 */
export function Preloader() {
  const [show] = useState(() => {
    try {
      return sessionStorage.getItem(KEY) !== '1'
    } catch {
      return true
    }
  })
  const [gone, setGone] = useState(!show)
  const root = useRef<HTMLDivElement>(null)
  const fill = useRef<HTMLSpanElement>(null)
  const pct = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    if (!show) {
      markIntroDone()
      return
    }
    try {
      sessionStorage.setItem(KEY, '1')
    } catch {
      /* private mode */
    }
    lockScroll('preloader', true)
    document.documentElement.classList.add('is-loading')
    const reduced = prefersReducedMotion()
    const state = { p: 0 }
    const render = () => {
      if (pct.current) pct.current.textContent = String(Math.round(state.p)).padStart(2, '0')
      if (fill.current) fill.current.style.clipPath = `inset(${100 - state.p}% 0 0 0)`
    }

    const ready = Promise.all([
      document.fonts?.ready ?? Promise.resolve(),
      loadImage(landingHero()),
    ])
    // Creep towards 80 % while loading, then finish once everything is ready.
    const creep = gsap.to(state, { p: 80, duration: reduced ? 0.3 : 1.6, ease: 'power1.out', onUpdate: render })
    let cancelled = false

    const finish = () => {
      if (cancelled) return
      creep.kill()
      const tl = gsap.timeline({
        onComplete: () => {
          document.documentElement.classList.remove('is-loading')
          setGone(true)
        },
      })
      tl.to(state, { p: 100, duration: reduced ? 0.2 : 0.7, ease: 'cv.soft', onUpdate: render })
      tl.add(() => {
        lockScroll('preloader', false)
        markIntroDone()
      }, reduced ? '>' : '>-0.05')
      if (reduced) tl.to(root.current, { autoAlpha: 0, duration: 0.3 })
      else
        tl.to(root.current, { yPercent: -100, duration: 1.15, ease: 'cv.inOut' }, '>+0.15').to(
          `.${s.inner}`,
          { yPercent: 40, autoAlpha: 0, duration: 0.9, ease: 'cv.inOut' },
          '<',
        )
    }

    // Never block for long: give up waiting after 6 s.
    Promise.race([Promise.all([ready, creep.then()]), new Promise((r) => setTimeout(r, 6000))]).then(finish)
    return () => {
      cancelled = true
      creep.kill()
    }
  }, [show])

  if (gone) return null
  return (
    <div ref={root} className={s.preloader} role="status" aria-label={de.a11y.loading}>
      <div className={s.inner}>
        <span className={`label ${s.brand}`}>{de.preloader.brand}</span>
        <div className={s.mark} aria-hidden="true">
          <i className={s.corner} />
          <i className={s.corner} />
          <i className={s.corner} />
          <i className={s.corner} />
          <span className={s.glyph} style={{ ['--signet' as string]: `url("${signetUrl}")` }} />
          <span ref={fill} className={`${s.glyph} ${s.fill}`} style={{ ['--signet' as string]: `url("${signetUrl}")` }} />
        </div>
        <span className={`label ${s.pct}`}>
          <span ref={pct}>00</span>&thinsp;%
        </span>
      </div>
    </div>
  )
}
