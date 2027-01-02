import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { canControl, type RoomEpisode, type RoomView } from '../../../api/_lib/room'
import type { Season } from '../../hooks/useEpisodeRatings'
import { useWatchSettings } from '../../hooks/useWatchSettings'
import { episodeCode } from '../../shared/lib/format'
import Button from '../../shared/ui/Button/Button'
import SelectField from '../../shared/ui/SelectField/SelectField'
import type { Player } from '../../types/player'
import { ownerOf } from '../../utils/roomLine'
import EpisodeRow, { type EpisodeMarks } from '../EpisodePicker/EpisodeRow'
import styles from './Room.module.css'

interface ChooseVideoProps {
  room: RoomView
  me: string
  seasons: Season[]
  marks: EpisodeMarks
  player: Player | null
  onChoose: (episode: RoomEpisode | null, translation: string | null) => void
}

/**
 * Another episode or voice-over. It changes for everybody, so a choice here does nothing until
 * the button, which says so, is pressed.
 */
export default function ChooseVideo({
  room,
  me,
  seasons,
  marks,
  player,
  onChoose,
}: ChooseVideoProps) {
  const { t } = useTranslation(['room', 'catalog'])
  const { hideSpoilers } = useWatchSettings()
  const { episode: now, translation: voiceNow } = room.video
  const [picked, setPicked] = useState<RoomEpisode | null>(null)
  const [voice, setVoice] = useState<string | null | undefined>(undefined)
  const [season, setSeason] = useState(now?.season ?? null)

  const owner = ownerOf(room)
  const mine = room.owner === me
  const controls = canControl(room, me)
  const shown = seasons.find((item) => item.number === season) ?? seasons[0]
  const episode = picked ?? now
  const translation = voice === undefined ? voiceNow : voice
  const another = episode?.season !== now?.season || episode?.episode !== now?.episode
  const changed = another || translation !== voiceNow || room.play.phase === 'ended'

  function apply() {
    onChoose(episode, translation)
    setPicked(null)
    setVoice(undefined)
  }

  return (
    <div className={styles.choose}>
      {shown && (
        <>
          <SelectField
            label={t('catalog:pick.seasons')}
            hideLabel
            value={String(shown.number)}
            options={seasons.map(({ number }) => ({
              value: String(number),
              label: t('catalog:pick.season', { number }),
            }))}
            onChange={(value) => setSeason(Number(value))}
          />
          <div className={styles.episodes}>
            <EpisodeRow
              beside
              episodes={shown.episodes}
              selected={episode}
              marks={{ ...marks, next: null, now }}
              hideSpoilers={hideSpoilers}
              onPick={setPicked}
            />
          </div>
        </>
      )}
      <div className={styles.chooseFoot}>
        {mine && player && player.translations.length > 0 ? (
          <SelectField
            label={t('room:choose.voiceOver')}
            value={translation ?? ''}
            options={[
              { value: '', label: t('catalog:pick.voiceAuto') },
              ...player.translations.map(({ name }) => ({ value: name, label: name })),
            ]}
            onChange={(name) => setVoice(name || null)}
          />
        ) : (
          !mine &&
          !shown && (
            <p className={styles.note}>
              {t('room:choose.voiceOverOwner', { name: owner?.name ?? '' })}
            </p>
          )
        )}
        {(controls || shown) && (
          <>
            <p className={styles.note}>
              {controls
                ? t('room:choose.everybody')
                : t('room:choose.owner', { name: owner?.name ?? '' })}
            </p>
            <Button variant="primary" icon="play" disabled={!controls || !changed} onClick={apply}>
              {another && episode
                ? t('room:choose.episode', { code: episodeCode(episode.season, episode.episode) })
                : t('room:choose.apply')}
            </Button>
          </>
        )}
      </div>
    </div>
  )
}
