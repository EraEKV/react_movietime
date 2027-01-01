import { afterEach, expect, it } from 'vitest'
import { loadPlayerChoice, PLAYER_KEY, savePlayerChoice } from './playerStorage'

afterEach(() => localStorage.clear())

it('remembers the last player and translation', () => {
  expect(loadPlayerChoice()).toBeNull()
  savePlayerChoice({ number: 2, translation: 'Studio A' })
  expect(loadPlayerChoice()).toEqual({ number: 2, translation: 'Studio A' })
})

it.each(['{', '5', '{"number":"3"}'])('ignores a damaged value: %s', (value) => {
  localStorage.setItem(PLAYER_KEY, value)
  expect(loadPlayerChoice()).toBeNull()
})
