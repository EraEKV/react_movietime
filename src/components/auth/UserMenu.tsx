import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router'
import { useAuth } from '../../hooks/useAuth'
import { useAppSelector } from '../../store/hooks'
import { selectAvatar } from '../../store/authSlice'
import { useNewDesign } from '../../shared/hooks/useNewDesign'
import { loginPath } from '../../shared/lib/redirect'
import Avatar from '../../shared/ui/Avatar/Avatar'
import ButtonLink from '../../shared/ui/ButtonLink/ButtonLink'
import Menu from '../../shared/ui/Menu/Menu'
import styles from './UserMenu.module.css'

/** Header corner: avatar menu for a signed-in user, "Sign in" for a guest. */
export default function UserMenu() {
  const { t } = useTranslation()
  const { user, status, signOut } = useAuth()
  const avatar = useAppSelector(selectAvatar)
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const newDesign = useNewDesign()

  // Nothing while the session is being restored: avoids a "Sign in" flash for signed-in users.
  if (status === 'loading') return <span className={styles.placeholder} aria-hidden="true" />

  if (!user) {
    return (
      <ButtonLink to={loginPath(pathname + search)} variant="primary">
        {t('auth.signIn')}
      </ButtonLink>
    )
  }

  const name = user.displayName || user.email || t('auth.account')

  function handleSignOut() {
    // Leave first: on a protected page the guard would otherwise send us to /login.
    navigate('/')
    void signOut()
  }

  return (
    <Menu
      label={t('auth.accountOf', { name })}
      triggerClassName={styles.trigger}
      trigger={<Avatar name={name} photoUrl={user.photoURL} avatar={avatar} size={32} />}
      align="right"
      header={
        <>
          <p className={styles.name}>{name}</p>
          {user.email && <p className={styles.email}>{user.email}</p>}
        </>
      }
      items={[
        { label: t('nav.profile'), icon: 'user', to: '/profile' },
        // In the new design Friends is a section of the menu, and phones have no other place for About.
        ...(newDesign ? [] : [{ label: t('nav.friends'), icon: 'users', to: '/friends' } as const]),
        { label: t('nav.dashboard'), icon: 'chart', to: '/dashboard' },
        { label: t('nav.settings'), icon: 'settings', to: '/profile/settings' },
        ...(newDesign ? [{ label: t('nav.about'), icon: 'info', to: '/about' } as const] : []),
        { kind: 'divider' },
        { label: t('auth.signOut'), icon: 'logout', danger: true, onSelect: handleSignOut },
      ]}
    />
  )
}
