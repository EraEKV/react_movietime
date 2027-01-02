import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPlayerEar, DEAF_MS } from './playerEar'

let now: number
const ask = vi.fn()
const reload = vi.fn()
let ear: ReturnType<typeof createPlayerEar>
function pass(ms: number) {
  for (let left = ms; left > 0; left -= 250) {
    now += 250
    ear.tick()
  }
}

beforeEach(() => {
  now = 0
  ask.mockReset()
  reload.mockReset()
  ear = createPlayerEar({ ask, reload, clock: () => now })
})

describe('createPlayerEar', () => {
  it('opens a silent player again, once', () => {
    ear.loaded()
    pass(DEAF_MS + 5000)
    expect(ask.mock.calls.length).toBeGreaterThan(3)
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('leaves a player that has answered alone', () => {
    ear.loaded()
    pass(500)
    ear.heard()
    pass(60_000)
    expect(reload).not.toHaveBeenCalled()
  })

  it('doesn’t hurry a slow network: nothing is counted before it has loaded', () => {
    pass(60_000)
    expect(ask).not.toHaveBeenCalled()
    expect(reload).not.toHaveBeenCalled()
  })
})
