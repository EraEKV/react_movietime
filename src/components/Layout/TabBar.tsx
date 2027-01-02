import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import { useNewDesign } from '../../shared/hooks/useNewDesign'
import Icon from '../../shared/ui/Icon/Icon'
import styles from './Layout.module.css'
import { isNavItemActive, NEW_TAB_BAR_NAV, TAB_BAR_NAV } from './navigation'

/** Bottom navigation on phones (< 768px). */
export default function TabBar() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const items = useNewDesign() ? NEW_TAB_BAR_NAV : TAB_BAR_NAV
  return (
    <nav className={styles.tabBar} aria-label={t('nav.main')}>
      {items.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          aria-current={isNavItemActive(item, pathname) ? 'page' : undefined}
          className={styles.tab}
        >
          <Icon name={item.icon} size={22} />
          {t(item.label)}
        </Link>
      ))}
    </nav>
  )
}
