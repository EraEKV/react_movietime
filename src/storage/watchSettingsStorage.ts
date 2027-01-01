// How a person likes to watch, on this device only: no account data, no rules.
export const WATCH_SETTINGS_KEY = 'movietime.watch.v1'

export interface WatchSettings {
  /** Blur the pictures and hide the titles of episodes that are not watched yet. */
  hideSpoilers: boolean
  /** Show the stars when an episode ends (films always have them). */
  rateEpisodes: boolean
  /** The tip about Player 3 was closed. */
  tipClosed: boolean
}

const DEFAULTS: WatchSettings = { hideSpoilers: true, rateEpisodes: true, tipClosed: false }

const listeners = new Set<() => void>()
let current: WatchSettings | null = null

function read(): WatchSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(WATCH_SETTINGS_KEY) ?? 'null') as unknown
    if (typeof saved !== 'object' || saved === null) return DEFAULTS
    const value = saved as Partial<Record<keyof WatchSettings, unknown>>
    return {
      hideSpoilers: value.hideSpoilers !== false,
      rateEpisodes: value.rateEpisodes !== false,
      tipClosed: value.tipClosed === true,
    }
  } catch {
    return DEFAULTS
  }
}

/** The same object until something changes, as useSyncExternalStore needs. */
export const getWatchSettings = (): WatchSettings => (current ??= read())

export function saveWatchSettings(changes: Partial<WatchSettings>): void {
  current = { ...getWatchSettings(), ...changes }
  try {
    localStorage.setItem(WATCH_SETTINGS_KEY, JSON.stringify(current))
  } catch {
    // Applies until the page closes.
  }
  for (const listener of listeners) listener()
}

/** For useSyncExternalStore: changes here and in other tabs. */
export function watchWatchSettings(listener: () => void): () => void {
  const fromOtherTab = (event: StorageEvent) => {
    if (event.key !== WATCH_SETTINGS_KEY && event.key !== null) return
    current = null
    listener()
  }
  listeners.add(listener)
  window.addEventListener('storage', fromOtherTab)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', fromOtherTab)
  }
}
