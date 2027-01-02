// Features a person has agreed to try, saved on this device only: no account data, no rules.
export const EXPERIMENTS_KEY = 'movietime.experiments.v1'

/** Nothing is being tried now: the search by mood and watching together are for everybody. */
const EXPERIMENTS: readonly string[] = []
export type Experiment = string

const listeners = new Set<() => void>()
/** The choice of this page when storage is blocked (private mode). */
let current: string | null = null

function read(): string {
  try {
    return localStorage.getItem(EXPERIMENTS_KEY) ?? current ?? ''
  } catch {
    return current ?? ''
  }
}

export const isExperimentOn = (name: Experiment): boolean => read().split(',').includes(name)

export function setExperiment(name: Experiment, on: boolean): void {
  current = EXPERIMENTS.filter((other) => (other === name ? on : isExperimentOn(other))).join(',')
  try {
    localStorage.setItem(EXPERIMENTS_KEY, current)
  } catch {
    // Applies until the page closes.
  }
  for (const listener of listeners) listener()
}

/** For useSyncExternalStore: changes here and in other tabs. */
export function watchExperiments(listener: () => void): () => void {
  listeners.add(listener)
  window.addEventListener('storage', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', listener)
  }
}
