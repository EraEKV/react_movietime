import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { KinopoiskSearch } from '../../hooks/useKinopoiskSearch'
import { useLibraryEntry } from '../../hooks/useLibrary'
import { useLinkedTv } from '../../hooks/useLinkedTv'
import { aboutTitle, track } from '../../services/analytics'
import { useTimedState } from '../../shared/hooks/useTimedState'
import type { TvRequest } from '../../services/tvService'
import Button from '../../shared/ui/Button/Button'
import type { ButtonSize, ButtonVariant } from '../../shared/ui/Button/variants'
import Toast from '../../shared/ui/Toast/Toast'
import { loadPlayerChoice } from '../../storage/playerStorage'
import type { LibraryEntry, LibraryMedia } from '../../types/library'
import { mediaKey } from '../../utils/media'
import { BEST_PLAYER } from '../../utils/players'

interface WatchOnTvButtonProps {
  kp: KinopoiskSearch
  media: LibraryMedia
  /** What was chosen on the page: the episode, the player and the voice-over. */
  request?: Pick<TvRequest, 'episode' | 'player' | 'translation' | 'minute'>
  size?: ButtonSize
  variant?: ButtonVariant
  disabled?: boolean
}

/** From the top of the page, where nothing was chosen: the next episode in the usual player. */
async function usualChoice(media: LibraryMedia, entry: LibraryEntry | undefined) {
  const choice = loadPlayerChoice()
  const { loadNextEpisode } = await import('../../services/playbackService')
  const next = media.mediaType === 'tv' ? await loadNextEpisode(media.tmdbId, entry) : null
  return {
    episode: next?.episode ?? null,
    minute: next?.minute ?? entry?.stoppedAt ?? 0,
    player: choice?.number ?? BEST_PLAYER,
    translation: choice?.translation ?? null,
  }
}

/** "Watch on TV": opens the title on the linked TV. Hidden until a TV is linked (Settings). */
export default function WatchOnTvButton({
  kp,
  media,
  request,
  size,
  variant,
  disabled,
}: WatchOnTvButtonProps) {
  const { t } = useTranslation('tv', { keyPrefix: 'button' })
  const { tv } = useLinkedTv()
  const entry = useLibraryEntry(mediaKey(media.mediaType, media.tmdbId))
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
        ...(request ?? (await usualChoice(media, entry))),
      })
      showResult('sent')
      track('watch_on_tv', aboutTitle(key))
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
        variant={variant}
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
