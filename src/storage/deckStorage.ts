import type { MediaKey } from '../types/media'

// Titles a person said "Not this" to: the deck on Home doesn't offer them again on this device.
const KEY = 'movietime.refused.v1'
const MAX = 300

export function loadRefused(): MediaKey[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(value)
      ? value.filter((key): key is MediaKey => /^(movie|tv)_\d+$/.test(String(key)))
      : []
  } catch {
    return []
  }
}

export function saveRefused(keys: MediaKey[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(keys.slice(-MAX)))
  } catch {
    // Storage is blocked: the answer lasts until the page closes.
  }
}

// The card in front, so that coming back from a title's page finds the deck where it was.
const FRONT_KEY = 'movietime.deckFront.v1'

export function loadFront(): MediaKey | null {
  try {
    return sessionStorage.getItem(FRONT_KEY) as MediaKey | null
  } catch {
    return null
  }
}

export function saveFront(key: MediaKey): void {
  try {
    sessionStorage.setItem(FRONT_KEY, key)
  } catch {
    // The deck starts from its first card then.
  }
}
