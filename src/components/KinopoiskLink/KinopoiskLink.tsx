import { useState } from 'react'
import { getKinopoiskId, kinopoiskUrl } from '../../utils/kinopoisk'
import type { MediaType } from '../../types/media'
import Button from '../../shared/ui/Button/Button'
import Icon from '../../shared/ui/Icon/Icon'
import TextField from '../../shared/ui/TextField/TextField'
import { buttonClass } from '../../shared/ui/Button/variants'
import styles from './KinopoiskLink.module.css'

interface KinopoiskLinkProps {
  tmdbId: number
  imdbId?: string | null
  mediaType: MediaType
}

type State =
  | { step: 'idle' }
  | { step: 'loading' }
  | { step: 'found'; kpId: number }
  | { step: 'manual' }

export default function KinopoiskLink({ tmdbId, imdbId, mediaType }: KinopoiskLinkProps) {
  const [state, setState] = useState<State>({ step: 'idle' })
  const [manualId, setManualId] = useState('')

  async function handleSearch() {
    setState({ step: 'loading' })
    const kpId = await getKinopoiskId({ tmdbId, imdbId, mediaType })
    setState(kpId ? { step: 'found', kpId } : { step: 'manual' })
  }

  function handleManualSubmit() {
    const id = Number(manualId.trim())
    if (id > 0) setState({ step: 'found', kpId: id })
  }

  if (state.step === 'idle') {
    return (
      <div className={styles.row}>
        <Button variant="ghost" size="sm" icon="search" onClick={handleSearch}>
          Кинопоиск
        </Button>
      </div>
    )
  }

  if (state.step === 'loading') {
    return (
      <div className={styles.row}>
        <Button variant="ghost" size="sm" icon="search" loading>
          Кинопоиск
        </Button>
      </div>
    )
  }

  if (state.step === 'found') {
    return (
      <div className={styles.row}>
        <a
          href={kinopoiskUrl(state.kpId)}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonClass('ghost', 'sm')}
        >
          <Icon name="link" size={16} />
          Кинопоиск
        </a>
        <Button variant="ghost" size="sm" onClick={() => setState({ step: 'manual' })}>
          Не тот?
        </Button>
      </div>
    )
  }

  return (
    <div className={styles.row}>
      <TextField
        label="ID Кинопоиска"
        hideLabel
        value={manualId}
        onChange={setManualId}
        placeholder="ID Кинопоиска"
        inputMode="numeric"
        onKeyDown={(e) => e.key === 'Enter' && handleManualSubmit()}
      />
      <Button
        variant="ghost"
        size="sm"
        icon="check"
        onClick={handleManualSubmit}
        disabled={!manualId.trim() || Number(manualId.trim()) <= 0}
      >
        OK
      </Button>
    </div>
  )
}
