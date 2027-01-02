// What Google Analytics is told about an address. Ours carry things that are nobody else's
// business: a friend's email (/signup?email=), a TV code (/tv/link?code=), a friend's invite code, the id of a room, and the ids of
// lists and plans, which are all it takes to open a shared one. So only known routes get through, ids
// that work as keys are cut, and of the query only the campaign tags (utm_*) stay.

const PUBLIC = /^\/(movies|series|person|collection)\/\d+$/
const PLAIN = new Set([
  '/',
  '/about',
  '/mood',
  '/catalog',
  '/movies',
  '/series',
  '/library',
  '/lists',
  '/lists/new',
  '/planner',
  '/planner/new',
  '/friends',
  '/users',
  '/dashboard',
  '/notifications',
  '/profile',
  '/profile/settings',
  '/login',
  '/signup',
  '/verify-email',
  '/tv',
  '/tvbeta',
  '/tv-beta',
  '/welcome',
  '/tv/link',
  '/offline',
])

export function analyticsPath(pathname: string): string {
  const path = pathname.replace(/\/+$/, '') || '/'
  if (PLAIN.has(path) || PUBLIC.test(path)) return path
  if (/^\/(lists|planner)\/[^/]+$/.test(path)) return path.replace(/[^/]+$/, 'id')
  if (/^\/lists\/[^/]+\/edit$/.test(path)) return '/lists/id/edit'
  if (/^\/library\/[^/]+\/edit$/.test(path)) return '/library/id/edit'
  if (/^\/friends\/[^/]+$/.test(path)) return '/friends/id'
  if (/^\/users\/[^/]+$/.test(path)) return '/users/id'
  if (/^\/room\/[^/]+$/.test(path)) return '/room/id'
  if (/^\/friends\/invite\/[^/]+$/.test(path)) return '/friends/invite/code'
  return '/not-found'
}

export function analyticsUrl(origin: string, pathname: string, search: string): string {
  const tags = [...new URLSearchParams(search)].filter(([name]) => name.startsWith('utm_'))
  const query = new URLSearchParams(tags).toString()
  return origin + analyticsPath(pathname) + (query && `?${query}`)
}

/** The part of the site a page belongs to: "/movies" is a catalogue, "/movies/603" a movie. */
export function contentGroup(pathname: string): string {
  const path = analyticsPath(pathname)
  const title = /^\/(movies|series)\/\d+$/.exec(path)?.[1]
  if (title) return title === 'movies' ? 'movie page' : 'series page'
  return path.split('/')[1] || 'home'
}
