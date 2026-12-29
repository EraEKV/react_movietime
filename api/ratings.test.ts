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
