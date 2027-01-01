import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { forgetPlayers, loadPlayers } from './playersService'

const list = { data: [{ type: 'Alloha', iframeUrl: 'https://three.test/?id=7' }] }
const api = (...answers: (() => Promise<Response>)[]) => {
  const mock = vi.fn(() => (answers.shift() ?? fails)())
  vi.stubGlobal('fetch', mock)
  return mock
}
const works = () => Promise.resolve(Response.json(list))
const fails = () => Promise.reject(new TypeError('Failed to fetch'))

beforeEach(forgetPlayers)
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('asks again when the API fails for a moment', async () => {
  vi.useFakeTimers()
  const mock = api(fails, () => Promise.resolve(new Response('', { status: 502 })), works)
  const players = loadPlayers(301)
  await vi.advanceTimersByTimeAsync(5000)
  expect((await players).map((p) => p.number)).toEqual([3])
  expect(mock).toHaveBeenCalledTimes(3)
})

it('gives an empty list instead of an error when it never answers', async () => {
  vi.useFakeTimers()
  const mock = api()
  const players = loadPlayers(301)
  await vi.advanceTimersByTimeAsync(20_000)
  expect(await players).toEqual([])
  expect(mock).toHaveBeenCalledTimes(5)
})

it('stops at once when nobody waits for it any more', async () => {
  const mock = api()
  await expect(loadPlayers(301, AbortSignal.abort())).rejects.toThrow()
  expect(mock).not.toHaveBeenCalled()
})

it('asks a second time when the first answer takes long, and keeps what it got', async () => {
  vi.useFakeTimers()
  const mock = api(() => new Promise(() => {}), works)
  const players = loadPlayers(301)
  await vi.advanceTimersByTimeAsync(1600)
  expect(await players).toHaveLength(1)
  expect(await loadPlayers(301)).toHaveLength(1)
  expect(mock).toHaveBeenCalledTimes(2)
})
