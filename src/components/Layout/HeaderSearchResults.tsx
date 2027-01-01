import { useTranslation } from 'react-i18next'
import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { createSearchParams, Link } from 'react-router'
import { useSiteSearch } from '../../hooks/useSiteSearch'
import { track } from '../../services/analytics'
import { imageUrl } from '../../shared/api/tmdb'
import { cx } from '../../shared/lib/cx'
import { getYear } from '../../shared/lib/format'
import Button from '../../shared/ui/Button/Button'
import Icon from '../../shared/ui/Icon/Icon'
import Skeleton from '../../shared/ui/Skeleton/Skeleton'
import { hitCount } from '../../utils/search'
import PersonPhoto from '../PersonPhoto/PersonPhoto'
import styles from './Layout.module.css'

interface HeaderSearchResultsProps {
  query: string
  /** The catalog "All results" opens when there is no title hit to follow. */
  catalog: '/movies' | '/series'
  /** `popover` hangs under the field in the bar; `sheet` spans the width under the header. */
  variant: 'popover' | 'sheet'
  /** A result was chosen: the caller clears and closes the search. */
  onPick: () => void
  /** ArrowUp on the first result: the caller puts focus back in the field. */
  onExitUp: () => void
}

/**
 * What matches what is typed in the header, in groups: titles (movies and series together),
 * people and collections. Enter in the field still opens the full catalog search; this is the
 * quick way to jump straight to a title, a person or a franchise.
 */
