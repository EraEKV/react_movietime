import { describe, expect, it } from 'vitest'
import { parseKpId } from './kinopoisk'

describe('parseKpId', () => {
  it('takes a bare id', () => {
    expect(parseKpId(' 301 ')).toBe(301)
  })

  it('takes a film or series link', () => {
    expect(parseKpId('https://www.kinopoisk.ru/film/301/')).toBe(301)
    expect(parseKpId('kinopoisk.ru/series/404900/?utm=x')).toBe(404900)
  })

  it('rejects anything else', () => {
    expect(parseKpId('')).toBeNull()
    expect(parseKpId('0')).toBeNull()
    expect(parseKpId('abc')).toBeNull()
    expect(parseKpId('https://www.kinopoisk.ru/name/123/')).toBeNull()
    expect(parseKpId('999999999')).toBeNull()
  })
})
