// Which episode comes next, and what "watched up to here" means for the library.
import type { Episode, Season } from '../hooks/useEpisodeRatings'
import type { LibraryEntry, LibraryStatus, SeriesPlace, SeriesProgress } from '../types/library'
import type { EpisodeRef } from '../types/player'
import { watchedUpTo, type SeasonSize } from './library'

const today = () => new Date().toISOString().slice(0, 10)

/** An episode without a date is taken for one that is not out yet. */
export const hasAired = (episode: Pick<Episode, 'airDate'>, day = today()): boolean =>
  episode.airDate !== null && episode.airDate <= day

const isSame = (episode: Episode, ref: EpisodeRef) =>
  episode.season === ref.season && episode.number === ref.episode

/** Regular seasons in a row: specials are not part of the progress. */
const inOrder = (seasons: Season[]): Episode[] =>
  seasons.filter((season) => season.number > 0).flatMap((season) => season.episodes)

/**
 * How many episodes are watched. The exact episode says it best; when TMDB has renumbered the
 * series since, the saved count does.
 */
function watchedCount(episodes: Episode[], progress: SeriesProgress | null): number {
  if (!progress) return 0
  const index = episodes.findIndex((episode) => isSame(episode, progress))
  return index === -1 ? progress.watchedEpisodes : index + 1
}

/** The first episode that is out and not watched yet; null when everything is watched. */
export function nextUnwatched(
  seasons: Season[],
  progress: SeriesProgress | null,
  day = today(),
): Episode | null {
  const episodes = inOrder(seasons)
  const next = episodes[watchedCount(episodes, progress)]
  return next && hasAired(next, day) ? next : null
}

/**
 * The episode that was begun, unless it is known to be watched since (a plan, another device).
 * In a completed series everything is watched, so there it means a second viewing.
 */
export function startedPlace(
  seasons: Season[],
  entry: Pick<LibraryEntry, 'status' | 'progress' | 'place'> | undefined,
): SeriesPlace | null {
  const place = entry?.place ?? null
  if (!place || entry?.status === 'completed') return place
  return isWatched(seasons, entry?.progress ?? null, place) ? null : place
}

/**
 * Where to start: the episode that was begun, else the next unwatched one, the newest one when everything that is out has
 * been watched, and the very first for a series that is completed (a second viewing).
 */
export function startEpisode(
  seasons: Season[],
  entry: Pick<LibraryEntry, 'status' | 'progress' | 'place'> | undefined,
  day = today(),
): Episode | null {
  const out = inOrder(seasons).filter((episode) => hasAired(episode, day))
  const place = startedPlace(seasons, entry)
  const started = place && out.find((episode) => isSame(episode, place))
  if (started) return started
  if (entry?.status === 'completed') return out[0] ?? null
  return nextUnwatched(seasons, entry?.progress ?? null, day) ?? out[out.length - 1] ?? null
}

/** The one right after `ref`, when it is out. */
export function episodeAfter(seasons: Season[], ref: EpisodeRef, day = today()): Episode | null {
  const episodes = inOrder(seasons)
  const index = episodes.findIndex((episode) => isSame(episode, ref))
  const next = index === -1 ? undefined : episodes[index + 1]
  return next && hasAired(next, day) ? next : null
}

/** The number TMDB gives to the first episode of a season: usually 1 (see toPlayerEpisode). */
export const firstNumber = (seasons: Season[], season: number): number =>
  seasons.find((item) => item.number === season)?.episodes[0]?.number ?? 1

export const isWatched = (
  seasons: Season[],
  progress: SeriesProgress | null,
  ref: EpisodeRef,
): boolean => {
  const episodes = inOrder(seasons)
  const index = episodes.findIndex((episode) => isSame(episode, ref))
  return index !== -1 && index < watchedCount(episodes, progress)
}

/**
 * Progress after watching `ref`. The place inside the season is counted from the season's first
 * episode, because some series are numbered through (season 2 starts with episode 62).
 */
export const progressAt = (
  sizes: SeasonSize[],
  ref: EpisodeRef,
  firstEpisode = 1,
): SeriesProgress => ({
  season: ref.season,
  episode: ref.episode,
  watchedEpisodes: watchedUpTo(sizes, ref.season, ref.episode - firstEpisode + 1),
})

/**
 * What changes on the library entry when an episode was watched; null when nothing does.
 * Progress only goes forward: watching an old episode again takes nothing back, and specials
 * don't count.
 */
export function watchedChanges(
  entry: Pick<LibraryEntry, 'status' | 'progress'> | undefined,
  progress: SeriesProgress,
  /** The series is over and this was its last episode. */
  last: boolean,
): { status: LibraryStatus; progress: SeriesProgress } | null {
  if (progress.season < 1) return null
  const ahead = progress.watchedEpisodes > (entry?.progress?.watchedEpisodes ?? 0)
  // A completed series stays completed: this is a second viewing.
  if (!ahead || entry?.status === 'completed') return null
  return { status: last ? 'completed' : 'watching', progress }
}
