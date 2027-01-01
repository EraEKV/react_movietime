import { describe, expect, it } from 'vitest'
import { parsePlayers, pickPlayer, pickTranslation, playerUrl, toPlayerEpisode } from './players'

const answer = {
  data: [
    { type: 'Turbo', iframeUrl: 'https://one.test/embed/1', translations: [] },
    {
      type: 'Alloha',
      iframeUrl: 'https://three.test/?id=7',
      translations: [
        { id: 1, name: 'Studio A', iframeUrl: 'https://three.test/?id=7&voice=1' },
        { id: 2, name: 'Studio B', iframeUrl: 'https://three.test/?id=7&voice=2' },
        { id: 3, name: 'Studio B', iframeUrl: 'https://three.test/?id=7&voice=3' },
      ],
    },
    {
      type: 'Collaps',
      iframeUrl: 'https://two.test/movie/7',
      translations: [{ id: 4, name: 'Studio A', iframeUrl: 'https://two.test/movie/7' }],
    },
  ],
}
const players = parsePlayers(answer)
const [third, , second] = players

describe('parsePlayers', () => {
  it('puts Player 3 first and the rest by number', () => {
    expect(players.map((p) => p.number)).toEqual([3, 1, 2])
  })
  it('offers translations only where they have their own address, each name once', () => {
    expect(third?.translations.map((t) => t.name)).toEqual(['Studio A', 'Studio B'])
    expect(second?.translations).toEqual([])
  })
  it('leaves out unknown players and unsafe addresses', () => {
    const data = [
      { type: 'Somebody', iframeUrl: 'https://x.test/' },
      { type: 'Alloha', iframeUrl: 'javascript:alert(1)' },
      { type: 'Veoveo', iframeUrl: 'http://x.test/' },
      { type: 'Kodik', iframeUrl: `${window.location.origin}/evil` },
      { type: 'Hdvb', iframeUrl: null },
      null,
    ]
    expect(parsePlayers({ data })).toEqual([])
  })
  it.each([null, 'text', {}, { data: null }])('reads %j as no players', (data) => {
    expect(parsePlayers(data)).toEqual([])
  })
})

describe('the choice', () => {
  it('is Player 3 until somebody picks another one', () => {
    expect(pickPlayer(players, null)?.number).toBe(3)
    expect(pickPlayer(players, { number: 2, translation: null })?.number).toBe(2)
  })
  it('falls back when the title does not have the last player', () => {
    expect(pickPlayer(players, { number: 8, translation: null })?.number).toBe(3)
    expect(pickPlayer([], null)).toBeUndefined()
  })
  it('keeps a translation only where it exists', () => {
    expect(pickTranslation(third!, 'Studio B')?.name).toBe('Studio B')
    expect(pickTranslation(third!, 'Studio X')).toBeNull()
  })
})

describe('playerUrl', () => {
  it('adds the episode whether or not the address has parameters', () => {
    const episode = { season: 2, episode: 3 }
    expect(playerUrl(third!, { episode })).toBe('https://three.test/?id=7&season=2&episode=3')
    expect(playerUrl(second!, { episode })).toBe('https://two.test/movie/7?season=2&episode=3')
  })
  it('opens the chosen translation, and a film as it is', () => {
    expect(playerUrl(third!, { translation: 'Studio B' })).toBe('https://three.test/?id=7&voice=2')
    expect(playerUrl(third!)).toBe('https://three.test/?id=7')
  })
})

describe('where the video starts', () => {
  it('is told to each player in its own way', () => {
    expect(playerUrl(third!, { minute: 27 })).toBe('https://three.test/?id=7&start=1620')
    expect(playerUrl(second!, { minute: 27 })).toBe('https://two.test/movie/7?time=1620')
    expect(playerUrl(players[1]!, { minute: 27 })).toBe('https://one.test/embed/1')
  })
  it('is left out at the beginning', () => {
    expect(playerUrl(third!, { minute: 0 })).toBe('https://three.test/?id=7')
  })
})

describe('toPlayerEpisode', () => {
  it('leaves ordinary seasons alone', () => {
    expect(toPlayerEpisode({ season: 2, episode: 3 }, 1)).toEqual({ season: 2, episode: 3 })
  })
  it('turns continuous numbering into one season', () => {
    expect(toPlayerEpisode({ season: 2, episode: 62 }, 62)).toEqual({ season: 1, episode: 62 })
  })
})
