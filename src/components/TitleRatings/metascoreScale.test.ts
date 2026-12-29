import { describe, expect, it } from 'vitest'
import { metascoreBand } from './metascoreScale'

describe('metascoreBand', () => {
  it("follows Metacritic's own limits", () => {
    expect([0, 19, 20, 39, 40, 60, 61, 80, 81, 100].map(metascoreBand)).toEqual([
      1, 1, 2, 2, 3, 3, 4, 4, 5, 5,
    ])
  })
})
