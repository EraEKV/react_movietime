import { useState } from 'react'
import { getKinopoiskId, kinopoiskUrl } from '../../utils/kinopoisk'
import type { MediaType } from '../../types/media'
import Button from '../../shared/ui/Button/Button'
import Icon from '../../shared/ui/Icon/Icon'
import styles from './KinopoiskLink.module.css'

interface KinopoiskLinkProps {
  tmdbId: number
  mediaType: MediaType
}

type State =
  | { step: 'idle' }
  | { step: 'loading' }
  | { step: 'found'; kpId: number }
  | { step: 'manual' }

export default function KinopoiskLink({ tmdbId, mediaType }: KinopoiskLinkProps) {
  const [state, setState] = useState<State>({ step: 'idle' })
  const [manualId, setManualId] = useState('')

  async function handleSearch() {
    setState({ step: 'loading' })
    const kpId = await getKinopoiskId({ tmdbId, mediaType })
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
          className={styles.link}
        >
          <Icon name="link" size={16} />
          <span>Кинопоиск</span>
        </a>
        <button
          type="button"
          className={styles.fix}
          onClick={() => setState({ step: 'manual' })}
        >
          Не тот?
        </button>
      </div>
    )
  }

  // step === 'manual'
  return (
    <div className={styles.row}>
      <div className={styles.manual}>
        <input
          type="text"
          inputMode="numeric"
          className={styles.input}
          placeholder="ID Кинопоиска"
          value={manualId}
          onChange={(e) => setManualId(e.target.value)}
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
    </div>
  )
}
