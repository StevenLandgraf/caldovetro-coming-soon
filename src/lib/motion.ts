import { gsap } from 'gsap'
import { CustomEase } from 'gsap/CustomEase'

gsap.registerPlugin(CustomEase)

// Reference easings
CustomEase.create('cv.out', '0.19,1,0.22,1')
CustomEase.create('cv.inOut', '0.76,0,0.2,1')
CustomEase.create('cv.soft', '0.65,0,0.35,1')

export { gsap }

const mq = typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null
// Dev only: add ?reduced-motion to the URL to preview the reduced-motion version.
const forceReduced =
  import.meta.env.DEV && typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('reduced-motion')
if (forceReduced) document.documentElement.classList.add('force-reduced-motion')
export const prefersReducedMotion = () => forceReduced || !!mq?.matches

export const isFinePointer = () =>
  typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches

// Named scroll locks (the preloader holds one while it covers the page)
const locks = new Set<string>()
export function lockScroll(owner: string, locked: boolean) {
  if (locked) locks.add(owner)
  else locks.delete(owner)
  document.documentElement.style.overflow = locks.size ? 'hidden' : ''
}

// ——— Intro gate: the hero waits until the preloader has lifted ———
let resolveIntro: () => void
export const introDone = new Promise<void>((r) => (resolveIntro = r))
export const markIntroDone = () => resolveIntro()
