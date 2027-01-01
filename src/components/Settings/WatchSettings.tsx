import { useTranslation } from 'react-i18next'
import { useWatchSettings } from '../../hooks/useWatchSettings'
import styles from '../../pages/SettingsPage.module.css'
import Switch from '../../shared/ui/Switch/Switch'
import { saveWatchSettings } from '../../storage/watchSettingsStorage'

/** How episodes are shown and what is asked after one; kept on this device. */
export default function WatchSettings() {
  const { t } = useTranslation('profile', { keyPrefix: 'settings.watching' })
  const { rateEpisodes, hideSpoilers } = useWatchSettings()
  return (
    <div className={styles.field}>
      <Switch
        label={t('rate')}
        description={t('rateNote')}
        checked={rateEpisodes}
        onChange={(on) => saveWatchSettings({ rateEpisodes: on })}
      />
      <Switch
        label={t('spoilers')}
        description={t('spoilersNote')}
        checked={hideSpoilers}
        onChange={(on) => saveWatchSettings({ hideSpoilers: on })}
      />
    </div>
  )
}
