import { useLayoutEffect, useRef } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router'
import TvTitle, { type TvView } from '../components/Tv/TvTitle'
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
  // `catalog` has the words of the picker: asked for here, so opening it doesn't wait for them.
  const { t } = useTranslation(['tv', 'catalog'])
  const { code, linked, now, failed } = useTvReceiver()
  const navigate = useNavigate()
  const view = (useLocation().state as { view?: TvView } | null)?.view
  const shown = useRef<number | null>(null)
  useWakeLock()

  const open = (next: TvView, replace = false) =>
    void navigate('/tv', { state: { view: next }, replace })

  // Something new from the phone: the player at once, with the picker behind it for Back.
  // Before paint, so the waiting screen isn't seen in between.
  const sentAt = now?.sentAt ?? null
  useLayoutEffect(() => {
    if (sentAt === null || shown.current === sentAt) return
    const reloaded = shown.current === null && view !== undefined
    shown.current = sentAt
    if (reloaded) return
    if (!view) open('pick')
    open('play', view === 'play' || view === 'voice')
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new title does this
  }, [sentAt])

  if (now && view) {
    return (
      <main id="main" className={styles.player}>
        <title>{now.title}</title>
        <TvTitle
          key={now.sentAt}
          code={code}
          now={now}
          view={view}
          onView={open}
          onBack={() => void navigate(-1)}
        />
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
