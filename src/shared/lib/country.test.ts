import { afterEach, describe, expect, it, vi } from 'vitest'
import { isCountryClosed } from './country'

const answer = (text: string) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(new Response(text))),
  )

afterEach(() => vi.unstubAllGlobals())

describe('isCountryClosed', () => {
  it('reads the country from the answer of Cloudflare', async () => {
    answer('colo=ALA\nloc=KZ\ntls=TLSv1.3\n')
    expect(await isCountryClosed()).toBe(false)
    answer('colo=FRA\nloc=DE\ntls=TLSv1.3\n')
    expect(await isCountryClosed()).toBe(true)
  })

  it('opens the app when there is no answer', async () => {
    answer('<!doctype html>')
    expect(await isCountryClosed()).toBe(false)
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('offline'))),
    )
    expect(await isCountryClosed()).toBe(false)
  })
})
