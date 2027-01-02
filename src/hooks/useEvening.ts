import { useState } from 'react'
import type { MoodItem } from '../../api/_lib/mood'
import { endpoints } from '../shared/api/tmdb'
import { useFetch, type FetchState } from '../shared/hooks/useFetch'
import type { MediaKey } from '../types/media'
import type { MovieListItem, Paginated, SeriesListItem } from '../types/tmdb'
import {
  fitsLength,
  LENGTH_RANGE,
  toDeckTitle,
  type DeckTitle,
  type Kind,
  type Length,
} from '../utils/deck'
import { interleave } from '../utils/interleave'
import { fromMovie, fromSeries } from '../utils/media'
import { useLibrary } from './useLibrary'
import type { useMoodSearch } from './useMoodSearch'

interface EveningOptions {
  kind: Kind
  length: Length
  trendingMovies: FetchState<Paginated<MovieListItem>>
  trendingSeries: FetchState<Paginated<SeriesListItem>>
  mood: ReturnType<typeof useMoodSearch>
  refused: MediaKey[]
}

/** Well-known and liked enough to be offered to anybody. */
const DECENT = { minRating: '6.5', minVotes: 300, sortBy: 'popularity.desc' }

/**
 * The titles of the deck: the answer to a wish, or what is popular this week. The lists of the
 * week don't tell how long a title is, so a length asks the catalogue instead. What is in the
 * library already or was refused is left out.
 */
export function useEvening(options: EveningOptions) {
  const { kind, length, trendingMovies, trendingSeries, mood, refused } = options
  const library = useLibrary()
  const { min, max } = LENGTH_RANGE[length]
  const byLength = length !== 'any'
  const discover = {
    ...DECENT,
    minRuntime: min === undefined ? undefined : String(min),
    maxRuntime: max === undefined ? undefined : String(max),
  }
  const movies = useFetch<Paginated<MovieListItem>>(
    byLength && kind !== 'tv' ? endpoints.discoverMovies(discover) : null,
  )
  const series = useFetch<Paginated<SeriesListItem>>(
    byLength && kind !== 'movie' ? endpoints.discoverSeries(discover) : null,
  )

  // While the next answer is on its way the deck keeps the previous one.
  const answer =
    mood.request.status === 'success' && mood.request.data.items.length > 0
      ? mood.request.data.items
      : null
  const [kept, setKept] = useState<MoodItem[] | null>(answer)
  const wished = mood.query === '' ? null : (answer ?? kept)
  if (wished !== kept) setKept(wished)

  const sources = [
    kind !== 'tv' && (byLength ? movies : trendingMovies),
    kind !== 'movie' && (byLength ? series : trendingSeries),
  ].filter((source) => source !== false)

  let found: DeckTitle[]
  if (wished) {
    found = wished
      .filter((item) => kind === 'all' || item.mediaType === kind)
      .filter((item) => fitsLength(item.minutes, length))
      .map((item) => toDeckTitle(item, item.why))
  } else {
    const films = kind === 'tv' ? null : byLength ? movies.data : trendingMovies.data
    const shows = kind === 'movie' ? null : byLength ? series.data : trendingSeries.data
    found = interleave(
      (films?.results ?? []).map(fromMovie),
      (shows?.results ?? []).map(fromSeries),
    ).map((item) => toDeckTitle(item))
  }

  const known = new Set<string>([...library.entries.map((entry) => entry.key), ...refused])
  const titles = found.filter((item) => !known.has(item.key))

  const waiting = sources.some((source) => source.status === 'loading' || source.status === 'idle')
  const failed = sources.every((source) => source.status === 'error')
  const status: 'loading' | 'error' | 'ready' =
    library.status === 'loading' || (!wished && waiting)
      ? 'loading'
      : !wished && failed
        ? 'error'
        : 'ready'
  return { status, titles, reload: () => sources.forEach((source) => source.reload()) }
}
