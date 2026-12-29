import type { MediaKey } from './media'

/** What the linked TV shows now. */
export interface TvNow {
  mediaKey: MediaKey
  title: string
  kpId: number
  /** When it was sent (ms): the same title sent again is a new value. */
  sentAt: number
}

export interface LinkedTv {
  code: string
  now: TvNow | null
}
