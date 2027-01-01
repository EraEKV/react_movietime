import { afterEach, expect, it, vi } from 'vitest'
import { loadPlayers } from './playersService'

const list = { data: [{ type: 'Alloha', iframeUrl: 'https://three.test/?id=7' }] }
const api = (...answers: (() => Promise<Response>)[]) => {
  const mock = vi.fn(() => (answers.shift() ?? fails)())
  vi.stubGlobal('fetch', mock)
  return mock
}
const works = () => Promise.resolve(Response.json(list))
const fails = () => Promise.reject(new TypeError('Failed to fetch'))

afterEach(() => vi.unstubAllGlobals())

it('asks again when the API fails for a moment', async () => {
  const mock = api(fails, () => Promise.resolve(new Response('', { status: 502 })), works)
  expect((await loadPlayers(301)).map((p) => p.number)).toEqual([3])
  expect(mock).toHaveBeenCalledTimes(3)
})

it('gives an empty list instead of an error when it never answers', async () => {
  const mock = api()
  expect(await loadPlayers(301)).toEqual([])
  expect(mock).toHaveBeenCalledTimes(3)
})

it('stops at once when nobody waits for it any more', async () => {
  const mock = api()
  await expect(loadPlayers(301, AbortSignal.abort())).rejects.toThrow()
  expect(mock).toHaveBeenCalledTimes(1)
})
