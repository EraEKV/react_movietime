import { useTranslation } from 'react-i18next'
import { createSearchParams } from 'react-router'
import { loginPath } from '../../shared/lib/redirect'
import ButtonLink from '../../shared/ui/ButtonLink/ButtonLink'
import MoodNote from './MoodNote'
import styles from './Mood.module.css'

/** /mood for a guest: what it is, and the way to an account. The server answers nobody without one. */
export default function MoodInvite({ query }: { query: string }) {
  const { t } = useTranslation('mood')
  const here = query ? `/mood?${createSearchParams({ q: query })}` : '/mood'
  return (
    <div className={styles.page}>
      <title>{t('pageTitle')}</title>
      <header>
        <h1 className={styles.title}>{t('title')}</h1>
        <p className={styles.subtitle}>{t('subtitle')}</p>
      </header>
      <MoodNote title={t('account.title')} body={t('account.body')}>
        <ButtonLink variant="primary" icon="user" to={loginPath(here)}>
          {t('account.action')}
        </ButtonLink>
      </MoodNote>
    </div>
  )
}
