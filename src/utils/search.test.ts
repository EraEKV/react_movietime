import { describe, expect, it } from 'vitest'
import type { MediaSummary } from '../types/media'
import type { MovieListItem, SeriesListItem } from '../types/tmdb'
import {
  hitCount,
  limitHits,
  normalizeTitle,
  rankMovies,
  rankSearchHits,
  rankSeries,
  searchLanguage,
  titleScore,
  SEARCH_LIMITS,
  toCollectionHit,
  toPersonHit,
  type SiteSearchData,
} from './search'

const title = (id: number): MediaSummary => ({
  mediaType: 'movie',
  id,
  title: `T${id}`,
  posterPath: null,
  date: '',
  rating: 0,
  genreIds: [],
})

describe('search hits', () => {
  it('maps a person and a collection to what the dropdown needs', () => {
    expect(
      toPersonHit({
        id: 6384,
        name: 'Keanu Reeves',
        profile_path: '/k.jpg',
        known_for_department: 'Acting',
        popularity: 50,
      }),
    ).toEqual({ id: 6384, name: 'Keanu Reeves', photoPath: '/k.jpg', department: 'Acting' })
    expect(
      toCollectionHit({
        id: 10,
        name: 'Star Wars Collection',
        poster_path: '/s.jpg',
        backdrop_path: null,
        overview: '',
      }),
    ).toEqual({ id: 10, name: 'Star Wars Collection', posterPath: '/s.jpg' })
  })

  it('copes with a person that has no department', () => {
    const hit = toPersonHit({
      id: 1,
      name: 'X',
      profile_path: null,
      popularity: 0,
    } as Parameters<typeof toPersonHit>[0])
    expect(hit.department).toBe('')
  })

  it('cuts every group to its share and counts what is left', () => {
    const data: SiteSearchData = {
      titles: Array.from({ length: 10 }, (_, i) => title(i)),
      people: Array.from({ length: 10 }, (_, i) => ({
        id: i,
        name: 'P',
        photoPath: null,
        department: '',
      })),
      collections: Array.from({ length: 10 }, (_, i) => ({ id: i, name: 'C', posterPath: null })),
    }
    const limited = limitHits(data)
    expect(limited.titles).toHaveLength(SEARCH_LIMITS.titles)
    expect(limited.people).toHaveLength(SEARCH_LIMITS.people)
    expect(limited.collections).toHaveLength(SEARCH_LIMITS.collections)
    expect(hitCount(limited)).toBe(
      SEARCH_LIMITS.titles + SEARCH_LIMITS.people + SEARCH_LIMITS.collections,
    )
  })

  it('counts nothing for an empty result', () => {
    expect(hitCount({ titles: [], people: [], collections: [] })).toBe(0)
  })
})

describe('ranking search hits', () => {
  const movie = (id: number, title: string, votes: number, original = title): MovieListItem => ({
    id,
    title,
    original_title: original,
    poster_path: null,
    release_date: '',
    vote_average: 7,
    vote_count: votes,
    genre_ids: [],
  })
  const series = (id: number, name: string, votes: number): SeriesListItem => ({
    id,
    name,
    original_name: name,
    poster_path: null,
    first_air_date: '',
    vote_average: 7,
    vote_count: votes,
    genre_ids: [],
  })

  // TMDB's own order for "Legend" (December 2026), trimmed.
  const movies = [
    movie(276907, 'Легенда', 4499, 'Legend'),
    movie(11976, 'Легенда', 1481, 'Legend'),
    movie(6479, 'Я - легенда', 17657, 'I Am Legend'),
    movie(843352, 'Legend of the White Dragon', 93),
  ]
  const shows = [series(327451, 'LEGEND', 2), series(33880, 'Легенда о Корре', 2526)]

  it('puts the film people mean first, not an unknown exact match', () => {
    const ids = rankSearchHits('Legend', movies, shows).map((hit) => hit.item.id)
    expect(ids.slice(0, 3)).toEqual([276907, 11976, 6479])
    expect(ids.indexOf(327451)).toBeGreaterThan(ids.indexOf(33880))
  })

  it('matches the translated title as well as the original', () => {
    expect(rankMovies('легенда', movies)[0]?.id).toBe(276907)
  })

  it('scores exact, prefix and other matches in that order for equal votes', () => {
    const hit = (title: string) => ({ title, votes: 100 })
    const exact = titleScore('Legend', hit('Legend!'), 0)
    const prefix = titleScore('Legend', hit('Legend of Zorro'), 0)
    const other = titleScore('Legend', hit('I Am Legend'), 0)
    expect(exact).toBeGreaterThan(prefix)
    expect(prefix).toBeGreaterThan(other)
  })

  it('normalizes case, ё and punctuation', () => {
    expect(normalizeTitle('  Ёлки-палки!  ')).toBe('елки палки')
  })

  it('keeps series-only ranking to series', () => {
    expect(rankSeries('Legend', shows).map((s) => s.id)).toEqual([33880, 327451])
  })
})

describe('searchLanguage', () => {
  it('searches Cyrillic in Russian, whatever the interface', () => {
    expect(searchLanguage('Легенда', 'en-US')).toBe('ru-RU')
    expect(searchLanguage('Легенда', 'kk-KZ')).toBe('ru-RU')
  })

  it('keeps Kazakh for Kazakh letters in the Kazakh interface', () => {
    expect(searchLanguage('Көшпенділер', 'kk-KZ')).toBe('kk-KZ')
  })

  it('keeps the interface language for Latin text', () => {
    expect(searchLanguage('Legend', 'ru-RU')).toBe('ru-RU')
    expect(searchLanguage('Legend', 'en-US')).toBe('en-US')
  })
})
