import { useTranslation } from 'react-i18next'
import { createSearchParams } from 'react-router'
import ButtonLink from '../../shared/ui/ButtonLink/ButtonLink'
import MoodNote from './MoodNote'
import styles from './Mood.module.css'

/** /mood for someone who hasn't turned it on: what it is, and the way to the switch. */
export default function MoodInvite({ query }: { query: string }) {
  const { t } = useTranslation('mood')
  return (
    <div className={styles.page}>
      <title>{t('pageTitle')}</title>
      <header>
        <h1 className={styles.title}>{t('title')}</h1>
        <p className={styles.subtitle}>{t('subtitle')}</p>
      </header>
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
    </div>
  )
}
