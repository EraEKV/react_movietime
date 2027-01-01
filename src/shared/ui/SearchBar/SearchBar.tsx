import { useTranslation } from 'react-i18next'
import { useEffect, useEffectEvent, useId, useState, type FormEvent } from 'react'
import { SEARCH_PAUSE_MS } from '../../hooks/useDebouncedValue'
import fieldStyles from '../Field/Field.module.css'
import Icon from '../Icon/Icon'
import styles from './SearchBar.module.css'

/**
 * Controlled search input with a debounced commit.
 *
 * `value` is what the user types (updates on every keystroke).
 * `query` is the committed search that lives in the URL (updates after a pause).
 */
interface SearchBarProps {
  query: string
  onSearch: (query: string) => void
  /** Accessible name of the field, e.g. "Search movies". */
  label?: string
  placeholder?: string
  autoFocus?: boolean
}

export default function SearchBar({
  query,
  onSearch,
  label,
  placeholder,
  autoFocus = false,
}: SearchBarProps) {
  const { t } = useTranslation()
  const id = useId()
  const [value, setValue] = useState(query)

  // The router updates the URL in a transition, so our own search comes back as `query` a
  // moment later, when more may have been typed. `sent` lists the searches on their way: a
  // `query` from that list leaves the input alone. Any other one came from outside (the back
  // button, a link) and is shown, during render, so the input never paints a stale value.
  const [lastQuery, setLastQuery] = useState(query)
  const [sent, setSent] = useState<string[]>([])
  if (query !== lastQuery) {
    setLastQuery(query)
    const arrived = sent.indexOf(query)
    setSent(arrived === -1 ? [] : sent.slice(arrived + 1))
    if (arrived === -1) setValue(query)
  }

  function commit(nextQuery: string) {
    // Already there, or on its way.
    if (nextQuery === (sent.at(-1) ?? query)) return
    setSent((queries) => [...queries, nextQuery])
    onSearch(nextQuery)
  }

  // An Effect Event always sees the latest onSearch, without becoming an effect dependency —
  // otherwise every parent re-render (e.g. results arriving) would restart the debounce timer.
  const onDebounced = useEffectEvent((nextQuery: string) => commit(nextQuery))

  useEffect(() => {
    const nextQuery = value.trim()
    if (nextQuery === query) return

    const timerId = setTimeout(() => onDebounced(nextQuery), SEARCH_PAUSE_MS)
    // Cleanup runs before the next keystroke's effect: only the last pause triggers a search.
    return () => clearTimeout(timerId)
  }, [value, query])

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    // Enter searches immediately instead of waiting for the debounce.
    commit(value.trim())
  }

  function handleClear() {
    setValue('')
    commit('')
  }

  return (
    <form role="search" className={styles.form} onSubmit={handleSubmit}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <div className={fieldStyles.control}>
        <Icon name="search" size={18} className={fieldStyles.leading} />
        <input
          id={id}
          type="search"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={placeholder ?? t('search.seriesPlaceholder')}
          autoComplete="off"
          spellCheck="false"
          autoFocus={autoFocus}
        />
        {value && (
          <button
            type="button"
            className={fieldStyles.inlineButton}
            onClick={handleClear}
            aria-label={t('search.clear')}
          >
            <Icon name="x" size={16} />
          </button>
        )}
      </div>
    </form>
  )
}
