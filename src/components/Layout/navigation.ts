import type { IconName } from '../../shared/ui/Icon/icons'

export interface NavItem {
  to: string
  /** Key in the common dictionary; the components translate it, so it follows the language. */
  label: `nav.${'home' | 'movies' | 'series' | 'library' | 'lists' | 'planner' | 'discover' | 'profile' | 'catalog' | 'people'}`
  icon: IconName
  /** Other path prefixes that belong to this section (a series page is part of "Series"). */
  alsoActiveOn?: string[]
}

/** "/" matches only itself; other items match their own subtree and the listed prefixes. */
export function isNavItemActive(item: NavItem, pathname: string): boolean {
  const prefixes = [item.to, ...(item.alsoActiveOn ?? [])].filter((p) => p !== '/')
  return (
    pathname === item.to || prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`))
  )
}

// Header nav (≥ 768px). Profile and Dashboard live in the avatar menu there.
export const MAIN_NAV: NavItem[] = [
  { to: '/', label: 'nav.home', icon: 'home' },
  { to: '/movies', label: 'nav.movies', icon: 'film' },
  { to: '/series', label: 'nav.series', icon: 'tv' },
  { to: '/library', label: 'nav.library', icon: 'bookmark' },
  { to: '/lists', label: 'nav.lists', icon: 'list' },
  { to: '/planner', label: 'nav.planner', icon: 'calendar' },
]

// Bottom tab bar (< 768px): five sections, so related routes share one tab.
export const TAB_BAR_NAV: NavItem[] = [
  { to: '/', label: 'nav.home', icon: 'home' },
  { to: '/series', label: 'nav.discover', icon: 'compass', alsoActiveOn: ['/movies'] },
  { to: '/planner', label: 'nav.planner', icon: 'calendar' },
  { to: '/library', label: 'nav.library', icon: 'bookmark', alsoActiveOn: ['/lists'] },
  {
    to: '/profile',
    label: 'nav.profile',
    icon: 'user',
    alsoActiveOn: ['/dashboard', '/friends', '/users'],
  },
]

/* The new design: the same five sections everywhere. Movies and series are one catalogue with a
   switch inside it, lists belong to the library, the profile opens from the avatar. */
const HOME: NavItem = { to: '/', label: 'nav.home', icon: 'home' }
const CATALOG: NavItem = {
  to: '/catalog',
  label: 'nav.catalog',
  icon: 'compass',
  alsoActiveOn: ['/movies', '/series', '/collection', '/person'],
}
const LIBRARY: NavItem = {
  to: '/library',
  label: 'nav.library',
  icon: 'shelf',
  alsoActiveOn: ['/lists'],
}
const PLANS: NavItem = { to: '/planner', label: 'nav.planner', icon: 'calendar' }
const PEOPLE: NavItem = {
  to: '/friends',
  label: 'nav.people',
  icon: 'users',
  alsoActiveOn: ['/users'],
}

export const NEW_MAIN_NAV: NavItem[] = [HOME, CATALOG, LIBRARY, PLANS, PEOPLE]
export const NEW_TAB_BAR_NAV: NavItem[] = [HOME, CATALOG, PLANS, LIBRARY, PEOPLE]
