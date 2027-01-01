import { json } from './_lib/firebase.js'
import { omdbKey, parseOmdb, readImdbId, type TitleRatings } from './_lib/omdb.js'
import { cacheGet, cacheSet } from './_lib/redis.js'

// GET /api/ratings?imdb=tt0133093: IMDb, Rotten Tomatoes and Metacritic for one title. The free
// OMDb key allows 1000 requests a day for the whole site, so an answer is kept in Redis and
// asked for again only when it is old. An old answer is still better than none: it is used when
// OMDb is over its limit or down. Without Redis every request goes to OMDb, and without a key or
// over the limit the page shows TMDB's rating.

const DAY = 24 * 60 * 60
/** Scores of a film that has been out for a while hardly move. */
const FRESH_S = 7 * DAY
/** Nothing known yet, usually a new title: look again soon. */
const FRESH_EMPTY_S = DAY
/** How long an old answer is kept for a bad day. */
const KEEP_S = 60 * DAY

interface Saved {
  /** When OMDb gave it, ms. */
  at: number
  ratings: TitleRatings
}

const isSaved = (value: unknown): value is Saved =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as Saved).at === 'number' &&
  typeof (value as Saved).ratings === 'object' &&
  (value as Saved).ratings !== null

const isEmpty = (ratings: TitleRatings) => Object.values(ratings).every((value) => value === null)

const isFresh = ({ at, ratings }: Saved) =>
  Date.now() - at < (isEmpty(ratings) ? FRESH_EMPTY_S : FRESH_S) * 1000

/** Asks OMDb; null when it doesn't answer properly (the limit, a failure). */
async function askOmdb(imdbId: string, key: string): Promise<TitleRatings | null> {
  try {
    const upstream = await fetch(`https://www.omdbapi.com/?i=${imdbId}&apikey=${key}`, {
      // Read by Cloudflare only; other runtimes ignore it.
      cf: { cacheEverything: true },
    } as RequestInit)
    return upstream.ok ? parseOmdb(await upstream.json()) : null
  } catch {
    return null
  }
}

const answer = (ratings: TitleRatings, source: string, browserSeconds = DAY) =>
  Response.json(ratings, {
    headers: { 'Cache-Control': `public, max-age=${browserSeconds}`, 'X-Cache': source },
  })

export async function GET(request: Request): Promise<Response> {
  const key = omdbKey()
  if (!key) return json({ error: 'not-configured' }, 503)
  const imdbId = readImdbId(request.url)
  if (!imdbId) return json({ error: 'bad-request' }, 400)

  const cacheKey = `ratings:v1:${imdbId}`
  const found = await cacheGet(cacheKey)
  const saved = isSaved(found) ? found : null
  if (saved && isFresh(saved)) return answer(saved.ratings, 'HIT')

  const ratings = await askOmdb(imdbId, key)
  if (ratings) {
    await cacheSet(cacheKey, { at: Date.now(), ratings } satisfies Saved, KEEP_S)
    return answer(ratings, 'MISS')
  }
  // The browser asks again within the hour, in case OMDb is back.
  if (saved) return answer(saved.ratings, 'STALE', 3600)
  return json({ error: 'unavailable' }, 502)
}
