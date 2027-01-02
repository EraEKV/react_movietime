import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { createSearchParams, useSearchParams } from 'react-router'
import { useExperiment } from '../../hooks/useExperiment'
import ButtonLink from '../../shared/ui/ButtonLink/ButtonLink'
import Icon from '../../shared/ui/Icon/Icon'
import type { IconName } from '../../shared/ui/Icon/icons'
import Switch from '../../shared/ui/Switch/Switch'
import { setExperiment, type Experiment } from '../../storage/experimentsStorage'
import styles from './Experiments.module.css'

/**
 * Features that are still being tried out, one switch for each. Turning one on is the consent to
 * what its text says. Looks unlike the other cards of Settings on purpose: it is an invitation.
 */
export default function ExperimentSettings() {
  const { t } = useTranslation('profile', { keyPrefix: 'settings.experiments' })
  // What was being searched when /mood sent them here.
  const [params] = useSearchParams()
  const wish = params.get('mood')

  return (
    <section id="experiments" className={styles.section} aria-labelledby="experiments-title">
      <header className={styles.head}>
        <span className={styles.mark} aria-hidden="true">
          <Icon name="flask" size={24} />
        </span>
        <div className={styles.headText}>
          <div className={styles.titleRow}>
            <h2 id="experiments-title" className={styles.title}>
              {t('title')}
            </h2>
            <span className={styles.beta}>Beta testing</span>
          </div>
          <p className={styles.note}>{t('note')}</p>
        </div>
      </header>
      <ul className={styles.list}>
        <Feature name="together" icon="users" label={t('together')} note={t('togetherNote')}>
          <ButtonLink to="/series" icon="arrow-right">
            {t('togetherOpen')}
          </ButtonLink>
        </Feature>
        <Feature name="mood" icon="text" label={t('mood')} note={t('moodNote')}>
          <ButtonLink
            to={{ pathname: '/mood', search: wish ? `?${createSearchParams({ q: wish })}` : '' }}
            icon="arrow-right"
          >
            {t('moodOpen')}
          </ButtonLink>
        </Feature>
      </ul>
    </section>
  )
}

function Feature({
  name,
  icon,
  label,
  note,
  children,
}: {
  name: Experiment
  icon: IconName
  label: string
  note: string
  /** Where to try it, shown once it is on. */
  children: ReactNode
}) {
  const on = useExperiment(name)
  return (
    <li className={styles.feature}>
      <Icon name={icon} size={20} className={styles.icon} />
      <div className={styles.body}>
        <Switch
          className={styles.switch}
          label={label}
          description={note}
          checked={on}
          onChange={(next) => setExperiment(name, next)}
        />
        {on && <div className={styles.open}>{children}</div>}
      </div>
    </li>
  )
}
