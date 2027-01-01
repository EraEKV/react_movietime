import { describe, expect, it } from 'vitest'
import { analyticsPath, analyticsUrl, contentGroup } from './analyticsPath'

describe('analyticsPath', () => {
  it.each([
    ['/', '/'],
    ['/movies/603', '/movies/603'],
    ['/planner/new', '/planner/new'],
    ['/planner/aB3xSecret', '/planner/id'],
    ['/lists/aB3xSecret', '/lists/id'],
    ['/lists/aB3xSecret/edit', '/lists/id/edit'],
    ['/library/movie_603/edit', '/library/id/edit'],
    ['/friends', '/friends'],
    ['/users', '/users'],
    ['/users/uidSecret', '/users/id'],
    ['/friends/uidSecret', '/friends/id'],
    ['/friends/invite/aB3xSecret', '/friends/invite/code'],
    ['/someone@example.com', '/not-found'],
  ])('%s → %s', (from, to) => expect(analyticsPath(from)).toBe(to))
})

it('sends no email, invite or TV code from the query, only campaign tags', () => {
  const url = (path: string, search: string) => analyticsUrl('https://m.test', path, search)
  expect(url('/signup', '?invite=lists/abc&email=dan@example.com')).toBe('https://m.test/signup')
  expect(url('/tv/link', '?code=ABCD2345')).toBe('https://m.test/tv/link')
  expect(url('/', '?utm_source=tg&email=x')).toBe('https://m.test/?utm_source=tg')
})

it('puts pages of one kind together', () => {
  const groups = ['/', '/movies', '/movies/603', '/series/1396', '/planner/aB3xSecret', '/a@b.co']
  expect(groups.map(contentGroup)).toEqual([
    'home',
    'movies',
    'movie page',
    'series page',
    'planner',
    'not-found',
  ])
})
