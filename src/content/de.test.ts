import { describe, expect, it } from 'vitest'
import { de } from './de'

const strings = (v: unknown): string[] =>
  typeof v === 'string' ? [v] : typeof v === 'function' ? [String(v(2026))] : v && typeof v === 'object' ? Object.values(v).flatMap(strings) : []

describe('German copy', () => {
  it('stays calm: no exclamation marks', () => {
    for (const s of strings(de)) expect(s).not.toContain('!')
  })
  it('addresses visitors formally (Sie, not du)', () => {
    for (const s of strings(de)) expect(s).not.toMatch(/\b(du|dich|dir|dein\w*)\b/i)
  })
})
