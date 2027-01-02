/**
 * What a person has turned off in the look of the new design: see-through panels, the colour of
 * a poster on the page, grain. Kept for this device and set on <html> as `data-plain`, a list of
 * words; index.html sets it before the first paint, so keep the key in sync with it.
 */
export const LOOK_KEY = 'movietime.look.v1'

export const LOOKS = ['glass', 'tint', 'grain'] as const
export type Look = (typeof LOOKS)[number]

const listeners = new Set<() => void>()

const off = (): string[] => (document.documentElement.dataset.plain ?? '').split(' ')

export const isLookOn = (look: Look): boolean => !off().includes(look)

export function setLook(look: Look, on: boolean): void {
  const plain = LOOKS.filter((one) => (one === look ? !on : !isLookOn(one))).join(' ')
  if (plain) document.documentElement.dataset.plain = plain
  else delete document.documentElement.dataset.plain
  try {
    if (plain) localStorage.setItem(LOOK_KEY, plain)
    else localStorage.removeItem(LOOK_KEY)
  } catch {
    // Storage is blocked: the choice lasts until the page closes.
  }
  for (const listener of listeners) listener()
}

/** For useSyncExternalStore. */
export function watchLook(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
