import { useTranslation } from 'react-i18next'
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { createSearchParams, useLocation, useNavigate } from 'react-router'
import fieldStyles from '../../shared/ui/Field/Field.module.css'
import Button from '../../shared/ui/Button/Button'
import Icon from '../../shared/ui/Icon/Icon'
import HeaderSearchResults from './HeaderSearchResults'
import styles from './Layout.module.css'

/**
 * Header search: submitting opens a catalog with ?q=…, where the catalog does the searching:
 * the kind of the best hit in the results panel, or movies on movie pages and series
 * elsewhere while the panel has nothing yet.
 */
function useHeaderSearch(onDone?: () => void) {
  const { t } = useTranslation()
  const id = useId()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const catalog: '/movies' | '/series' = pathname.startsWith('/movies') ? '/movies' : '/series'
  const [text, setText] = useState('')

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const query = text.trim()
    if (!query) return
    // The results panel already knows the best hit for this text: follow its "All results".
    const all = event.currentTarget.querySelector<HTMLAnchorElement>('a[data-all-results]')
    const url = all ? new URL(all.href) : null
    if (url?.searchParams.get('q') === query)
      navigate({ pathname: url.pathname, search: url.search })
    else navigate({ pathname: catalog, search: `?${createSearchParams({ q: query })}` })
    setText('')
    onDone?.()
  }

  const label = t(catalog === '/movies' ? 'header.searchMovies' : 'header.searchSeries')
  return { id, text, setText, handleSubmit, label, catalog }
}

/** The field in the bar itself: from 1180px, where there is room for it. */
export default function HeaderSearch() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const { id, text, setText, handleSubmit, label, catalog } = useHeaderSearch(() => setOpen(false))
  const input = useRef<HTMLInputElement>(null)

  function close() {
    setText('')
    setOpen(false)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key === 'Escape') {
      setOpen(false)
      input.current?.blur()
    } else if (event.key === 'ArrowDown') {
      // From the field into the cards (HeaderSearchResults moves between them).
      const first = event.currentTarget.querySelector<HTMLAnchorElement>('a')
      if (first) {
        event.preventDefault()
        first.focus()
      }
    }
  }

  return (
    <form
      role="search"
      className={styles.search}
      onSubmit={handleSubmit}
      onKeyDown={handleKeyDown}
      onFocus={() => setOpen(true)}
      onBlur={(event) => {
        // Focus moving to a card inside the form keeps the panel; leaving the form closes it.
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
      }}
    >
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <div className={fieldStyles.control}>
        <Icon name="search" size={18} className={fieldStyles.leading} />
        <input
          ref={input}
          id={id}
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t('header.search')}
          autoComplete="off"
        />
      </div>
      {open && (
        <HeaderSearchResults
          query={text}
          catalog={catalog}
          variant="popover"
          onPick={close}
          onExitUp={() => input.current?.focus()}
        />
      )}
    </form>
  )
}

/**
 * Below 1180px the bar has no room for a field, so the search icon opens this one over the
 * whole header (any page, no jump to the catalog first). Escape or Cancel closes it, and so
 * does a search; the caller puts focus back on the icon.
 */
export function HeaderSearchOverlay({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const { id, text, setText, handleSubmit, label, catalog } = useHeaderSearch(onClose)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => input.current?.focus(), [])

  function handleKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key === 'Escape') onClose()
    else if (event.key === 'ArrowDown') {
      const first = event.currentTarget.querySelector<HTMLAnchorElement>('a')
      if (first) {
        event.preventDefault()
        first.focus()
      }
    }
  }

  return (
    <form
      role="search"
      className={styles.searchOverlay}
      onSubmit={handleSubmit}
      onKeyDown={handleKeyDown}
    >
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <div className={`${fieldStyles.control} ${styles.searchOverlayField}`}>
        <Icon name="search" size={18} className={fieldStyles.leading} />
        <input
          ref={input}
          id={id}
          type="search"
          enterKeyHint="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={label}
          autoComplete="off"
        />
      </div>
      <Button variant="ghost" onClick={onClose}>
        {t('actions.cancel')}
      </Button>
      <HeaderSearchResults
        query={text}
        catalog={catalog}
        variant="sheet"
        onPick={onClose}
        onExitUp={() => input.current?.focus()}
      />
    </form>
  )
}