export default function HeaderSearchResults({
  query,
  catalog,
  variant,
  onPick,
  onExitUp,
}: HeaderSearchResultsProps) {
  const { t } = useTranslation(['common', 'library'])
  const search = useSiteSearch(query)
  const panel = useRef<HTMLDivElement>(null)
  const ids = useId()

  if (search.tooShort) return null

  // Only that something was found and opened, never what was typed.
  function pick() {
    track('search')
    onPick()
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    const links = [...(panel.current?.querySelectorAll<HTMLAnchorElement>('a') ?? [])]
    const index = links.indexOf(document.activeElement as HTMLAnchorElement)
    if (index < 0) return
    event.preventDefault()
    if (event.key === 'ArrowDown') links[Math.min(index + 1, links.length - 1)]?.focus()
    else if (index === 0) onExitUp()
    else links[index - 1]?.focus()
  }

  const busy = search.pending || search.status === 'loading'
  // While the next results load, the previous ones stay (dimmed). "Nothing found" doesn't: it
  // would be a wrong answer to what is typed now.
  const kept = busy && search.shown && hitCount(search.shown.data) > 0 ? search.shown : null
  const found =
    kept ?? (search.status === 'success' ? { query: query.trim(), data: search.data } : null)

  let body
  if (busy && !kept) {
    body = (
      <ul className={styles.resultsList} aria-busy="true" aria-label={t('header.searching')}>
        {Array.from({ length: 3 }, (_, i) => (
          <li key={i} className={styles.resultSkeleton}>
            <Skeleton width={36} height={54} radius="xs" />
            <Skeleton width="55%" height={16} />
          </li>
        ))}
      </ul>
    )
  } else if (!kept && search.status === 'error') {
    body = (
      <div className={styles.resultsHint} role="alert">
        <span>{t('header.searchFailed')}</span>
        <Button size="sm" onClick={search.reload}>
          {t('actions.tryAgain')}
        </Button>
      </div>
    )
  } else if (found && hitCount(found.data) === 0) {
    body = (
      <>
        <p className={styles.resultsHint}>{t('header.noResults', { query: query.trim() })}</p>
        <ByDescription query={query.trim()} prominent onPick={onPick} />
      </>
    )
  } else if (found) {
    const { titles, people, collections } = found.data
    // "All results" (and Enter, which follows this link) opens the catalog of the best hit:
    // searching "Legend" from the home page should land among movies, not series.
    const top = titles[0]
    const allCatalog = top ? (top.mediaType === 'movie' ? '/movies' : '/series') : catalog
    body = (
      <>
        {titles.length > 0 && (
          <ResultGroup id={`${ids}-titles`} label={t('header.groupTitles')}>
            {titles.map((item) => {
              const poster = imageUrl(item.posterPath, 'w92')
              const year = getYear(item.date)
              const type = t(item.mediaType === 'movie' ? 'library:movie' : 'library:series')
              return (
                <li key={`${item.mediaType}_${item.id}`}>
                  <Link
                    to={`/${item.mediaType === 'movie' ? 'movies' : 'series'}/${item.id}`}
                    className={styles.resultLink}
                    onClick={pick}
                  >
                    <span className={styles.resultPoster} aria-hidden="true">
                      {poster ? (
                        <img src={poster} alt="" loading="lazy" />
                      ) : (
                        <Icon name={item.mediaType === 'movie' ? 'film' : 'tv'} size={16} />
                      )}
                    </span>
                    <span className={styles.resultText}>
                      <strong>{item.title}</strong>
                      <span>{[year, type].filter(Boolean).join(' · ')}</span>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ResultGroup>
        )}
        {collections.length > 0 && (
          <ResultGroup id={`${ids}-collections`} label={t('header.groupCollections')}>
            {collections.map((item) => {
              const poster = imageUrl(item.posterPath, 'w92')
              return (
                <li key={item.id}>
                  <Link to={`/collection/${item.id}`} className={styles.resultLink} onClick={pick}>
                    <span className={styles.resultPoster} aria-hidden="true">
                      {poster ? (
                        <img src={poster} alt="" loading="lazy" />
                      ) : (
                        <Icon name="film" size={16} />
                      )}
                    </span>
                    <span className={styles.resultText}>
                      <strong>{item.name}</strong>
                      <span>{t('header.collection')}</span>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ResultGroup>
        )}
        {people.length > 0 && (
          <ResultGroup id={`${ids}-people`} label={t('header.groupPeople')}>
            {people.map((item) => (
              <li key={item.id}>
                <Link to={`/person/${item.id}`} className={styles.resultLink} onClick={pick}>
                  <span className={styles.resultPhoto} aria-hidden="true">
                    <PersonPhoto path={item.photoPath} size="w92" iconSize={18} />
                  </span>
                  <span className={styles.resultText}>
                    <strong>{item.name}</strong>
                    {isDepartment(item.department) && (
                      <span>{t(`header.dept.${item.department}`)}</span>
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ResultGroup>
        )}
        <Link
          to={{ pathname: allCatalog, search: `?${createSearchParams({ q: found.query })}` }}
          className={styles.resultsAll}
          data-all-results
          onClick={pick}
        >
          {t('header.allResults')}
          <Icon name="arrow-right" size={14} />
        </Link>
        <ByDescription query={query.trim()} onPick={onPick} />
      </>
    )
  } else {
    return null
  }

  return (
    <div
      ref={panel}
      className={cx(styles.searchResults, variant === 'popover' ? styles.popover : styles.sheet)}
      data-stale={kept !== null || undefined}
      aria-busy={busy}
      // Keeps focus in the field while the pointer is down, so the panel isn't closed by the
      // blur before the click on a card lands (Safari doesn't focus links on click).
      onMouseDown={(event) => event.preventDefault()}
      onKeyDown={handleKeyDown}
    >
      {body}
      <span className="sr-only" role="status">
        {!busy && search.status === 'success'
          ? t('header.resultCount', { count: hitCount(search.data) })
          : ''}
      </span>
    </div>
  )
}

/** The way to the search by mood, with what is typed; louder when no title matches. */
function ByDescription({
  query,
  prominent = false,
  onPick,
}: {
  query: string
  prominent?: boolean
  onPick: () => void
}) {
  const { t } = useTranslation()
  return (
    <Link
      to={{ pathname: '/mood', search: `?${createSearchParams({ q: query })}` }}
      className={cx(styles.byDescription, prominent && styles.prominent)}
      onClick={onPick}
    >
      <Icon name="text" size={18} />
      <span>{t('header.byDescription', { query })}</span>
    </Link>
  )
}

const DEPARTMENTS = ['Acting', 'Directing', 'Writing'] as const
const isDepartment = (value: string): value is (typeof DEPARTMENTS)[number] =>
  (DEPARTMENTS as readonly string[]).includes(value)

/** One labelled group of results: a heading and its list, named by that heading. */
function ResultGroup({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className={styles.resultsGroup}>
      <h3 id={id} className={styles.resultsGroupTitle}>
        {label}
      </h3>
      <ul className={styles.resultsList} aria-labelledby={id}>
        {children}
      </ul>
    </div>
  )
}
