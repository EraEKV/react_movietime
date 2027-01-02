import { useTranslation } from 'react-i18next'
import { createSearchParams } from 'react-router'
import { loginPath } from '../../shared/lib/redirect'
import ButtonLink from '../../shared/ui/ButtonLink/ButtonLink'
import MoodNote from './MoodNote'
import styles from './Mood.module.css'

/**
 * /mood for someone who can't search yet: what it is, and the next step. That is an account
 * (the server answers nobody without one), then the switch in Settings.
 */
export default function MoodInvite({ query, guest }: { query: string; guest: boolean }) {
  const { t } = useTranslation('mood')
  const here = query ? `/mood?${createSearchParams({ q: query })}` : '/mood'
  return (
    <div className={styles.page}>
      <title>{t('pageTitle')}</title>
      <header>
        <h1 className={styles.title}>{t('title')}</h1>
        <p className={styles.subtitle}>{t('subtitle')}</p>
      </header>
      {guest ? (
        <MoodNote title={t('account.title')} body={t('account.body')}>
          <ButtonLink variant="primary" icon="user" to={loginPath(here)}>
            {t('account.action')}
          </ButtonLink>
        </MoodNote>
      ) : (
        <MoodNote title={t('invite.title')} body={t('invite.body')}>
          <ButtonLink
            variant="primary"
            icon="settings"
            to={{
              pathname: '/profile/settings',
              search: query ? `?${createSearchParams({ mood: query })}` : '',
              hash: '#experiments',
            }}
          >
            {t('invite.action')}
          </ButtonLink>
        </MoodNote>
      )}
    </div>
  )
}
