// Turns the model's suggestions into real titles: each one is looked up on TMDB, and the person's
// limits are checked against TMDB's facts. When too few are left, the catalogue fills the gap by
// the same limits.

import type { MediaType } from '../../src/types/media'
import { GENRES, type MoodAnswer, type MoodItem, type MoodLimits } from './mood.js'
import { TMDB_UPSTREAM } from './tmdb.js'

type Params = Record<string, string | number>
/** GET of a TMDB path as JSON; null when it fails. */
export type TmdbGet = (path: string, params: Params) => Promise<Record<string, unknown> | null>

/** Fewer than this looks like a failure: the catalogue adds some. */
const ENOUGH = 6
const FILL_TO = 8
/**
 * TMDB's own filter by length is loose, so some don't pass the check. Not more, though: a free
 * Worker may make 50 requests per call, and the suggestions have used 20.
 */
const CANDIDATES = 14
/** "An hour and a half" forgives a few minutes. */
const SPARE_MINUTES = 5

export const tmdbGetter =
  (token: string): TmdbGet =>
  async (path, params) => {
    const query = new URLSearchParams(
      Object.entries(params).map(([name, value]): [string, string] => [name, String(value)]),
    )
    try {
      const response = await fetch(`${TMDB_UPSTREAM}${path}?${query}`, {
        headers: { authorization: `Bearer ${token}`, accept: 'application/json' },
      })
      return response.ok ? ((await response.json()) as Record<string, unknown>) : null
    } catch {
      return null
    }
  }

const string = (value: unknown) => (typeof value === 'string' ? value : '')
const number = (value: unknown) => (typeof value === 'number' ? value : 0)
const results = (page: Record<string, unknown> | null) =>
  Array.isArray(page?.results) ? (page.results as Record<string, unknown>[]) : []
const dateOf = (title: Record<string, unknown>) =>
  string(title.release_date) || string(title.first_air_date)
const yearOf = (title: Record<string, unknown>) => Number(dateOf(title).slice(0, 4))

export const sameTitle = (a: string, b: string) => {
  const plain = (text: string) =>
    text
      .normalize('NFKD')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim()
  return plain(a) === plain(b)
}

/**
 * The TMDB id of a suggested title. The model is sometimes a year off and may use the original
 * name, which TMDB finds but doesn't show; then the match counts only if it's the only one of
 * that year, so that a reason never ends up under another film.
 */
async function find(get: TmdbGet, pick: MoodAnswer['picks'][number]): Promise<number | null> {
  const page = await get(`/search/${pick.type}`, { query: pick.title, language: 'en-US' })
  const near = results(page)
    .filter((hit) => hit.adult !== true && Math.abs(yearOf(hit) - pick.year) <= 1)
    .toSorted((a, b) => number(b.vote_count) - number(a.vote_count))
  const named = near.find((hit) =>
    [hit.title, hit.name, hit.original_title, hit.original_name].some((name) =>
      sameTitle(string(name), pick.title),
    ),
  )
  const hit = named ?? (near.length === 1 ? near[0] : undefined)
  return hit ? number(hit.id) || null : null
}

/** Where a title is from: the model invents films of small national cinemas. */
function isFrom(title: Record<string, unknown>, country: string): boolean {
  const made = Array.isArray(title.production_countries)
    ? (title.production_countries as { iso_3166_1?: unknown }[]).map((c) => c.iso_3166_1)
    : []
  const origin = Array.isArray(title.origin_country) ? (title.origin_country as unknown[]) : []
  return [...made, ...origin].includes(country)
}

/** One title in the person's language, or null when TMDB doesn't have it or it's from elsewhere. */
async function load(
  get: TmdbGet,
  type: MediaType,
  id: number,
  { language, country }: { language: string; country: string | null },
  why: string | null,
): Promise<MoodItem | null> {
  const title = await get(`/${type}/${id}`, { language })
  if (!title || (country && !isFrom(title, country))) return null
  return {
    mediaType: type,
    id,
    title: string(title.title) || string(title.name),
    posterPath: string(title.poster_path) || null,
    date: dateOf(title),
    rating: number(title.vote_average),
    genreIds: Array.isArray(title.genres)
      ? (title.genres as { id?: unknown }[]).map((genre) => number(genre.id)).filter(Boolean)
      : [],
    // Episodes of one series differ too much for one number to be true.
    minutes: type === 'movie' ? number(title.runtime) || null : null,
    why,
  }
}

