import logoUrl from '../assets/logo.svg'
import styles from './Logo.module.css'

/** The traced wordmark, drawn as a CSS mask so it takes the current text colour. */
export function Logo({ className = '' }: { className?: string }) {
  return (
    <span
      className={`${styles.logo} ${className}`}
      style={{ ['--logo-url' as string]: `url("${logoUrl}")` }}
      aria-hidden="true"
    />
  )
}
