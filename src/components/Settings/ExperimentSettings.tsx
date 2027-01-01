import { useTranslation } from 'react-i18next'
import { createSearchParams, useSearchParams } from 'react-router'
import { useExperiment } from '../../hooks/useExperiment'
import styles from '../../pages/SettingsPage.module.css'
import ButtonLink from '../../shared/ui/ButtonLink/ButtonLink'
import Switch from '../../shared/ui/Switch/Switch'
import { setExperiment } from '../../storage/experimentsStorage'

/** Features that are still being tried out. Turning one on is the consent to what it says. */
export default function ExperimentSettings() {
  const { t } = useTranslation('profile', { keyPrefix: 'settings.experiments' })
  const mood = useExperiment('mood')
  // What was being searched when /mood sent them here.
  const [params] = useSearchParams()
  const wish = params.get('mood')

  return (
    <div className={styles.field}>
      <Switch
        label={t('mood')}
        description={t('moodNote')}
        checked={mood}
        onChange={(on) => setExperiment('mood', on)}
      />
      {mood && (
        <div className={styles.actions}>
          <ButtonLink
            to={{ pathname: '/mood', search: wish ? `?${createSearchParams({ q: wish })}` : '' }}
            icon="arrow-right"
          >
            {t('moodOpen')}
          </ButtonLink>
        </div>
      )}
    </div>
  )
}
