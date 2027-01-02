import { describe, expect, it } from 'vitest'
import type { MediaSummary } from '../types/media'
import { halfPage, mixCatalogPages } from './catalog'

const list = (mediaType: 'movie' | 'tv', from: number, total: number) => ({
  page: 1,
  results: Array.from(
    { length: 20 },
    (_, i) => ({ id: from + i, mediaType, title: `${mediaType} ${from + i}` }) as MediaSummary,
  ),
  total_pages: Math.ceil(total / 20),
  total_results: total,
})

describe('movies and series on one page', () => {
  it('walks through the list of each kind by halves, without gaps or repeats', () => {
    expect(halfPage(1, 20)).toEqual({ pages: [1], from: 0 })
    expect(halfPage(2, 20)).toEqual({ pages: [1], from: 10 })
    expect(halfPage(3, 20)).toEqual({ pages: [2], from: 0 })
    expect(halfPage(2, 40)).toEqual({ pages: [2], from: 0 })
    // Thirty of each: the second page starts in the middle of a TMDB page.
    expect(halfPage(1, 60)).toEqual({ pages: [1, 2], from: 0 })
    expect(halfPage(2, 60)).toEqual({ pages: [2, 3], from: 10 })
  })

  it('takes them in turn and counts pages by the longer list', () => {
    const mixed = mixCatalogPages([list('movie', 1, 100)], [list('tv', 1, 30)], 10, 20)
    expect(mixed.items.slice(0, 3).map((item) => item.title)).toEqual([
      'movie 11',
      'tv 11',
      'movie 12',
    ])
    expect(mixed.items).toHaveLength(20)
    expect(mixed.totalPages).toBe(10)
    expect(mixed.totalResults).toBe(130)
  })
})
