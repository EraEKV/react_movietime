import { describe, expect, it } from 'vitest'
import type { Season } from '../hooks/useEpisodeRatings'
import type { SeriesProgress } from '../types/library'
import {
  episodeAfter,
  isWatched,
  nextUnwatched,
  progressAt,
  startEpisode,
  watchedChanges,
} from './episodes'

const season = (number: number, first: number, dates: (string | null)[]): Season => ({
  number,
  name: `Season ${number}`,
  episodes: dates.map((airDate, i) => ({
    id: number * 1000 + i,
    season: number,
    number: first + i,
    name: '',
    overview: '',
    airDate,
    runtime: 48,
    still: null,
    votes: 0,
    rating: null,
  })),
})
const day = '2027-01-02'
const seasons = [
  season(1, 1, ['2025-01-01', '2025-01-08']),
  season(2, 1, ['2026-12-25', '2027-01-09', null]),
  season(0, 1, ['2025-06-01']),
]
const at = (s: number, e: number, watchedEpisodes: number): SeriesProgress => ({
  season: s,
  episode: e,
  watchedEpisodes,
})
const code = (episode: { season: number; number: number } | null) =>
  episode && `S${episode.season}E${episode.number}`

describe('the next episode', () => {
  it('starts from the beginning and goes over to the next season', () => {
    expect(code(nextUnwatched(seasons, null, day))).toBe('S1E1')
    expect(code(nextUnwatched(seasons, at(1, 2, 2), day))).toBe('S2E1')
    expect(code(episodeAfter(seasons, { season: 1, episode: 2 }, day))).toBe('S2E1')
  })
  it('never offers one that is not out yet, nor a special', () => {
    expect(nextUnwatched(seasons, at(2, 1, 3), day)).toBeNull()
    expect(nextUnwatched(seasons, at(2, 3, 5), day)).toBeNull()
    expect(episodeAfter(seasons, { season: 2, episode: 1 }, day)).toBeNull()
  })
  it('works when the numbers go on through the seasons', () => {
    const long = [season(1, 1, ['2000-01-01', '2000-01-08']), season(2, 3, ['2001-01-01'])]
    expect(code(nextUnwatched(long, at(1, 2, 2), day))).toBe('S2E3')
    // Saved as "season 2, episode 1" by the form, which counts inside the season.
    expect(nextUnwatched(long, at(2, 1, 3), day)).toBeNull()
  })
  it('knows what is watched', () => {
    expect(isWatched(seasons, at(1, 2, 2), { season: 1, episode: 1 })).toBe(true)
    expect(isWatched(seasons, at(1, 2, 2), { season: 2, episode: 1 })).toBe(false)
    expect(isWatched(seasons, null, { season: 1, episode: 1 })).toBe(false)
  })
})

describe('startEpisode', () => {
  const entry = (status: 'watching' | 'completed', progress: SeriesProgress | null) => ({
    status,
    progress,
    place: null,
  })
  it('is the one that was begun, wherever it is', () => {
    const begun = { ...entry('watching', null), place: { season: 2, episode: 1, minute: 27 } }
    expect(code(startEpisode(seasons, begun, day))).toBe('S2E1')
  })
  it('is the next one, or the newest when there is nothing new', () => {
    expect(code(startEpisode(seasons, undefined, day))).toBe('S1E1')
    expect(code(startEpisode(seasons, entry('watching', at(1, 1, 1)), day))).toBe('S1E2')
    expect(code(startEpisode(seasons, entry('watching', at(2, 1, 3)), day))).toBe('S2E1')
  })
  it('is the first one again after the series was completed', () => {
    expect(code(startEpisode(seasons, entry('completed', null), day))).toBe('S1E1')
  })
})

describe('progressAt', () => {
  const sizes = [
    { season_number: 1, episode_count: 61 },
    { season_number: 2, episode_count: 16 },
  ]
  it('counts the episodes before it', () => {
    expect(progressAt(sizes, { season: 2, episode: 3 }).watchedEpisodes).toBe(64)
  })
  it('does not count twice when the numbers go on', () => {
    expect(progressAt(sizes, { season: 2, episode: 62 }, 62).watchedEpisodes).toBe(62)
  })
})

describe('watchedChanges', () => {
  const entry = (status: 'plan' | 'watching' | 'completed' | 'dropped', n = 0) => ({
    status,
    progress: n ? at(1, n, n) : null,
  })
  it('moves progress forward and the title to "watching"', () => {
    const progress = at(1, 2, 2)
    const expected = { status: 'watching', progress }
    expect(watchedChanges(undefined, progress, false)).toEqual(expected)
    expect(watchedChanges(entry('plan'), progress, false)).toEqual(expected)
    expect(watchedChanges(entry('dropped', 1), progress, false)).toEqual(expected)
  })
  it('completes the series with its last episode', () => {
    expect(watchedChanges(entry('watching', 1), at(1, 2, 2), true)?.status).toBe('completed')
  })
  it('takes nothing back when an old episode is watched again', () => {
    expect(watchedChanges(entry('watching', 5), at(1, 2, 2), false)).toBeNull()
    expect(watchedChanges(entry('completed'), at(1, 2, 2), false)).toBeNull()
  })
  it('does not count specials', () => {
    expect(watchedChanges(undefined, at(0, 1, 1), false)).toBeNull()
  })
})
