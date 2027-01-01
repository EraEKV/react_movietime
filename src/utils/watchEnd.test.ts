import { describe, expect, it } from 'vitest'
import { createWatchTracker, pauseMeansExit, readPlayerMessage, watchTarget } from './watchEnd'

const start = (options: Partial<Parameters<typeof createWatchTracker>[0]> = {}) => {
  const tracker = createWatchTracker({ exact: true, pauseIsExit: false, ...options })
  // 48 minutes, credits from 46:00.
  tracker.setTarget(watchTarget(2760, 48))
  return tracker
}

describe('watchTarget', () => {
  it('goes by the credits when they are known', () => {
    expect(watchTarget(2760, 48)).toEqual({ endsAt: 2760, quietAt: 2790 })
    expect(watchTarget(2760, null)?.endsAt).toBe(2760)
  })
  it('goes by 85% of the running time otherwise', () => {
    expect(watchTarget(null, 100)).toEqual({ endsAt: 5100, quietAt: 5700 })
  })
  it('does not believe credits in the first half', () => {
    expect(watchTarget(60, 100)?.endsAt).toBe(5100)
  })
  it('guesses nothing when it knows nothing', () => {
    expect(watchTarget(null, null)).toBeNull()
  })
})

describe('a player that tells the time', () => {
  it('is finished when the person leaves during the credits', () => {
    const tracker = start()
    expect(tracker.time(2765)).toEqual([])
    expect(tracker.left()).toEqual(['finished'])
  })
  it('is not finished when the person leaves in the middle', () => {
    const tracker = start()
    tracker.time(1200)
    expect(tracker.left()).toEqual([])
  })
  it('marks it once, quietly, when nobody leaves', () => {
    const tracker = start()
    expect(tracker.time(2791)).toEqual(['watched'])
    expect(tracker.time(2792)).toEqual([])
    expect(tracker.left()).toEqual(['finished'])
  })
  it('notices the next episode, and the one after it', () => {
    const tracker = start()
    tracker.time(2770)
    expect(tracker.time(1)).toEqual(['watched', 'next'])
    expect(tracker.time(2795)).toEqual(['watched'])
    expect(tracker.time(0)).toEqual(['next'])
  })
  it('does not take a rewind for the next episode', () => {
    const tracker = start()
    tracker.time(2770)
    expect(tracker.time(2000)).toEqual([])
    tracker.time(1500)
    expect(tracker.time(0)).toEqual([])
  })
})

describe('a pause', () => {
  it('means nothing on a computer or a TV', () => {
    const tracker = start()
    tracker.time(2770)
    expect(tracker.paused()).toEqual([])
  })
  it('is the exit on an iPhone, once', () => {
    const tracker = start({ pauseIsExit: true })
    tracker.time(1000)
    expect(tracker.paused()).toEqual([])
    tracker.time(2770)
    expect(tracker.paused()).toEqual(['finished'])
    expect(tracker.paused()).toEqual([])
  })
  it('is recognised by the device', () => {
    expect(pauseMeansExit('Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)')).toBe(true)
    expect(pauseMeansExit('Mozilla/5.0 (SMART-TV; Linux; Tizen 6.5)')).toBe(false)
    expect(pauseMeansExit('Mozilla/5.0 (Linux; Android 15; Pixel 9)')).toBe(false)
  })
})

it('a player without the time never marks anything, it only offers the next one', () => {
  const tracker = start({ exact: false })
  expect(tracker.time(4000)).toEqual([])
  expect(tracker.left()).toEqual(['maybe'])
})

describe('readPlayerMessage', () => {
  it('reads objects and text', () => {
    expect(readPlayerMessage({ event: 'timeupdate', time: 12.5 })).toEqual({
      type: 'time',
      seconds: 12.5,
    })
    expect(readPlayerMessage('{"event":"pause","time":3}')).toEqual({ type: 'pause', seconds: 3 })
  })
  it.each([
    'hello',
    null,
    7,
    { event: 'timeupdate' },
    { event: 'timeupdate', time: 'x' },
    { event: 'boot', time: 1 },
  ])('ignores %j', (data) => {
    expect(readPlayerMessage(data)).toBeNull()
  })
})
