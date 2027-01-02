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

// Movies and series are one catalogue with a switch inside it, lists belong to the library, the
// profile opens from the avatar.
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

/** Header nav (≥ 768px). */
export const MAIN_NAV: NavItem[] = [HOME, CATALOG, LIBRARY, PLANS, PEOPLE]
/** Bottom tab bar (< 768px): plans under the thumb. */
export const TAB_BAR_NAV: NavItem[] = [HOME, CATALOG, PLANS, LIBRARY, PEOPLE]
