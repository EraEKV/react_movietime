import { describe, expect, it } from 'vitest'
import { endsAt, firstSentence, fitsLength, placeInRing } from './deck'
import { interleave } from './interleave'

describe('the deck', () => {
  it('mixes two lists and keeps the rest of the longer one', () => {
    expect(interleave([1, 2, 3, 4], [10, 20])).toEqual([1, 10, 2, 20, 3, 4])
    expect(interleave([], [1])).toEqual([1])
  })

  it('puts the cards around the front one in a closed ring', () => {
    const places = (front: number, count: number) =>
      Array.from({ length: count }, (_, i) => placeInRing(i, front, count))
    expect(places(0, 5)).toEqual([0, 1, 2, -2, -1])
    expect(places(4, 5)).toEqual([1, 2, -2, -1, 0])
    expect(places(0, 2)).toEqual([0, 1])
    expect(places(0, 1)).toEqual([0])
    expect(places(0, 20).filter((place) => place !== null)).toHaveLength(7)
  })

  it('keeps a title whose length is unknown', () => {
    expect(fitsLength(null, 'short')).toBe(true)
    expect(fitsLength(91, 'short')).toBe(false)
    expect(fitsLength(120, 'mid')).toBe(true)
    expect(fitsLength(120, 'long')).toBe(false)
  })

  it('tells when a film that starts now ends', () => {
    expect(endsAt(new Date(2027, 0, 2, 22, 30).getTime(), 105)).toBe('00:15')
  })

  it('explains in one sentence', () => {
    expect(firstSentence('Учитель болен. Он варит мет.')).toBe('Учитель болен.')
    expect(firstSentence('  ')).toBeNull()
    expect(firstSentence('слово '.repeat(60))?.length).toBeLessThanOrEqual(161)
  })
})
