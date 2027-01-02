import { useTranslation } from 'react-i18next'
import { lazy, Suspense, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { useNewDesign } from '../../shared/hooks/useNewDesign'
import { cx } from '../../shared/lib/cx'
import { useAuth } from '../../hooks/useAuth'
import { loadHomeShape } from '../../storage/homeShapeStorage'
import { useTheme } from '../../hooks/useTheme'
import UserMenu from '../auth/UserMenu'
import { buttonClass } from '../../shared/ui/Button/variants'
import Icon from '../../shared/ui/Icon/Icon'
import IconButton from '../../shared/ui/IconButton/IconButton'
import Logo from '../../shared/ui/Logo/Logo'
import HeaderSearch, { HeaderSearchOverlay } from './HeaderSearch'
import OfflinePill from '../Pwa/OfflinePill'
import LanguageMenu from './LanguageMenu'
import styles from './Layout.module.css'
import MoreMenu from './MoreMenu'
import { useOffCover } from './useOffCover'
import { isNavItemActive, MAIN_NAV, NEW_MAIN_NAV } from './navigation'

// Separate chunk: the planner hooks and Firestore aren't part of the first paint.
const TonightChip = lazy(() => import('./TonightChip'))
const NotificationBell = lazy(() => import('../Notifications/NotificationBell'))

/** From 768px: logo, main nav (icons only below 1024), search, theme, account. Below: compact bar, nav moves to the TabBar and the rest to MoreMenu. */
export default function Header() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const { theme, toggleTheme } = useTheme()
  const newDesign = useNewDesign()
  const offCover = useOffCover()
  const nextTheme = theme === 'dark' ? 'light' : 'dark'
  const { user, status } = useAuth()
  // Signed in (or still being restored): the account lives in the Profile tab on phones.
  const compact = Boolean(user) || status === 'loading'
  // The bell arrives after the session and its own chunk: its room is kept, so the buttons
  // next to it don't move under the finger.
  const [last] = useState(loadHomeShape)
  const expectBell = status === 'loading' && last.signedIn === true
  const bellRoom = <span className={styles.bellRoom} aria-hidden="true" />
  const [searchOpen, setSearchOpen] = useState(false)
  const searchButton = useRef<HTMLButtonElement>(null)

  function closeSearch() {
    setSearchOpen(false)
    searchButton.current?.focus()
  }

  return (
    <header className={styles.header} data-app-header data-off-cover={offCover || undefined}>
      <div className={styles.headerInner}>
        <Logo />

        <nav className={styles.nav} aria-label={t('nav.main')}>
          {(newDesign ? NEW_MAIN_NAV : MAIN_NAV).map((item) => (
            // aria-current="page" marks the current section; CSS styles that attribute.
            <Link
              key={item.to}
              to={item.to}
              aria-current={isNavItemActive(item, pathname) ? 'page' : undefined}
              className={styles.navLink}
            >
              <Icon name={item.icon} size={20} className={styles.navIcon} />
              <span className={styles.navLabel}>{t(item.label)}</span>
            </Link>
          ))}
        </nav>

        <div className={cx(styles.tools, compact && styles.compactTools)}>
          <OfflinePill />
          {user && (
            <Suspense fallback={null}>
              <TonightChip />
            </Suspense>
          )}
          <HeaderSearch />
          {/* Below 1180px: opens the search over the header (the inline field needs the room). */}
          <button
            ref={searchButton}
            type="button"
            className={buttonClass('ghost', 'md', { iconOnly: true, className: styles.mobileOnly })}
            aria-label={t('header.search')}
            aria-expanded={searchOpen}
            onClick={() => setSearchOpen(true)}
          >
            <Icon name="search" size={20} />
          </button>
          <span className={styles.wide}>
            <IconButton
              icon={theme === 'dark' ? 'sun' : 'moon'}
              label={t(nextTheme === 'dark' ? 'header.toDark' : 'header.toLight')}
              onClick={toggleTheme}
            />
            <LanguageMenu />
          </span>
          {/* Unverified emails get nothing: the rules answer them with permission-denied. */}
          {expectBell && !user && bellRoom}
          {user?.emailVerified && (
            <Suspense fallback={bellRoom}>
              <NotificationBell />
            </Suspense>
          )}
          <span className={styles.account}>
            <UserMenu />
          </span>
          <span className={styles.more}>
            <MoreMenu />
          </span>
        </div>
      </div>
      {searchOpen && <HeaderSearchOverlay onClose={closeSearch} />}
    </header>
  )
}
