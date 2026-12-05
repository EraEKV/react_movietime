import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { KinopoiskSearch } from '../../hooks/useKinopoiskSearch'
import { parseKpId } from '../../utils/kinopoisk'
import Button from '../../shared/ui/Button/Button'
import Section from '../../shared/ui/Section/Section'
import TextField from '../../shared/ui/TextField/TextField'
import Toast from '../../shared/ui/Toast/Toast'
import IframePlayer from '../IframePlayer/IframePlayer'
import styles from './WatchPanel.module.css'

interface WatchPanelProps {
  kp: KinopoiskSearch
  title: string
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

function PlayerSection({ kp, title }: WatchPanelProps) {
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
