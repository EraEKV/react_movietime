import { act, renderHook } from '@testing-library/react'
import { expect, it } from 'vitest'
import { useSearchOnTop } from './useSearchOnTop'

function resize(width: number, height: number) {
  Object.assign(window, { innerWidth: width, innerHeight: height })
  act(() => void window.dispatchEvent(new Event('resize')))
}

it('goes up only when everything fits, and follows the window on a computer', () => {
  resize(1440, 900)
  const { result } = renderHook(() => useSearchOnTop())
  expect(result.current).toBe(true)
  resize(1440, 650)
  expect(result.current).toBe(false)
})

it('stays where it is when the keyboard of a phone opens', () => {
  resize(390, 844)
  const { result } = renderHook(() => useSearchOnTop())
  resize(390, 500)
  expect(result.current).toBe(true)
  resize(844, 390)
  expect(result.current).toBe(false)
})
