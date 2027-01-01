import { afterEach, describe, expect, it, vi } from 'vitest'
import { GET } from './ratings'

const call = (query = '?imdb=tt0133093') => GET(new Request(`https://x.test/api/ratings${query}`))
const upstream = (body: unknown, status = 200) => {
  const mock = vi.fn(() => Promise.resolve(Response.json(body, { status })))
  vi.stubGlobal('fetch', mock)
  return mock
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('GET /api/ratings', () => {
  it('turns the OMDb answer into numbers', async () => {
    vi.stubEnv('OMDB_API_KEY', 'k')
    upstream({
      imdbRating: '8.7',
      imdbVotes: '2,100,000',
      Metascore: '73',
      Ratings: [{ Source: 'Rotten Tomatoes', Value: '83%' }],
    })
    expect(await (await call()).json()).toEqual({
      imdb: 8.7,
      imdbVotes: 2_100_000,
      rottenTomatoes: 83,
      metacritic: 73,
    })
  })

  it('answers null for what OMDb does not know', async () => {
    vi.stubEnv('OMDB_API_KEY', 'k')
    upstream({ imdbRating: 'N/A', imdbVotes: 'N/A', Metascore: 'N/A', Ratings: [] })
    expect(await (await call()).json()).toEqual({
      imdb: null,
      imdbVotes: null,
      rottenTomatoes: null,
      metacritic: null,
    })
  })

  it('rejects a bad id without spending a request', async () => {
    vi.stubEnv('OMDB_API_KEY', 'k')
    const mock = upstream({})
    expect((await call('?imdb=tt1%26s=x')).status).toBe(400)
    expect(mock).not.toHaveBeenCalled()
  })

  it('does not cache a failure: no key, or the daily limit is over', async () => {
    vi.stubEnv('OMDB_API_KEY', '')
    expect((await call()).status).toBe(503)
    vi.stubEnv('OMDB_API_KEY', 'k')
    upstream({ Response: 'False', Error: 'Request limit reached!' }, 401)
    const response = await call()
    expect(response.status).toBe(502)
    expect(response.headers.get('Cache-Control') ?? '').not.toContain('public')
  })
})

/** OMDb and Redis behind one fetch; `store` is what Redis holds. */
function withRedis(omdb: () => Response, redis?: () => Promise<Response>) {
  vi.stubEnv('OMDB_API_KEY', 'k')
  vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://redis.test')
  vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'secret')
  const store = new Map<string, string>()
  const asked = { omdb: 0 }
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init: RequestInit) => {
      if (!url.startsWith('https://redis.test')) {
        asked.omdb++
        return Promise.resolve(omdb())
      }
      if (redis) return redis()
      const [name, key = '', value = ''] = JSON.parse(String(init.body)) as string[]
      if (name === 'SET') store.set(key, value)
      return Promise.resolve(
        Response.json({ result: name === 'SET' ? 'OK' : (store.get(key) ?? null) }),
      )
    }),
  )
  return { store, asked }
}

describe('GET /api/ratings with Redis', () => {
  const DAY = 24 * 60 * 60 * 1000
  const known = () => Response.json({ imdbRating: '8.7', imdbVotes: '10', Metascore: '73' })
  const limit = () => Response.json({ Response: 'False' }, { status: 401 })

  afterEach(() => void vi.useRealTimers())

  it('asks OMDb once a week for the same title', async () => {
    vi.useFakeTimers({ now: 0 })
    const { asked } = withRedis(known)
    expect((await call()).headers.get('X-Cache')).toBe('MISS')
    const second = await call()
    expect(second.headers.get('X-Cache')).toBe('HIT')
    expect(await second.json()).toMatchObject({ imdb: 8.7, metacritic: 73 })
    expect(asked.omdb).toBe(1)
    vi.setSystemTime(8 * DAY)
    await call()
    expect(asked.omdb).toBe(2)
  })

  it('looks again the next day for a title nobody has rated yet', async () => {
    vi.useFakeTimers({ now: 0 })
    const { asked } = withRedis(() => Response.json({ imdbRating: 'N/A' }))
    await call()
    vi.setSystemTime(1.5 * DAY)
    await call()
    expect(asked.omdb).toBe(2)
  })

  it('serves an old answer when OMDb is over its limit, and saves no failure', async () => {
    vi.useFakeTimers({ now: 0 })
    let omdb = known
    const { store } = withRedis(() => omdb())
    await call()
    omdb = limit
    vi.setSystemTime(20 * DAY)
    const old = await call()
    expect(old.headers.get('X-Cache')).toBe('STALE')
    expect(await old.json()).toMatchObject({ imdb: 8.7 })
    expect((await call('?imdb=tt0000001')).status).toBe(502)
    expect(store.size).toBe(1)
  })

  it('works as before when Redis is down or refuses', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    withRedis(known, () => Promise.reject(new Error('down')))
    expect(await (await call()).json()).toMatchObject({ imdb: 8.7 })
    withRedis(known, () => Promise.resolve(Response.json({ error: 'WRONGPASS' }, { status: 401 })))
    expect(await (await call()).json()).toMatchObject({ imdb: 8.7 })
    vi.restoreAllMocks()
  })
})
