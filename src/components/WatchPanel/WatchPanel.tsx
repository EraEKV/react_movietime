import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { KinopoiskSearch } from '../../hooks/useKinopoiskSearch'
import { useLibrary, useLibraryEntry } from '../../hooks/useLibrary'
import { formatDate } from '../../shared/lib/format'
import type { LibraryMedia } from '../../types/library'
import { parseKpId } from '../../utils/kinopoisk'
import { formatStopTime, parseStopTime } from '../../utils/stopTime'
import { mediaKey } from '../../utils/media'
import Icon from '../../shared/ui/Icon/Icon'
import Button from '../../shared/ui/Button/Button'
import Section from '../../shared/ui/Section/Section'
import TextField from '../../shared/ui/TextField/TextField'
import Toast from '../../shared/ui/Toast/Toast'
import IframePlayer from '../IframePlayer/IframePlayer'
import styles from './WatchPanel.module.css'

interface WatchPanelProps {
  kp: KinopoiskSearch
  media: LibraryMedia
}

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
      {kp.added && (
        <Toast
          icon="check"
          actionLabel={t('common:actions.undo')}
          actionIcon="undo"
          onAction={kp.undoAdd}
        >
          {t('button.addedWatching')}
        </Toast>
      )}
    </>
  )
}

/** Under the player: "Mark as watched", or the date it was marked. */
function WatchedRow({ media }: { media: LibraryMedia }) {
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
      <p className={styles.note}>
        <Icon name="check" size={18} />
        {date ? t('player.watchedOn', { date }) : t('player.watched')}
      </p>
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

function PlayerSection({ kp, media }: WatchPanelProps) {
  const { title } = media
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
        <IframePlayer kpId={kp.kpId} title={title} />
        <WatchedRow media={media} />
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
