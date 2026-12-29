import { newTvCode, parseTvCode } from '../utils/tv'

const KEY = 'movietime.tv.v1'

export interface TvIdentity {
  code: string
  /** Somebody has linked it, so a missing document means it was unlinked. */
  linked: boolean
}

export function saveTvIdentity(identity: TvIdentity): TvIdentity {
  try {
    localStorage.setItem(KEY, JSON.stringify(identity))
  } catch {
    // Storage disabled: the TV gets a new code after a reload.
  }
  return identity
}

/** This TV's code; made up on the first visit and kept, so linking is done once. */
export function loadTvIdentity(): TvIdentity {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<TvIdentity> | null
    const code = parseTvCode(String(saved?.code ?? ''))
    if (code) return { code, linked: saved?.linked === true }
  } catch {
    // Damaged value: start over.
  }
  return saveTvIdentity({ code: newTvCode(), linked: false })
}
