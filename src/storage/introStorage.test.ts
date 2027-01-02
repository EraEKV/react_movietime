import { beforeEach, expect, it } from 'vitest'
import { isIntroDue, markIntroSeen, prepareIntro } from './introStorage'

beforeEach(() => localStorage.clear())

it('is due on the very first visit, and only until it has been seen', () => {
  prepareIntro()
  expect(isIntroDue()).toBe(true)
  // Another visit before it was seen, with things saved meanwhile.
  localStorage.setItem('movietime.home.v1', '{}')
  prepareIntro()
  expect(isIntroDue()).toBe(true)
  markIntroSeen()
  prepareIntro()
  expect(isIntroDue()).toBe(false)
})

it('is not for somebody who was here before it existed', () => {
  localStorage.setItem('movietime.library.v1', '[]')
  prepareIntro()
  expect(isIntroDue()).toBe(false)
})
