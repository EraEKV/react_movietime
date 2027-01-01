import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useLibrary, useLibraryEntry } from '../../hooks/useLibrary'
import { formatDate } from '../../shared/lib/format'
import Button from '../../shared/ui/Button/Button'
import Icon from '../../shared/ui/Icon/Icon'
import TextField from '../../shared/ui/TextField/TextField'
import type { LibraryMedia } from '../../types/library'
import { mediaKey } from '../../utils/media'
import { formatStopTime, parseStopTime } from '../../utils/stopTime'
import styles from './WatchPanel.module.css'

interface WatchedRowProps {
  media: LibraryMedia
  /** The player tells the time, so where it stopped is saved without typing. */
  savesPlace?: boolean
}

/** Under the player: "Mark as watched", or the date it was marked. */
export default function WatchedRow({ media, savesPlace = false }: WatchedRowProps) {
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

  // Most players don't say where the video is, so for movies the user can type where they
  // stopped; it's shown again next time.
  const canStop = !savesPlace && entry !== undefined && media.mediaType === 'movie'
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
      {canStop && stoppedAt !== null && !editing && (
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
