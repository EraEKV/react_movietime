import { useTranslation } from 'react-i18next'
import { useAuth } from '../../hooks/useAuth'
import { useTheme } from '../../hooks/useTheme'
import { LANGUAGES } from '../../shared/i18n/languages'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { languageChanged, selectLanguage } from '../../store/preferencesSlice'
import { buttonClass } from '../../shared/ui/Button/variants'
import Icon from '../../shared/ui/Icon/Icon'
import Menu, { type MenuItem } from '../../shared/ui/Menu/Menu'

/**
 * The phone's menu button: every place that has no tab of its own in the bottom bar. Guests
 * also get the theme and the language here; signed-in users have them in Settings.
 */
export default function MoreMenu() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const dispatch = useAppDispatch()
  const language = useAppSelector(selectLanguage)

  const about: MenuItem = { label: t('nav.about'), icon: 'info', to: '/about' }
  const mood: MenuItem = { label: t('nav.mood'), icon: 'text', to: '/mood' }
  const items: MenuItem[] = user
    ? [
        mood,
        { label: t('nav.lists'), icon: 'list', to: '/lists' },
        { label: t('nav.friends'), icon: 'users', to: '/friends' },
        { label: t('nav.users'), icon: 'globe', to: '/users' },
        { label: t('nav.dashboard'), icon: 'chart', to: '/dashboard' },
        { label: t('nav.settings'), icon: 'settings', to: '/profile/settings' },
        { kind: 'divider' },
        about,
      ]
    : [
        mood,
        { label: t('nav.dashboard'), icon: 'chart', to: '/dashboard' },
        about,
        { kind: 'divider' },
        {
          label: t(theme === 'dark' ? 'header.toLight' : 'header.toDark'),
          icon: theme === 'dark' ? 'sun' : 'moon',
          onSelect: toggleTheme,
        },
        { kind: 'divider' },
        ...LANGUAGES.map((item) => ({
          label: item.label,
          checked: item.value === language,
          onSelect: () => dispatch(languageChanged(item.value)),
        })),
      ]

  return (
    <Menu
      label={t('nav.more')}
      align="right"
      triggerClassName={buttonClass('ghost', 'md', { iconOnly: true })}
      trigger={<Icon name="menu" size={20} />}
      items={items}
    />
  )
}