export function withinLimits(item: MoodItem, limits: MoodLimits): boolean {
  const released = Number(item.date.slice(0, 4))
  if (limits.type !== 'any' && item.mediaType !== limits.type) return false
  if (limits.yearFrom && !(released >= limits.yearFrom)) return false
  if (limits.yearTo && !(released <= limits.yearTo)) return false
  // A film of unknown length may be longer than the evening: not offered.
  if (limits.maxMinutes && item.mediaType === 'movie') {
    return item.minutes !== null && item.minutes <= limits.maxMinutes + SPARE_MINUTES
  }
  return true
}

/** Popular titles of the catalogue within the same limits. */
async function browse(
  get: TmdbGet,
  answer: MoodAnswer,
): Promise<{ type: MediaType; id: number }[]> {
  const type: MediaType = answer.type === 'tv' ? 'tv' : 'movie'
  const genres = answer.genres.flatMap((genre) => GENRES[genre][type] ?? [])
  // Without a genre or a country this would be just the most popular titles of all.
  if (genres.length === 0 && !answer.country) return []
  const date = type === 'movie' ? 'primary_release_date' : 'first_air_date'
  const params: Params = {
    language: 'en-US',
    sort_by: 'vote_count.desc',
    include_adult: 'false',
    [`${date}.lte`]: answer.yearTo
      ? `${answer.yearTo}-12-31`
      : new Date().toISOString().slice(0, 10),
    ...(answer.yearFrom && { [`${date}.gte`]: `${answer.yearFrom}-01-01` }),
    // A small national cinema has few votes; elsewhere they keep the unknown away.
    ...(answer.country
      ? { with_origin_country: answer.country }
      : { 'vote_count.gte': 100, 'vote_average.gte': 6.5 }),
    ...(genres.length > 0 && { with_genres: genres.join(',') }),
    ...(type === 'movie' && {
      'with_runtime.gte': 40,
      ...(answer.maxMinutes && { 'with_runtime.lte': answer.maxMinutes + SPARE_MINUTES }),
    }),
  }
  let hits = results(await get(`/discover/${type}`, params))
  // Both genres at once can be too narrow: the first one is the main one.
  if (hits.length < FILL_TO && genres.length > 1) {
    const wider = results(
      await get(`/discover/${type}`, { ...params, with_genres: genres[0] ?? '' }),
    )
    hits = [...hits, ...wider.filter((hit) => !hits.some((other) => other.id === hit.id))]
  }
  return hits.map((hit) => ({ type, id: number(hit.id) }))
}

export async function moodItems(
  get: TmdbGet,
  answer: MoodAnswer,
  language: string,
  exclude: string[],
): Promise<MoodItem[]> {
  const keyOf = (type: MediaType, id: number) => `${type}_${id}`
  const seen = new Set<string>()
  const place = { language, country: answer.country }
  const wanted = (item: MoodItem | null): item is MoodItem =>
    item !== null &&
    item.title !== '' &&
    withinLimits(item, answer) &&
    !exclude.some((title) => sameTitle(title, item.title))

  const found = await Promise.all(
    answer.picks.map(async (pick) => {
      // The same title under two names: the first reason stays.
      const id = await find(get, pick)
      if (!id || seen.has(keyOf(pick.type, id))) return null
      seen.add(keyOf(pick.type, id))
      return load(get, pick.type, id, place, pick.why || null)
    }),
  )
  const items = found.filter(wanted)
  if (items.length >= ENOUGH) return items

  const more = (await browse(get, answer))
    .filter(({ type, id }) => id && !seen.has(keyOf(type, id)))
    .slice(0, CANDIDATES)
  const extra = await Promise.all(more.map(({ type, id }) => load(get, type, id, place, null)))
  return [...items, ...extra.filter(wanted)].slice(0, Math.max(items.length, FILL_TO))
}
