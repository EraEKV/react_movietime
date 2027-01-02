import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { isRefinement, type MoodLanguage, type Refinement } from '../../api/_lib/mood'
import { MoodCardSkeleton } from '../components/Mood/MoodCard'
import MoodExamples from '../components/Mood/MoodExamples'
import MoodField from '../components/Mood/MoodField'
import MoodInvite from '../components/Mood/MoodInvite'
import MoodNote from '../components/Mood/MoodNote'
import MoodResults from '../components/Mood/MoodResults'
import styles from '../components/Mood/Mood.module.css'
import { useAuth } from '../hooks/useAuth'
import { useExperiment } from '../hooks/useExperiment'
import { useLibrary } from '../hooks/useLibrary'
import { findUnseen, MoodLimitError, type MoodWish } from '../services/moodService'
import { loadHomeShape } from '../storage/homeShapeStorage'
import { useOnlineStatus } from '../shared/hooks/useOnlineStatus'
import { useRequest } from '../shared/hooks/useRequest'
import { cx } from '../shared/lib/cx'
import Button from '../shared/ui/Button/Button'
import ButtonLink from '../shared/ui/ButtonLink/ButtonLink'
import Icon from '../shared/ui/Icon/Icon'

const REFINE: readonly Refinement[] = ['shorter', 'newer', 'series']
const LONG_WAIT_MS = 12_000

/**
 * /mood: films and series for a wish in free words. The wish, the removed labels and the
 * refinements live in the address, so Back undoes a step and returns to the same list.
 * An experiment for people with an account: it works once turned on in Settings, until then the
 * page says how.
 */
export default function MoodPage() {
  const on = useExperiment('mood')
  const [params] = useSearchParams()
  const { status, user } = useAuth()
  // While the session is being restored: whoever was here last time, so that nothing is replaced.
  const [last] = useState(loadHomeShape)
  const guest = status === 'loading' ? last.signedIn === false : !user
  if (on && !guest) return <MoodSearch />
  return <MoodInvite query={params.get('q') ?? ''} guest={guest} />
}

function MoodSearch() {
  const { t, i18n } = useTranslation('mood')
  const [params, setParams] = useSearchParams()
  const { status: auth } = useAuth()
  const library = useLibrary()
  const query = (params.get('q') ?? '').trim()
  const without = params.getAll('without')
  const chosen = params.getAll('refine')
  const wish: MoodWish = {
    query,
    language: i18n.language as MoodLanguage,
    without,
    refine: chosen.filter(isRefinement),
    exclude: [],
  }
  const key = JSON.stringify(wish)
  // The search needs the account, and what was watched is not offered: both come first.
  // A library that failed to load is no reason to refuse the search.
  const waiting = query !== '' && (auth === 'loading' || library.status === 'loading')
  const request = useRequest(query && !waiting ? key : null, (text, signal) =>
    findUnseen(JSON.parse(text) as MoodWish, library.entries, signal),
  )
  const loading = waiting || request.status === 'loading'
  const understood = request.status === 'success' && request.data.understood

  const search = (text: string) => {
    // The same words again: a new attempt, for example after an error.
    if (text === query && request.status === 'error') request.reload()
    else setParams({ q: text })
  }
  const change = (name: 'without' | 'refine', values: string[]) => {
    const next = new URLSearchParams(params)
    next.delete(name)
    for (const value of values) next.append(name, value)
    setParams(next)
  }

  return (
    <div className={cx(styles.page, query !== '' && styles.withResults)}>
      <title>{t('pageTitle')}</title>
      <div className={styles.controls}>
        <header>
          <h1 className={styles.title}>{t('title')}</h1>
          <p className={styles.subtitle}>{t('subtitle')}</p>
        </header>
        <MoodField key={query} query={query} loading={loading} onSearch={search} />
        {!query && (
          <section className={styles.group} aria-labelledby="mood-examples">
            <h2 id="mood-examples" className={styles.label}>
              {t('examples')}
            </h2>
            <MoodExamples onPick={search} />
          </section>
        )}
        {understood && request.data.labels.length > 0 && (
          <section className={styles.group} aria-labelledby="mood-labels">
            <h2 id="mood-labels" className={styles.label}>
              {t('understood')}
            </h2>
            <ul className={styles.chips}>
              {request.data.labels.map((label) => (
                <li key={label}>
                  <button
                    type="button"
                    className={styles.token}
                    aria-label={t('remove', { label })}
                    onClick={() => change('without', [...without, label].slice(-10))}
                  >
                    {label}
                    <Icon name="x" size={14} />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
        {understood && (
          <section className={styles.group} aria-labelledby="mood-refine">
            <h2 id="mood-refine" className={styles.label}>
              {t('refine')}
            </h2>
            <ul className={styles.chips}>
              {REFINE.map((name) => {
                const on = chosen.includes(name)
                return (
                  <li key={name}>
                    <button
                      type="button"
                      className={styles.refine}
                      aria-pressed={on}
                      onClick={() =>
                        change('refine', on ? chosen.filter((c) => c !== name) : [...chosen, name])
                      }
                    >
                      {t(name)}
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        )}
      </div>

      {query && (
        <div className={styles.results}>
          {loading && <Waiting key={key} />}
          {request.status === 'error' && <Failure error={request.error} retry={request.reload} />}
          {request.status === 'success' &&
            (request.data.items.length > 0 ? (
              <MoodResults key={key} wish={wish} result={request.data} />
            ) : (
              <MoodNote
                title={t(understood ? 'emptyTitle' : 'confusedTitle')}
                body={t(understood ? 'emptyBody' : 'confusedBody')}
              >
                <MoodExamples onPick={search} />
                <Link to="/movies" state={{ focusSearch: true }} className={styles.byTitle}>
                  {t('byTitle')}
                </Link>
              </MoodNote>
            ))}
        </div>
      )}
    </div>
  )
}

/** Skeletons; the text changes when it takes long, so the wait doesn't look like a freeze. */
function Waiting() {
  const { t } = useTranslation('mood')
  const [long, setLong] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setLong(true), LONG_WAIT_MS)
    return () => clearTimeout(timer)
  }, [])
  return (
    <>
      <p className={styles.waiting} role="status">
        {t(long ? 'loadingLong' : 'loading')}
      </p>
      <div className={styles.list}>
        {Array.from({ length: 6 }, (_, i) => (
          <MoodCardSkeleton key={i} />
        ))}
      </div>
    </>
  )
}

function Failure({ error, retry }: { error: Error; retry: () => void }) {
  const { t, i18n } = useTranslation('mood')
  const online = useOnlineStatus()
  if (error instanceof MoodLimitError) {
    const time = new Date(error.resetsAt).toLocaleTimeString(i18n.language, {
      hour: '2-digit',
      minute: '2-digit',
    })
    return (
      <MoodNote title={t('limitTitle')} body={t('limitBody', { time })}>
        <ButtonLink to="/movies">{t('catalog')}</ButtonLink>
      </MoodNote>
    )
  }
  return (
    <MoodNote title={t('errorTitle')} body={t(online ? 'errorBody' : 'offline')}>
      <Button icon="refresh" onClick={retry}>
        {t('again')}
      </Button>
    </MoodNote>
  )
}
