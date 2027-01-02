import type { Tint } from '../shared/lib/posterTint'

// Colours of posters by their path (a title has another poster in another language), kept so
// that one seen before colours the page at once.
const KEY = 'movietime.tints.v1'
const MAX = 300

type Saved = Record<string, [hue: number, saturation: number] | null>

function read(): Saved {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return typeof value === 'object' && value !== null ? (value as Saved) : {}
  } catch {
    return {}
  }
}

/** undefined: not known yet. null: the poster has no colour of its own. */
export function savedTint(poster: string): Tint | null | undefined {
  const value = read()[poster]
  if (value === undefined || value === null) return value
  const [hue, saturation] = value
  return Number.isFinite(hue) && Number.isFinite(saturation) ? { hue, saturation } : undefined
}

export function saveTint(poster: string, tint: Tint | null): void {
  const entries = Object.entries({ ...read(), [poster]: tint && [tint.hue, tint.saturation] })
  try {
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(entries.slice(-MAX))))
  } catch {
    // Storage is full or blocked: the colour is worked out again next time.
  }
}
