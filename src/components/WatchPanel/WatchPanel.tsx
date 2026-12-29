import { useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { KinopoiskSearch } from '../../hooks/useKinopoiskSearch'
import { useLibrary, useLibraryEntry } from '../../hooks/useLibrary'
import { formatDate } from '../../shared/lib/format'
import type { LibraryMedia } from '../../types/library'
import { parseKpId } from '../../utils/kinopoisk'
import { formatStopTime, parseStopTime } from '../../utils/stopTime'
import { mediaKey } from '../../utils/media'
import Icon from '../../shared/ui/Icon/Icon'
import Banner from '../../shared/ui/Banner/Banner'
import Button from '../../shared/ui/Button/Button'
import Section from '../../shared/ui/Section/Section'
import TextField from '../../shared/ui/TextField/TextField'
import Toast from '../../shared/ui/Toast/Toast'
import YourScore from '../YourScore/YourScore'
import IframePlayer from '../IframePlayer/IframePlayer'
import styles from './WatchPanel.module.css'

interface WatchPanelProps {
  kp: KinopoiskSearch
  media: LibraryMedia
}

/** Playing this long means watching, not a look at the wrong film or a player that is stuck. */
const STARTED_SECONDS = 30
/** The rest is usually the credits. */
const FINISHED_SHARE = 0.9

/**
 * The player under the hero, once "Watch" was pressed: the iframe when the Kinopoisk id
 * is known, otherwise a field for typing it in (a number or a kinopoisk.ru link).
 */
export default function WatchPanel(props: WatchPanelProps) {
  const { kp } = props
  const { t } = useTranslation(['library', 'common'])
  return (
    <>
      <PlayerSection {...props} />
      {kp.marked && (
        <Toast
          icon="check"
          actionLabel={t('common:actions.undo')}
          actionIcon="undo"
          onAction={kp.undoMark}
        >
          {t(kp.marked === 'added' ? 'button.addedWatching' : 'button.movedWatching')}
        </Toast>
      )}
    </>
  )
}

interface WatchedRowProps {
  media: LibraryMedia
  /** The movie should be over by now: ask instead of waiting for the button to be noticed. */
  finished: boolean
}

/** Under the player: "Mark as watched", or the date it was marked and the score. */
function WatchedRow({ media, finished }: WatchedRowProps) {
  const { t } = useTranslation(['catalog', 'common'])
  const key = mediaKey(media.mediaType, media.tmdbId)
  const entry = useLibraryEntry(key)
  const { status, add, update } = useLibrary()
  const [editing, setEditing] = useState(false)
  const [input, setInput] = useState('')
  const [invalid, setInvalid] = useState(false)

  if (status === 'loading') return null

  if (entry?.status === 'completed') {
    const date = formatDate(entry.completedAt)
    return (
      <>
        <p className={styles.note}>
          <Icon name="check" size={18} />
          {date ? t('player.watchedOn', { date }) : t('player.watched')}
        </p>
        {/* Just watched: the best moment to score it, without scrolling back up. */}
        <YourScore media={media} />
      </>
    )
  }

  // The player can't report its position (it's another site and sends no events), so for
  // movies the user can type where they stopped; it's shown again next time.
  const canStop = entry !== undefined && media.mediaType === 'movie'
  const stoppedAt = entry?.stoppedAt ?? null

  function handleStopSubmit(event: FormEvent) {
    event.preventDefault()
    const minutes = input.trim() ? parseStopTime(input) : null
    if (input.trim() && minutes === null) {
      setInvalid(true)
      return
    }
    void update(key, { stoppedAt: minutes })
    setEditing(false)
  }

  return (
    <>
      {finished && (
        <div className={styles.finished} role="status">
          <Banner icon="check">{t('player.finished')}</Banner>
        </div>
      )}
      {stoppedAt !== null && !editing && (
        <p className={styles.note}>
          <Icon name="clock" size={18} />
          {t('player.stoppedAt', { time: formatStopTime(stoppedAt) })}
        </p>
      )}

      {editing ? (
        <form className={styles.stopForm} onSubmit={handleStopSubmit} noValidate>
          <TextField
            label={t('player.stopLabel')}
            value={input}
            onChange={(value) => {
              setInput(value)
              setInvalid(false)
            }}
            placeholder="1:23"
            hint={t('player.stopHint')}
            error={invalid ? t('player.stopInvalid') : null}
            inputMode="numeric"
            autoFocus
          />
          <div className={styles.row}>
            <Button type="submit" icon="check">
              {t('common:actions.save')}
            </Button>
            <Button variant="ghost" onClick={() => setEditing(false)}>
              {t('common:actions.cancel')}
            </Button>
          </div>
        </form>
      ) : (
        <div className={styles.row}>
          <Button
            icon="check"
            onClick={() => {
              if (entry) void update(key, { status: 'completed' })
              else void add(media, 'completed')
            }}
          >
            {t('player.markWatched')}
          </Button>
          {canStop && (
            <Button
              variant="ghost"
              icon="clock"
              onClick={() => {
                setInput(stoppedAt !== null ? formatStopTime(stoppedAt) : '')
                setInvalid(false)
                setEditing(true)
              }}
            >
              {t(stoppedAt !== null ? 'player.changeStop' : 'player.rememberStop')}
            </Button>
          )}
        </div>
      )}
    </>
  )
}

/**
 * The player and what follows from watching it: the title becomes "watching" once the video has
 * played for a while. The end can't be detected (a paused movie looks the same as a playing
 * one), so when a movie's running time has passed the user is asked; it is never marked for them.
 */
function Playback({ kp, kpId, media }: WatchPanelProps & { kpId: number }) {
  const entry = useLibraryEntry(mediaKey(media.mediaType, media.tmdbId))
  const marked = useRef(false)
  const [finished, setFinished] = useState(false)

  function handlePlaying(seconds: number) {
    // Once per player: a status the user changes afterwards (or an Undo) is left alone.
    if (!marked.current && seconds >= STARTED_SECONDS) marked.current = kp.markWatching(media)
    if (media.mediaType === 'movie' && media.runtime) {
      const minutes = (entry?.stoppedAt ?? 0) + seconds / 60
      if (minutes >= media.runtime * FINISHED_SHARE) setFinished(true)
    }
  }

  return (
    <>
      <IframePlayer kpId={kpId} title={media.title} onPlaying={handlePlaying} />
      <WatchedRow media={media} finished={finished} />
    </>
  )
}

function PlayerSection({ kp, media }: WatchPanelProps) {
  const { t } = useTranslation('catalog')
  const [input, setInput] = useState('')
  const [invalid, setInvalid] = useState(false)

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const id = parseKpId(input)
    setInvalid(id === null)
    if (id !== null) {
      kp.submitManual(id)
      setInput('')
    }
  }

  if (kp.step === 'found' && kp.kpId) {
    return (
      <Section
        title={t('player.title')}
        aside={
          <Button variant="ghost" size="sm" icon="edit" onClick={kp.correct}>
            {t('player.wrongFilm')}
          </Button>
        }
      >
        <Playback key={kp.kpId} kp={kp} kpId={kp.kpId} media={media} />
      </Section>
    )
  }

  if (kp.step !== 'manual') return null

  return (
    <Section title={t('player.manualTitle')}>
      <form className={styles.manual} onSubmit={handleSubmit} noValidate>
        <TextField
          label={t('player.manualLabel')}
          value={input}
          onChange={(value) => {
            setInput(value)
            setInvalid(false)
          }}
          placeholder="https://www.kinopoisk.ru/film/301/"
          hint={t('player.manualHint')}
          error={invalid ? t('player.manualInvalid') : null}
          inputMode="url"
        />
        <Button type="submit" icon="check" disabled={!input.trim()}>
          OK
        </Button>
      </form>
    </Section>
  )
}
