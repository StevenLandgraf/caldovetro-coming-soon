import logoUrl from '../assets/logo-wordmark.png'
import styles from './Logo.module.css'

/** The wordmark (design-src/logos-2026-11-30/logo_3.jpeg), drawn as a CSS mask so it takes the current text colour. */
export function Logo({ className = '' }: { className?: string }) {
  return (
    <span
      className={`${styles.logo} ${className}`}
      style={{ ['--logo-url' as string]: `url("${logoUrl}")` }}
      aria-hidden="true"
    />
  )
}
