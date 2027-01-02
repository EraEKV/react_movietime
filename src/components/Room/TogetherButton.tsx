import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { useExperiment } from '../../hooks/useExperiment'
import { useMe } from '../../hooks/useFriends'
import { aboutTitle, track } from '../../services/analytics'
import { createRoom, RoomError } from '../../services/roomService'
import { useMediaQuery } from '../../shared/hooks/useMediaQuery'
import { episodeCode, formatRuntime } from '../../shared/lib/format'
import Banner from '../../shared/ui/Banner/Banner'
import Button from '../../shared/ui/Button/Button'
import Dialog from '../../shared/ui/Dialog/Dialog'
import Switch from '../../shared/ui/Switch/Switch'
import { rememberRoom } from '../../storage/roomStorage'
import type { LibraryMedia } from '../../types/library'
import type { EpisodeRef, Player } from '../../types/player'
import { mediaKey } from '../../utils/media'
import { BEST_PLAYER, pickTranslation } from '../../utils/players'
import styles from './Door.module.css'

interface TogetherButtonProps {
  media: LibraryMedia
  kpId: number
  /** Null while the list is loading. */
  players: Player[] | null
  episode: EpisodeRef | null
  translation: string | null
  /** Where to start, in whole minutes. */
  minute: number
}

/**
 * "Watch together": only for people who have turned the experiment on, on a computer. It needs
 * Player 3, and whether the title has it is known only after the list of players has come.
 */
export default function TogetherButton(props: TogetherButtonProps) {
  const { t } = useTranslation('room')
  const on = useExperiment('together')
  const me = useMe()
  const phone = useMediaQuery('(hover: none) and (pointer: coarse)')
  const [open, setOpen] = useState(false)
  const { media, players, episode } = props
  if (!on || !me || phone) return null

  const player = players?.find((item) => item.number === BEST_PLAYER)
  if (players && !player) {
    return (
      <p className={styles.reason}>{t(players.length > 0 ? 'button.noBest' : 'button.noList')}</p>
    )
  }
  return (
    <>
      <Button
        size="lg"
        icon="users"
        // Without an episode nobody could tell what the others are watching.
        disabled={!player || (media.mediaType === 'tv' && !episode)}
        loading={!players}
        onClick={() => setOpen(true)}
      >
        {t('button.label')}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t('create.title')}>
        {player && <CreateRoom {...props} player={player} />}
      </Dialog>
    </>
  )
}

function CreateRoom({
  media,
  kpId,
  episode,
  translation,
  minute,
  player,
}: TogetherButtonProps & { player: Player }) {
  const { t } = useTranslation('room')
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [voice, setVoice] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const key = mediaKey(media.mediaType, media.tmdbId)
  const voiceOver = pickTranslation(player, translation)?.name ?? null
  const from = formatRuntime(minute)

  async function create() {
    setBusy(true)
    setError(null)
    try {
      const id = await createRoom(
        { mediaKey: key, title: media.title, kpId, episode, translation: voiceOver },
        { voice, at: minute * 60 },
      )
      // Whoever opens the room doesn't have to knock at its door.
      rememberRoom(id)
      track('open_room', aboutTitle(key))
      await navigate(`/room/${id}`)
    } catch (e) {
      const limit = e instanceof RoomError && e.code === 'daily-limit'
      setError(t(limit ? 'create.limit' : 'create.error'))
      setBusy(false)
    }
  }

  return (
    <div className={styles.create}>
      <p>{t('create.body')}</p>
      <dl className={styles.what}>
        <dt className={styles.note}>{t('create.what')}</dt>
        <dd>
          {media.title}
          {episode && ` · ${episodeCode(episode.season, episode.episode)}`}
        </dd>
        <dd className={styles.note}>
          {voiceOver ? t('create.voiceOver', { name: voiceOver }) : t('create.voiceOverAuto')}
          {from && ` · ${t('create.from', { time: from })}`}
        </dd>
      </dl>
      <Switch
        label={t('create.call')}
        description={t('create.callNote')}
        checked={voice}
        onChange={setVoice}
      />
      {error && (
        <div role="alert">
          <Banner tone="warning">{error}</Banner>
        </div>
      )}
      <Button variant="primary" size="lg" icon="play" loading={busy} onClick={() => void create()}>
        {t('create.open')}
      </Button>
    </div>
  )
}
