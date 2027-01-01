import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { KinopoiskSearch } from '../../hooks/useKinopoiskSearch'
import { useLinkedTv } from '../../hooks/useLinkedTv'
import { track } from '../../services/analytics'
import { useTimedState } from '../../shared/hooks/useTimedState'
import type { TvRequest } from '../../services/tvService'
import Button from '../../shared/ui/Button/Button'
import type { ButtonSize } from '../../shared/ui/Button/variants'
import Toast from '../../shared/ui/Toast/Toast'
import type { LibraryMedia } from '../../types/library'
import { mediaKey } from '../../utils/media'

interface WatchOnTvButtonProps {
  kp: KinopoiskSearch
  media: LibraryMedia
  /** What was chosen on the page: the episode, the player and the voice-over. */
  request?: Pick<TvRequest, 'episode' | 'player' | 'translation'>
  size?: ButtonSize
  disabled?: boolean
}

/** "Watch on TV": opens the title on the linked TV. Hidden until a TV is linked (Settings). */
export default function WatchOnTvButton({
  kp,
  media,
  request,
  size,
  disabled,
}: WatchOnTvButtonProps) {
  const { t } = useTranslation('tv', { keyPrefix: 'button' })
  const { tv } = useLinkedTv()
  const [busy, setBusy] = useState(false)
  const [result, showResult] = useTimedState<'sent' | 'failed'>(5000)

  if (!tv) return null

  async function send(code: string) {
    // Offline the title would wait in a queue and start on the TV hours later.
    if (!navigator.onLine) return showResult('failed')
    setBusy(true)
    try {
      const kpId = await kp.find()
      // Unknown title: `find` has opened the field for typing the id in.
      if (!kpId) return
      const { sendToTv } = await import('../../services/tvService')
      const key = mediaKey(media.mediaType, media.tmdbId)
      await sendToTv(code, {
        mediaKey: key,
        title: media.title,
        kpId,
        ...request,
      })
      showResult('sent')
      track('watch_on_tv', { content_id: key })
    } catch {
      showResult('failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Button
        icon="tv"
        size={size}
        loading={busy}
        disabled={disabled}
        onClick={() => void send(tv.code)}
      >
        {t('label')}
      </Button>
      {result && <Toast icon={result === 'sent' ? 'check' : 'alert'}>{t(result)}</Toast>}
    </>
  )
}
