import { toSeason, type Episode } from '../hooks/useEpisodeRatings'
import { endpoints, tmdbGet } from '../shared/api/tmdb'
import type { MediaKey } from '../types/media'
import type { EpisodeRef, Player } from '../types/player'
import type { LibraryEntry } from '../types/library'
import type { MovieBase, RawSeason, SeriesBase } from '../types/tmdb'
import { startedPlace, startEpisode } from '../utils/episodes'
import { parseMediaKey } from '../utils/media'
import { watchTarget, type WatchTarget } from '../utils/watchEnd'
import { loadCreditsStart } from './creditsService'
import { loadPlayers } from './playersService'

/** Everything needed to open a title directly in one of the players. */
export interface Playback {
  /** Empty when the list didn't load: show the page with all the players. */
  players: Player[]
  /** The season being watched; empty for a film, or when TMDB didn't answer. */
  episodes: Episode[]
}

/** The video matters more than the details about it: without them it still opens. */
async function orElse<T>(request: Promise<T>, fallback: T, signal?: AbortSignal): Promise<T> {
  try {
    return await request
  } catch (error) {
    if (signal?.aborted) throw error
    return fallback
  }
}

export async function loadSeason(
  tmdbId: number,
  season: number,
  signal?: AbortSignal,
): Promise<Episode[]> {
  const raw = await tmdbGet<RawSeason>(endpoints.season(tmdbId, season), { signal })
  return toSeason(raw, new Date().toISOString().slice(0, 10)).episodes
}

export async function loadPlayback(
  { kpId, mediaKey, episode }: { kpId: number; mediaKey: MediaKey; episode: EpisodeRef | null },
  signal?: AbortSignal,
): Promise<Playback> {
  const tmdbId = parseMediaKey(mediaKey)?.id
  const [players, episodes] = await Promise.all([
    loadPlayers(kpId, signal),
    tmdbId && episode ? orElse(loadSeason(tmdbId, episode.season, signal), [], signal) : [],
  ])
  return { players, episodes }
}

/**
 * The episode to start with, without loading the whole series: the season of the last watched
 * one and the season after it are enough. Null when it can't be told.
 */
export async function loadNextEpisode(
  tmdbId: number,
  entry: LibraryEntry | undefined,
): Promise<{ episode: EpisodeRef; minute: number } | null> {
  try {
    const series = await tmdbGet<SeriesBase>(endpoints.seriesSummary(tmdbId))
    const numbers = series.seasons
      .filter((season) => season.season_number > 0 && season.episode_count > 0)
      .map((season) => season.season_number)
    const progress = entry?.status === 'completed' ? null : (entry?.progress ?? null)
    const from = Math.max(0, numbers.indexOf(entry?.place?.season ?? progress?.season ?? 0))
    const seasons = await Promise.all(
      numbers.slice(from, from + 2).map(async (number) => ({
        number,
        name: '',
        episodes: await loadSeason(tmdbId, number),
      })),
    )
    const place = startedPlace(seasons, entry)
    if (place)
      return { episode: { season: place.season, episode: place.episode }, minute: place.minute }
    const known = seasons.some((season) =>
      season.episodes.some(
        (episode) => episode.season === progress?.season && episode.number === progress.episode,
      ),
    )
    if (progress && !known) return null
    const next = startEpisode(seasons, entry)
    return next && { episode: { season: next.season, episode: next.number }, minute: 0 }
  } catch {
    return null
  }
}

/** When this episode or film counts as watched; null when nothing is known about its length. */
export async function loadWatchTarget(
  mediaKey: MediaKey,
  episode: Episode | null,
  signal?: AbortSignal,
): Promise<WatchTarget | null> {
  const media = parseMediaKey(mediaKey)
  // A series without a chosen episode: nobody knows what is playing.
  if (!media || (media.mediaType === 'tv' && !episode)) return null
  const ref = episode && { season: episode.season, episode: episode.number }
  const [creditsAt, runtime] = await Promise.all([
    loadCreditsStart(media.id, ref, signal),
    episode
      ? episode.runtime
      : orElse(
          tmdbGet<MovieBase>(endpoints.movieSummary(media.id), { signal }).then((m) => m.runtime),
          null,
          signal,
        ),
  ])
  return watchTarget(creditsAt, runtime)
}
