import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { KinopoiskSearch } from '../../hooks/useKinopoiskSearch'
import type { LibraryMedia } from '../../types/library'
import type { EpisodeRef } from '../../types/player'
import { parseKpId } from '../../utils/kinopoisk'
import Button from '../../shared/ui/Button/Button'
import Section from '../../shared/ui/Section/Section'
import TextField from '../../shared/ui/TextField/TextField'
import Toast from '../../shared/ui/Toast/Toast'
import TitlePlayer, { type SeriesInfo } from './TitlePlayer'
import styles from './WatchPanel.module.css'

interface WatchPanelProps {
  kp: KinopoiskSearch
  media: LibraryMedia
  /** For a series: its seasons, to choose an episode from. */
  series?: SeriesInfo
  /** An episode chosen elsewhere on the page; a new `id` chooses again. */
  start?: { id: number; episode: EpisodeRef } | null
}

/**
 * Under the hero, once "Watch" was pressed: what to open and in which player when the Kinopoisk
 * id is known, otherwise a field for typing it in (a number or a kinopoisk.ru link).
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

function PlayerSection({ kp, media, series, start }: WatchPanelProps) {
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
      <TitlePlayer
        key={`${kp.kpId}:${start?.id ?? 0}`}
        kp={kp}
        kpId={kp.kpId}
        media={media}
        series={series}
        start={start?.episode}
      />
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
