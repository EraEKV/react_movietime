/**
 * The new look is switched by `data-design="2"` on <html>, next to `data-theme`; without the
 * attribute nothing of it applies. index.html sets it before the first paint: `?design=2` turns
 * the new look on for this browser, `?design=1` turns it off. Keep the key in sync with it.
 */
export const DESIGN_KEY = 'movietime.design'

const listeners = new Set<() => void>()

export const isNewDesign = (): boolean => document.documentElement.dataset.design === '2'

export function setNewDesign(on: boolean): void {
  if (on) document.documentElement.dataset.design = '2'
  else delete document.documentElement.dataset.design
  try {
    if (on) localStorage.setItem(DESIGN_KEY, '2')
    else localStorage.removeItem(DESIGN_KEY)
  } catch {
    // Storage is blocked: the choice lasts until the page closes.
  }
  for (const listener of listeners) listener()
}

/** For useSyncExternalStore. */
export function watchDesign(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
