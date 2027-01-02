import type { MediaSummary } from '../../types/media'
import { mediaHref } from '../../utils/media'
import { WATCH_NOW } from '../../hooks/useWatchOnArrival'

export interface WatchLink {
  to: string
  state: unknown
}

/** To the title's page, where the player opens by itself. */
export const watchLink = (item: Pick<MediaSummary, 'mediaType' | 'id'>): WatchLink => ({
  to: mediaHref(item.mediaType, item.id),
  state: WATCH_NOW,
})
