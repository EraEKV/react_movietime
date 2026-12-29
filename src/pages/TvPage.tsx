import { QRCodeSVG } from 'qrcode.react'
import { useTranslation } from 'react-i18next'
import IframePlayer from '../components/IframePlayer/IframePlayer'
import { useTvReceiver } from '../hooks/useTvReceiver'
import { useWakeLock } from '../hooks/useWakeLock'
import Icon from '../shared/ui/Icon/Icon'
import { LogoMark } from '../shared/ui/Logo/Logo'
import { formatTvCode, tvLinkUrl } from '../utils/tv'
import styles from './TvPage.module.css'

/**
 * /tv, opened once in the TV's browser. No header and no sign-in: a code to link the TV, then
 * a waiting screen, then the player over the whole page with whatever the phone sends.
 */
export default function TvPage() {
  const { t } = useTranslation('tv')
  const { code, linked, now, failed } = useTvReceiver()
  useWakeLock()

  if (now) {
    return (
      <main id="main" className={styles.player}>
        <title>{now.title}</title>
        <IframePlayer key={now.sentAt} kpId={now.kpId} title={now.title} fullPage />
      </main>
    )
  }

  return (
    <main id="main" className={styles.page}>
      <title>{t('pageTitle')}</title>
      <div className={styles.brand}>
        <LogoMark size={56} />
        <span>movietime</span>
      </div>

      {linked ? (
        <div className={styles.ready} role="status">
          <Icon name="tv" size={96} />
          <h1 className={styles.title}>{t('ready.title')}</h1>
          <p className={styles.text}>{t('ready.body')}</p>
        </div>
      ) : (
        <div className={styles.link}>
          <QRCodeSVG
            value={tvLinkUrl(window.location.origin, code)}
            title={t('link.qr')}
            size={320}
            level="M"
            marginSize={4}
            className={styles.qr}
          />
          <div className={styles.steps}>
            <h1 className={styles.title}>{t('link.title')}</h1>
            <p className={styles.text}>{t('link.scan')}</p>
            <p className={styles.text}>{t('link.type')}</p>
            <p className={styles.code}>{formatTvCode(code)}</p>
          </div>
        </div>
      )}

      {failed && (
        <p className={styles.text} role="alert">
          {t('failed')}
        </p>
      )}
    </main>
  )
}
