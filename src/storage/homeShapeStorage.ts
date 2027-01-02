/**
 * What Home looked like last time: who was there and how much room the personal sections took.
 * The session and the data arrive a moment after the page, so Home reserves exactly this room
 * and nothing below jumps. Only counts and sizes are kept, no titles.
 */
export interface HomeShape {
  /** null: this browser hasn't told us yet (the very first visit). */
  signedIn: boolean | null
  /** Size of the "Up next" block; the height is only right for the same window width. */
  upNext: { cards: number; height: number; width: number } | null
  /** Titles in "Continue watching"; null when unknown. */
  watching: number | null
  /** Tickets on the new Home; null when unknown. */
  tickets: number | null
}

export const HOME_SHAPE_KEY = 'movietime.home.v1'

const UNKNOWN: HomeShape = { signedIn: null, upNext: null, watching: null, tickets: null }

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0

function toUpNext(value: unknown): HomeShape['upNext'] {
  if (typeof value !== 'object' || value === null) return null
  const { cards, height, width } = value as Record<string, unknown>
  return isCount(cards) && isCount(height) && isCount(width) ? { cards, height, width } : null
}

export function loadHomeShape(): HomeShape {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(HOME_SHAPE_KEY) ?? 'null')
    if (typeof parsed !== 'object' || parsed === null) return UNKNOWN
    const { signedIn, upNext, watching, tickets } = parsed as Record<string, unknown>
    return {
      signedIn: typeof signedIn === 'boolean' ? signedIn : null,
      upNext: toUpNext(upNext),
      watching: isCount(watching) ? watching : null,
      tickets: isCount(tickets) ? tickets : null,
    }
  } catch {
    return UNKNOWN
  }
}

function save(shape: HomeShape): void {
  try {
    localStorage.setItem(HOME_SHAPE_KEY, JSON.stringify(shape))
  } catch {
    // Storage disabled: Home falls back to a general placeholder.
  }
}

export function updateHomeShape(changes: Partial<HomeShape>): void {
  save({ ...loadHomeShape(), ...changes })
}

/** After signing out nothing about the account's Home stays on the device. */
export function rememberGuest(): void {
  save({ ...UNKNOWN, signedIn: false })
}
