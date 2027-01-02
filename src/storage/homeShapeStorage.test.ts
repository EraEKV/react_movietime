import { beforeEach, describe, expect, it } from 'vitest'
import { HOME_SHAPE_KEY, loadHomeShape, rememberGuest, updateHomeShape } from './homeShapeStorage'

const UNKNOWN = { signedIn: null, upNext: null, watching: null, tickets: null }

describe('homeShapeStorage', () => {
  beforeEach(() => localStorage.clear())

  it('knows nothing on the first visit or when the value is broken', () => {
    expect(loadHomeShape()).toEqual(UNKNOWN)
    localStorage.setItem(HOME_SHAPE_KEY, '{oops')
    expect(loadHomeShape()).toEqual(UNKNOWN)
    localStorage.setItem(HOME_SHAPE_KEY, '{"signedIn":"yes","upNext":{"cards":1},"watching":-1}')
    expect(loadHomeShape()).toEqual(UNKNOWN)
  })

  it('keeps the other parts when one changes', () => {
    updateHomeShape({ signedIn: true, watching: 3 })
    updateHomeShape({ upNext: { cards: 2, height: 200, width: 390 } })
    expect(loadHomeShape()).toEqual({
      tickets: null,
      signedIn: true,
      watching: 3,
      upNext: { cards: 2, height: 200, width: 390 },
    })
  })

  it('drops the account part for a guest', () => {
    updateHomeShape({ signedIn: true, watching: 3 })
    rememberGuest()
    expect(loadHomeShape()).toEqual({ ...UNKNOWN, signedIn: false })
  })
})
