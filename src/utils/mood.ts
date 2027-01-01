import type { MoodItem } from '../../api/_lib/mood'
import type { LibraryEntry, LibraryMedia } from '../types/library'
import { summaryToListMedia } from './lists'
import { mediaKey } from './media'

export const moodKey = (item: MoodItem) => mediaKey(item.mediaType, item.id)

/** A suggestion as the library saves it. */
export const moodMedia = (item: MoodItem): LibraryMedia => ({
  ...summaryToListMedia(item),
  runtime: item.minutes,
  totalEpisodes: null,
})

/** What was watched already is never suggested, whatever the wish. */
export function withoutWatched(items: MoodItem[], entries: LibraryEntry[]): MoodItem[] {
  const watched = new Set(entries.filter((e) => e.status === 'completed').map((e) => e.key))
  return items.filter((item) => !watched.has(moodKey(item)))
}

/** As many titles as the server takes (api/_lib/mood.ts). */
const MAX_EXCLUDED = 40

/** Titles not to offer again: the ones on screen first, then the latest watched. */
export function titlesToSkip(items: MoodItem[], entries: LibraryEntry[]): string[] {
  const watched = entries
    .filter((e) => e.status === 'completed')
    .toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const titles = [...items.map((item) => item.title), ...watched.map((entry) => entry.title)]
  return [...new Set(titles)].slice(0, MAX_EXCLUDED)
}
