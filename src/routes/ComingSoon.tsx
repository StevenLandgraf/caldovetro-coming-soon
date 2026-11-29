import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Logo } from '../components/Logo'
import { de } from '../content/de'
import { gsap, introDone, prefersReducedMotion } from '../lib/motion'
import { useLightHero } from '../lib/useLightHero'
import { useMeta } from '../lib/useMeta'
import s from './ComingSoon.module.css'

const t = de.comingSoon

// Landscape screens: the wide home hero. Portrait screens (phones, upright tablets): the
// same scene composed upright, so it fills the screen with the whole block and flowers.
const PORTRAIT = '(max-aspect-ratio: 4/5)'
const img = (file: string) => `${import.meta.env.BASE_URL}img/${file}` // relative: works at any base path
const landscapeImage = {
  url: img('home-hero-2400.webp'),
  srcSet: `${img('home-hero-1200.webp')} 1200w, ${img('home-hero-2400.webp')} 2400w`,
  width: 2400,
  height: 1022,
  focus: [0.5, 0.55] as [number, number],
}
const portraitImage = {
  url: img('home-hero-portrait-768.webp'),
  srcSet: `${img('home-hero-portrait-768.webp')} 768w`,
  width: 768,
  height: 1376,
  focus: [0.53, 0.55] as [number, number], // keeps the block in view on wider or narrower screens
}

/** The image for the current screen shape; switches when a phone or tablet is turned. */
function useHeroImage() {
  const [portrait, setPortrait] = useState(() => window.matchMedia(PORTRAIT).matches)
  useEffect(() => {
    const mq = window.matchMedia(PORTRAIT)
    const onChange = () => setPortrait(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return portrait ? portraitImage : landscapeImage
}

/**
 * One screen: the home hero with its light shader (the startup light-on, the watery cursor
 * ripples and lens), the wordmark, and "Coming soon" — which arrives as the light comes up
 * (lines draw out, the words wipe in from the centre) and then catches a slow glint.
 * Without WebGL (or with reduced motion) the lit photo shows and everything is in place.
 */
export function ComingSoon() {
  const section = useRef<HTMLElement>(null)
  const media = useRef<HTMLDivElement>(null)
  const heroImage = useHeroImage()
  const gl = useLightHero(media, section, heroImage)
  useMeta(de.meta.title, de.meta.description)

  useLayoutEffect(() => {
    const root = section.current
    if (!root || prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      const logo = root.querySelector(`.${s.logo}`)
      const word = root.querySelector(`.${s.word}`)
      const [left, right] = root.querySelectorAll(`.${s.line}`)
      if (!word) return
      const tracking = getComputedStyle(word).letterSpacing // final value from the CSS (smaller on phones)
      gsap.set(logo, { autoAlpha: 0, y: -10 })
      gsap.set([left, right], { scaleX: 0 })
      // Crisp from the first frame: a wipe from the centre and easing tracking, no blur
      gsap.set(word, { clipPath: 'inset(0 50% 0 50%)', autoAlpha: 0, letterSpacing: '0.7em' })
      introDone.then(() => {
        // The light starts coming up ~2.2 s after the veil lifts; the words follow it
        const tl = gsap.timeline({ delay: 1.1 })
        tl.to(logo, { autoAlpha: 1, y: 0, duration: 1.4, ease: 'cv.out' }, 0)
        tl.to(
          word,
          {
            clipPath: 'inset(0 0% 0 0%)',
            autoAlpha: 1,
            letterSpacing: tracking,
            duration: 2.4,
            ease: 'cv.out',
            // Hand back to the CSS (its tracking)
            clearProps: 'clipPath,letterSpacing',
          },
          1.6,
        )
        tl.to([left, right], { scaleX: 1, duration: 1.8, ease: 'cv.out' }, 2.1)
        tl.add(() => root.classList.add(s.glint), '>-0.4')
      })
    }, root)
    return () => ctx.revert()
  }, [])

  return (
    <section ref={section} className={s.page} data-gl={gl}>
      <h1 className="visually-hidden">
        {t.title} – {t.soon}
      </h1>
      <div ref={media} className={s.media}>
        {/* The plain photo (fallback without WebGL), in the shape chosen above. (Not a
            <picture>: React sets the fallback src before the <source> exists, so the browser
            would download both images.) */}
        <img
          key={heroImage.url}
          className={s.img}
          src={heroImage.url}
          srcSet={heroImage.srcSet}
          sizes="100vw"
          width={heroImage.width}
          height={heroImage.height}
          alt={t.heroAlt}
          fetchPriority="high"
        />
      </div>

      <Logo className={s.logo} />

      <p className={s.soon} aria-hidden="true">
        <span className={s.line} />
        <span className={s.word}>{t.soon}</span>
        <span className={`${s.line} ${s.lineRight}`} />
      </p>
    </section>
  )
}
