import { useTranslation } from 'react-i18next'
import { NavLink } from 'react-router'
import styles from './ProfileLayout.module.css'

const LINKS: {
  to: string
  label: `common:nav.${'profile' | 'settings' | 'dashboard'}`
  end: boolean
}[] = [
  // `end`: "Profile" is active only on /profile itself, not on /profile/settings.
  { to: '/profile', label: 'common:nav.profile', end: true },
  { to: '/profile/settings', label: 'common:nav.settings', end: false },
  // The avatar menu has it too, but phones don't show that menu.
  { to: '/dashboard', label: 'common:nav.dashboard', end: false },
]

/** The pages of the account. People are a section of their own. */
export default function ProfileNav() {
  const { t } = useTranslation(['profile', 'common'])
  return (
    <nav className={styles.nav} aria-label={t('accountNav')}>
      {LINKS.map((link) => (
        // NavLink sets aria-current="page" on the active link; CSS styles that attribute.
        <NavLink key={link.to} to={link.to} end={link.end} className={styles.link}>
          {t(link.label)}
        </NavLink>
      ))}
    </nav>
  )
}
