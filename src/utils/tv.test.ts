import { describe, expect, it } from 'vitest'
import { formatTvCode, isFresh, newTvCode, parseTvCode } from './tv'

describe('TV codes', () => {
  it('makes codes that it can read back as typed', () => {
    for (let i = 0; i < 50; i++) {
      const code = newTvCode()
      expect(parseTvCode(formatTvCode(code).toLowerCase())).toBe(code)
    }
  })

  it.each(['', 'ABCD', 'ABCD-23456', 'ABCD-2O45', 'ABCD-1234'])('refuses %j', (input) => {
    expect(parseTvCode(input)).toBeNull()
  })
})

it('forgets what was sent the evening before', () => {
  const hour = 60 * 60 * 1000
  expect(isFresh(0, 2 * hour)).toBe(true)
  expect(isFresh(0, 20 * hour)).toBe(false)
})
