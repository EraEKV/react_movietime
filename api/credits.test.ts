import { afterEach, describe, expect, it, vi } from 'vitest'
import { GET } from './credits'

const call = (query: string) => GET(new Request(`https://x.test/api/credits${query}`))
const upstream = (body: unknown, status = 200) => {
  const mock = vi.fn<(url: string) => Promise<Response>>(() =>
    Promise.resolve(Response.json(body, { status })),
  )
  vi.stubGlobal('fetch', mock)
  return mock
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('GET /api/credits', () => {
  it('gives the start of the credits of an episode in seconds', async () => {
    const mock = upstream({
      intro: [{ start_ms: 216139, end_ms: 233319 }],
      credits: [{ start_ms: 2774789, end_ms: null }],
    })
    const response = await call('?id=1396&season=2&episode=3')
    expect(await response.json()).toEqual({ startsAt: 2775 })
    expect(mock.mock.calls[0]?.[0]).toMatch(/\?tmdb_id=1396&season=2&episode=3$/)
  })

  it('asks for a film without a season', async () => {
    const mock = upstream({ credits: [{ start_ms: 7755698, end_ms: 8164197 }] })
    expect(await (await call('?id=603')).json()).toEqual({ startsAt: 7756 })
    expect(mock.mock.calls[0]?.[0]).toMatch(/\?tmdb_id=603$/)
  })

  it('says "unknown" when the title is not there or has no credits', async () => {
    upstream({ code: 'media_not_found' }, 404)
    expect(await (await call('?id=5')).json()).toEqual({ startsAt: null })
    upstream({ credits: [{ start_ms: null, end_ms: null }] })
    expect(await (await call('?id=6')).json()).toEqual({ startsAt: null })
  })

  it('does not cache a failure', async () => {
    upstream({}, 429)
    const response = await call('?id=603')
    expect(response.status).toBe(502)
    expect(response.headers.get('Cache-Control') ?? '').not.toContain('public')
  })

  it.each(['', '?id=abc', '?id=1396&season=2', '?id=1396&season=2&episode=3%26x', '?id=0'])(
    'rejects %j without asking anybody',
    async (query) => {
      const mock = upstream({})
      expect((await call(query)).status).toBe(400)
      expect(mock).not.toHaveBeenCalled()
    },
  )

  it('asks only once when Redis has the answer', async () => {
    vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://redis.test')
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'secret')
    const store = new Map<string, string>()
    let asked = 0
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init: RequestInit) => {
        if (!url.startsWith('https://redis.test')) {
          asked++
          return Promise.resolve(Response.json({ credits: [] }))
        }
        const [name, key = '', value = ''] = JSON.parse(String(init.body)) as string[]
        if (name === 'SET') store.set(key, value)
        return Promise.resolve(Response.json({ result: store.get(key) ?? null }))
      }),
    )
    expect((await call('?id=603')).headers.get('X-Cache')).toBe('MISS')
    const second = await call('?id=603')
    expect(second.headers.get('X-Cache')).toBe('HIT')
    expect(await second.json()).toEqual({ startsAt: null })
    expect(asked).toBe(1)
  })
})
