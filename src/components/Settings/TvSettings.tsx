import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLinkedTv } from '../../hooks/useLinkedTv'
import Banner from '../../shared/ui/Banner/Banner'
import Button from '../../shared/ui/Button/Button'
import ButtonLink from '../../shared/ui/ButtonLink/ButtonLink'
import { offlineMessage } from '../../utils/listErrors'
import { formatTvCode } from '../../utils/tv'
import styles from '../../pages/SettingsPage.module.css'

/** The TV linked to the account, or how to link one. */
export default function TvSettings() {
  const { t } = useTranslation('tv', { keyPrefix: 'settings' })
  const { status, tv } = useLinkedTv()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (status === 'loading') return null

  async function unlink(code: string) {
    if (!navigator.onLine) return setError(offlineMessage())
    setBusy(true)
    setError(null)
    try {
      await (await import('../../services/tvService')).unlinkTv(code)
    } catch {
      setError(t('failed'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={styles.field}>
      <p className={styles.note}>
        {tv
          ? t('linked', { code: formatTvCode(tv.code) })
          : t('intro', { address: `${window.location.host}/tv` })}
      </p>
      <div className={styles.actions}>
        {tv ? (
          <Button loading={busy} onClick={() => void unlink(tv.code)}>
            {t('unlink')}
          </Button>
        ) : (
          <ButtonLink to="/tv/link" icon="tv">
            {t('link')}
          </ButtonLink>
        )}
      </div>
      {(error || status === 'error') && (
        <Banner tone="warning" icon="alert">
          {error ?? t('failed')}
        </Banner>
      )}
    </div>
  )
}
