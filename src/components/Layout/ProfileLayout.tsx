import { useTranslation } from 'react-i18next'
import { NavLink, Outlet, useLocation } from 'react-router'
import { useNewDesign } from '../../shared/hooks/useNewDesign'
import styles from './ProfileLayout.module.css'

const LINKS: {
  to: string
  label: `common:nav.${'profile' | 'friends' | 'users' | 'settings' | 'dashboard'}`
  end: boolean
}[] = [
  // `end`: "Profile" is active only on /profile itself, not on /profile/settings.
  { to: '/profile', label: 'common:nav.profile', end: true },
  { to: '/friends', label: 'common:nav.friends', end: false },
  { to: '/users', label: 'common:nav.users', end: false },
  { to: '/profile/settings', label: 'common:nav.settings', end: false },
  // The avatar menu has it too, but phones don't show that menu.
  { to: '/dashboard', label: 'common:nav.dashboard', end: false },
]

/** Nested layout for /profile/*: a sub-navigation above the child page. */
export default function ProfileLayout() {
  const { t } = useTranslation(['profile', 'common'])
  const newDesign = useNewDesign()
  const { pathname } = useLocation()
  // In the new design people are a section of their own, apart from the account.
  const isPeople = (path: string) => path === '/friends' || path === '/users'
  const links = newDesign ? LINKS.filter((link) => !isPeople(link.to)) : LINKS
  return (
    <div className={styles.layout}>
      {/* People are one page in the new design: nothing to switch. */}
      {!(newDesign && isPeople(pathname.replace(/\/$/, ''))) && (
        <nav className={styles.nav} aria-label={t('accountNav')}>
          {links.map((link) => (
            // NavLink sets aria-current="page" on the active link; CSS styles that attribute.
            <NavLink key={link.to} to={link.to} end={link.end} className={styles.link}>
              {t(link.label)}
            </NavLink>
          ))}
        </nav>
      )}
      <Outlet />
    </div>
  )
}
