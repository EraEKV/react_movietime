import { useTranslation } from 'react-i18next'
import { NavLink, useLocation } from 'react-router'
import styles from './AuthLayout.module.css'

/** Signing in and signing up as two halves of one switch. Keeps ?redirect= between them. */
export default function AuthModes() {
  const { t } = useTranslation('auth')
  const { search } = useLocation()
  return (
    <nav className={styles.modes} aria-label={t('seat.mode')}>
      <NavLink to={`/login${search}`} replace>
        {t('login.submit')}
      </NavLink>
      <NavLink to={`/signup${search}`} replace>
        {t('login.create')}
      </NavLink>
    </nav>
  )
}
