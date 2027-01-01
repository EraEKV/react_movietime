import { bearer, json, readEnv, readJson, verifyToken } from './_lib/firebase.js'
import {
  IN_TOTAL,
  MOOD_LANGUAGES,
  MOOD_MODEL,
  moodInput,
  type MoodRequest,
  type MoodResult,
  parseMoodAnswer,
  PER_GUEST,
  PER_USER,
  readMoodRequest,
  refined,
} from './_lib/mood.js'
import { moodItems, tmdbGetter } from './_lib/moodTitles.js'
import { cacheGet, cacheSet, countUp } from './_lib/redis.js'
import { tmdbToken } from './_lib/tmdb.js'

// POST /api/mood { query, language, without?, exclude? }: titles for a wish in free words.
// One answer costs about 25 of the 10,000 neurons Cloudflare gives a day for free, so the same
// request is answered from Redis for a week, and new ones are counted per person and in total.

/** The Worker's AI binding (wrangler.jsonc). `vite` alone has none: see `npm run dev:live`. */
export interface MoodEnv {
  AI?: { run(model: string, input: Record<string, unknown>): Promise<unknown> }
}

const WEEK_S = 7 * 24 * 60 * 60
const TWO_DAYS_S = 2 * 24 * 60 * 60
const AI_TIMEOUT_MS = 40_000
/** A cached answer is worth a wait: a new one takes ten seconds and a part of the daily limit. */
const CACHE_TIMEOUT_MS = 3000

async function hash(text: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(bytes).slice(0, 16)]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
}

/** The day's limits end at midnight UTC, like Cloudflare's own. */
const today = () => new Date().toISOString().slice(0, 10)
const nextMidnight = () => new Date(Date.parse(today()) + 24 * 60 * 60 * 1000).toISOString()

/** Who is asking, for the daily count: the account, or a hash of the address for a guest. */
async function asker(request: Request): Promise<{ id: string; limit: number }> {
  const env = readEnv()
  const token = bearer(request)
  const caller = env && token ? await verifyToken(env, token).catch(() => null) : null
  if (caller) return { id: caller.uid, limit: PER_USER }
  const address = request.headers.get('cf-connecting-ip') ?? 'unknown'
  return { id: `guest:${await hash(`${today()}|${address}`)}`, limit: PER_GUEST }
}

/** Counts this request; false when the person or everybody together is over the limit. */
async function allowed(request: Request): Promise<boolean> {
  // Only wrangler.dev.jsonc sets this: trying things out shouldn't use up the day.
  if (process.env.MOOD_NO_LIMITS === 'true') return true
  const { id, limit } = await asker(request)
  const mine = await countUp(`mood:count:${today()}:${id}`, TWO_DAYS_S)
  // Refused before the total is touched, so one person can't use up everyone's day.
  if (mine !== null && mine > limit) return false
  const all = await countUp(`mood:count:${today()}`, TWO_DAYS_S)
  // Without Redis nothing is counted: Cloudflare's own daily limit still stops the spending.
  return all === null || all <= IN_TOTAL
}

async function ask(ai: NonNullable<MoodEnv['AI']>, request: MoodRequest) {
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('The model took too long')), AI_TIMEOUT_MS)
  })
  try {
    return parseMoodAnswer(await Promise.race([ai.run(MOOD_MODEL, moodInput(request)), late]))
  } finally {
    clearTimeout(timer)
  }
}

const isResult = (value: unknown): value is MoodResult =>
  typeof value === 'object' && value !== null && Array.isArray((value as MoodResult).items)

export async function POST(request: Request, env?: MoodEnv): Promise<Response> {
  const token = tmdbToken()
  if (!env?.AI || !token) return json({ error: 'not-configured' }, 503)
  const wish = readMoodRequest(await readJson(request))
  if (!wish) return json({ error: 'bad-request' }, 400)

  const key = `mood:v4:${await hash(JSON.stringify({ ...wish, query: wish.query.toLowerCase() }))}`
  const cached = await cacheGet(key, CACHE_TIMEOUT_MS)
  if (isResult(cached)) return json(cached)

  if (!(await allowed(request))) {
    return json({ error: 'daily-limit', resetsAt: nextMidnight() }, 429)
  }

  let result: MoodResult
  try {
    const raw = await ask(env.AI, wish)
    if (!raw) return json({ error: 'unavailable' }, 502)
    const answer = refined(raw, wish.refine)
    const { understood, labels, type, maxMinutes, yearFrom, yearTo } = answer
    const items = understood
      ? await moodItems(tmdbGetter(token), answer, MOOD_LANGUAGES[wish.language].tmdb, wish.exclude)
      : []
    result = { understood, labels, type, maxMinutes, yearFrom, yearTo, items }
  } catch (error) {
    console.error('/api/mood failed', error)
    return json({ error: 'unavailable' }, 502)
  }
  // Nothing found may be a bad moment of TMDB: worth another try next time.
  if (!result.understood || result.items.length > 0) await cacheSet(key, result, WEEK_S)
  return json(result)
}
