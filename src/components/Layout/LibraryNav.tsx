import { useTranslation } from 'react-i18next'
import { NavLink } from 'react-router'
import { useNewDesign } from '../../shared/hooks/useNewDesign'
import styles from './ProfileLayout.module.css'

/** The new design has one Library in the menu: this switches between its two pages. */
export default function LibraryNav() {
  const { t } = useTranslation()
  if (!useNewDesign()) return null
  return (
    <nav className={styles.nav} aria-label={t('nav.library')}>
      <NavLink to="/library" className={styles.link}>
        {t('nav.statuses')}
      </NavLink>
      <NavLink to="/lists" end className={styles.link}>
        {t('nav.lists')}
      </NavLink>
    </nav>
  )
}
