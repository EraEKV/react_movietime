import { useState } from 'react'
import { searchWikidata, searchKpApi, kinopoiskUrl } from '../../utils/kinopoisk'
import Button from '../../shared/ui/Button/Button'
import Icon from '../../shared/ui/Icon/Icon'
import TextField from '../../shared/ui/TextField/TextField'
import { buttonClass } from '../../shared/ui/Button/variants'
import styles from './KinopoiskLink.module.css'

interface KinopoiskLinkProps {
  tmdbId: number
  imdbId?: string | null
  onFound?: (kpId: number) => void
}

type Source = 'wikidata' | 'api' | 'manual'

type State =
  | { step: 'idle' }
  | { step: 'loading' }
  | { step: 'notFound' }
  | { step: 'retrying' }
  | { step: 'found'; kpId: number; source: Source }
  | { step: 'manual' }

export default function KinopoiskLink({ tmdbId, imdbId, onFound }: KinopoiskLinkProps) {
  const [state, setState] = useState<State>({ step: 'idle' })
  const [manualId, setManualId] = useState('')

  function setFound(kpId: number, source: Source) {
    setState({ step: 'found', kpId, source })
    onFound?.(kpId)
  }

  async function handleSearch() {
    setState({ step: 'loading' })
    const kpId = await searchWikidata(tmdbId)
    if (kpId) setFound(kpId, 'wikidata')
    else setState({ step: 'notFound' })
  }

  async function handleRetry() {
    if (!imdbId) {
      setState({ step: 'manual' })
      return
    }
    setState({ step: 'retrying' })
    const kpId = await searchKpApi(imdbId)
    if (kpId) setFound(kpId, 'api')
    else setState({ step: 'manual' })
  }

  function handleManualSubmit() {
    const id = Number(manualId.trim())
    if (id > 0) setFound(id, 'manual')
  }

  function handleWrong() {
    if (state.step === 'found' && state.source === 'wikidata') {
      handleRetry()
    } else {
      setState({ step: 'manual' })
    }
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

  if (state.step === 'notFound') {
    return (
      <div className={styles.row}>
        <Button variant="ghost" size="sm" icon="search" onClick={handleRetry}>
          Попробовать ещё
        </Button>
      </div>
    )
  }

  if (state.step === 'retrying') {
    return (
      <div className={styles.row}>
        <Button variant="ghost" size="sm" icon="search" loading>
          Попробовать ещё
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
        <Button variant="ghost" size="sm" onClick={handleWrong}>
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
