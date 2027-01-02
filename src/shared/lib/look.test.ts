import { afterEach, expect, it, vi } from 'vitest'
import { isLookOn, LOOK_KEY, LOOKS, setLook, watchLook } from './look'

afterEach(() => LOOKS.forEach((look) => setLook(look, true)))

it('marks only what is turned off, and keeps it for the next visit', () => {
  const listener = vi.fn()
  const stop = watchLook(listener)
  setLook('glass', false)
  setLook('grain', false)
  expect(document.documentElement.dataset.plain).toBe('glass grain')
  expect(localStorage.getItem(LOOK_KEY)).toBe('glass grain')
  expect(isLookOn('tint')).toBe(true)
  setLook('glass', true)
  setLook('grain', true)
  expect(document.documentElement.dataset.plain).toBeUndefined()
  expect(localStorage.getItem(LOOK_KEY)).toBeNull()
  expect(listener).toHaveBeenCalledTimes(4)
  stop()
})
