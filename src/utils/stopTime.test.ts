import { describe, expect, it } from 'vitest'
import type { LibraryEntry } from '../types/library'
import { applyChanges } from './library'
import { formatStopTime, parseStopTime } from './stopTime'

describe('parseStopTime', () => {
  it('reads h:mm, plain minutes and h:mm:ss', () => {
    expect(parseStopTime('1:23')).toBe(83)
    expect(parseStopTime(' 45 ')).toBe(45)
    expect(parseStopTime('1:23:40')).toBe(83)
    expect(parseStopTime('0:05')).toBe(5)
  })

  it('rejects what is not a time', () => {
    expect(parseStopTime('')).toBeNull()
    expect(parseStopTime('0')).toBeNull()
    expect(parseStopTime('1:75')).toBeNull()
    expect(parseStopTime('abc')).toBeNull()
    expect(parseStopTime('2000')).toBeNull()
  })
})

describe('formatStopTime', () => {
  it('pads minutes', () => {
    expect(formatStopTime(83)).toBe('1:23')
    expect(formatStopTime(45)).toBe('0:45')
    expect(formatStopTime(120)).toBe('2:00')
  })
})

describe('applyChanges and stoppedAt', () => {
  const entry = { status: 'watching', stoppedAt: 83, completedAt: null } as LibraryEntry
  const now = '2026-12-05T10:00:00.000Z'

  it('keeps, sets and clears the time', () => {
    expect(applyChanges(entry, { score: 8 }, now).stoppedAt).toBe(83)
    expect(applyChanges(entry, { stoppedAt: 90 }, now).stoppedAt).toBe(90)
    expect(applyChanges(entry, { stoppedAt: null }, now).stoppedAt).toBeNull()
  })

  it('forgets the time once the title is completed', () => {
    const done = applyChanges(entry, { status: 'completed' }, now)
    expect(done.stoppedAt).toBeNull()
    expect(done.completedAt).toBe(now)
  })
})
