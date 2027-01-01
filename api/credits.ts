import { parseCredits, readTarget, type CreditsStart, type CreditsTarget } from './_lib/credits.js'
import { json } from './_lib/firebase.js'
import { cacheGet, cacheSet } from './_lib/redis.js'

// GET /api/credits?id=1396&season=2&episode=3 (or ?id=603 for a film): when the credits start.
// Through our server, so that answers are shared and TheIntroDB (5000 requests a day for one
// address) isn't asked twice about the same episode. Any failure is a 502: the page then goes by
// the running time.

const DAY = 24 * 60 * 60
const KNOWN_S = 30 * DAY
/** Nobody has added it yet: look again soon. */
const UNKNOWN_S = DAY
const TIMEOUT_MS = 5000

const isSaved = (value: unknown): value is CreditsStart =>
  typeof value === 'object' &&
  value !== null &&
  ['number', 'object'].includes(typeof (value as CreditsStart).startsAt)

const lifetime = ({ startsAt }: CreditsStart) => (startsAt === null ? UNKNOWN_S : KNOWN_S)

async function ask({ tmdbId, season, episode }: CreditsTarget): Promise<CreditsStart | null> {
  const part = season ? `&season=${season}&episode=${episode}` : ''
  try {
    const response = await fetch(`https://api.theintrodb.org/v4/media?tmdb_id=${tmdbId}${part}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (response.ok) return parseCredits(await response.json())
    return response.status === 404 ? { startsAt: null } : null
  } catch {
    return null
  }
}

const answer = (credits: CreditsStart, source: string) =>
  Response.json(credits, {
    headers: { 'Cache-Control': `public, max-age=${DAY}`, 'X-Cache': source },
  })

export async function GET(request: Request): Promise<Response> {
  const target = readTarget(request.url)
  if (!target) return json({ error: 'bad-request' }, 400)

  const key = `credits:v1:${target.tmdbId}:${target.season ?? 0}:${target.episode ?? 0}`
  const saved = await cacheGet(key)
  if (isSaved(saved)) return answer(saved, 'HIT')

  const credits = await ask(target)
  if (!credits) return json({ error: 'unavailable' }, 502)
  await cacheSet(key, credits, lifetime(credits))
  return answer(credits, 'MISS')
}
