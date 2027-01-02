import { lazy, Suspense, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { createSearchParams, useNavigate, useSearchParams } from 'react-router'
import Deck, { DeckSkeleton } from '../components/Deck/Deck'
import ContinueWatching from '../components/Home/ContinueWatching'
import { NewTicket } from '../components/Ticket/Ticket'
import Caption from '../components/Tonight/Caption'
import MoodBar from '../components/Tonight/MoodBar'
import styles from '../components/Tonight/Tonight.module.css'
import { watchLink } from '../components/Tonight/watchLink'
import WhatsOn from '../components/Tonight/WhatsOn'
import { useAuth } from '../hooks/useAuth'
import { useEvening } from '../hooks/useEvening'
import { useExperiment } from '../hooks/useExperiment'
import { useLibrary } from '../hooks/useLibrary'
import { useMoodSearch } from '../hooks/useMoodSearch'
import { usePosterTint } from '../hooks/usePosterTint'
import { useSearchOnTop } from '../hooks/useSearchOnTop'
import { useTheme } from '../hooks/useTheme'
import { MoodLimitError } from '../services/moodService'
import { endpoints } from '../shared/api/tmdb'
import { useFetch } from '../shared/hooks/useFetch'
import { useMediaQuery } from '../shared/hooks/useMediaQuery'
import { useTimedState } from '../shared/hooks/useTimedState'
import { cx } from '../shared/lib/cx'
import ActionButton from '../shared/ui/ActionButton/ActionButton'
import Button from '../shared/ui/Button/Button'
import ButtonLink from '../shared/ui/ButtonLink/ButtonLink'
import SectionLink from '../shared/ui/SectionHeader/SectionLink'
import SegmentedControl from '../shared/ui/SegmentedControl/SegmentedControl'
import { loadFront, loadRefused, saveFront, saveRefused } from '../storage/deckStorage'
import { loadHomeShape } from '../storage/homeShapeStorage'
import type { MediaKey } from '../types/media'
import type { MovieListItem, Paginated, SeriesListItem } from '../types/tmdb'
import { KINDS, LENGTHS, type DeckTitle, type Kind, type Length } from '../utils/deck'
import { summaryToListMedia } from '../utils/lists'

const Tickets = lazy(() => import('../components/Tonight/Tickets'))
const TogetherAction = lazy(() => import('../components/Tonight/TogetherAction'))

const UNDO_MS = 8000
/** As long as an answered card flies away (Deck.module.css). */
const LEAVE_MS = 400

const oneOf = <T extends string>(all: readonly T[], value: string | null, usual: T): T =>
  all.find((item) => item === value) ?? usual

/**
 * Home: a wish, a deck of titles to pick one for tonight, tickets and what
 * others watch. The background of the whole page follows the poster in front.
 */
export default function TonightPage() {
  const { t } = useTranslation(['home', 'common', 'mood'])
  const navigate = useNavigate()
  const { user, status: auth } = useAuth()
  const { theme } = useTheme()
  const library = useLibrary()
  const [last] = useState(loadHomeShape)
  const signedIn = auth === 'loading' ? last.signedIn === true : Boolean(user)

  // The wish and the filters live in the address: Back returns to the same deck.
  const [params, setParams] = useSearchParams()
  const kind = oneOf(KINDS, params.get('kind'), 'all')
  const length = oneOf(LENGTHS, params.get('time'), 'any')
  const alone = params.get('who') === 'one'
  const filtered = kind !== 'all' || length !== 'any'
  const setFilters = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    for (const [name, value] of Object.entries(changes)) {
      if (value) next.set(name, value)
      else next.delete(name)
    }
    setParams(next, { replace: true, preventScrollReset: true })
  }
  const [filtersOpen, setFiltersOpen] = useState(filtered)
  const filtersId = useId()
  const searchOnTop = useSearchOnTop()

  // The search asks a service outside: only with an account and only after agreeing to it.
  const canAsk = useExperiment('mood') && signedIn
  const mood = useMoodSearch(canAsk)
  const search = (query: string) => {
    if (canAsk) {
      mood.search(query)
      // The answer is the deck.
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
    // That page says what is missing and keeps the words.
    else if (query) void navigate(`/mood?${createSearchParams({ q: query })}`)
  }

  const trendingMovies = useFetch<Paginated<MovieListItem>>(endpoints.trending('movie'))
  const trendingSeries = useFetch<Paginated<SeriesListItem>>(endpoints.trending('tv'))
  const [refused, setRefused] = useState(loadRefused)
  const evening = useEvening({ kind, length, trendingMovies, trendingSeries, mood, refused })

  const [frontKey, setFrontKey] = useState(loadFront)
  const titles = evening.titles
  const index = Math.max(
    0,
    titles.findIndex((item) => item.key === frontKey),
  )
  const front = titles[index] ?? null
  const around = [1, -1, 2].map((by) => titles[(index + by + titles.length) % titles.length])
  usePosterTint(
    front?.posterPath,
    around.map((item) => item?.posterPath),
    theme,
  )

  const [gone, setGone] = useTimedState<{ title: DeckTitle; side: 'left' | 'right' }>(LEAVE_MS)
  const [message, setMessage, clearMessage] = useTimedState<{ text: string; undo: () => void }>(
    UNDO_MS,
  )

  function bring(key: MediaKey) {
    setFrontKey(key)
    saveFront(key)
  }

  /** The front card leaves the deck to a side and the next one takes its place. */
  function answer(title: DeckTitle, side: 'left' | 'right') {
    const next = titles[(index + 1) % titles.length]
    if (next && next.key !== title.key) bring(next.key)
    setGone({ title, side })
  }

  function skip() {
    if (!front) return
    const title = front
    answer(title, 'left')
    const keep = (change: (keys: MediaKey[]) => MediaKey[]) => {
      // From storage: an Undo pressed later must not bring back what was answered since.
      const keys = change(loadRefused())
      saveRefused(keys)
      setRefused(keys)
    }
    keep((keys) => [...keys, title.key])
    setMessage({
      text: t('tonight.skipped', { title: title.title }),
      undo: () => {
        keep((keys) => keys.filter((key) => key !== title.key))
        bring(title.key)
      },
    })
  }

  function save() {
    if (!front || library.status !== 'ready') return
    const title = front
    answer(title, 'right')
    void library.add({ ...summaryToListMedia(title), runtime: null, totalEpisodes: null }, 'plan')
    setMessage({
      text: t('tonight.saved', { title: title.title }),
      undo: () => {
        void library.remove(title.key)
        bring(title.key)
      },
    })
  }

  const phone = useMediaQuery('(hover: none) and (pointer: coarse)')
  // Rooms are for a computer and for those who turned them on (see TogetherButton).
  const canTogether = useExperiment('together') && Boolean(user?.emailVerified) && !phone
  const plainWatch = front && (
    <ActionButton
      tone="main"
      icon="play"
      title={t('tonight.watch')}
      note={t('tonight.watchNote')}
      {...watchLink(front)}
    />
  )

  const deck = (
    <div key="deck">
      {evening.status === 'loading' && (
        <div>
          <DeckSkeleton label={t('common:states.loading')} />
          <h1 className="sr-only">{t('heading')}</h1>
          <div className={styles.captionRoom} />
        </div>
      )}
      {evening.status === 'ready' && front && (
        <div>
          <Deck
            titles={titles}
            front={index}
            onFront={(next) => {
              const title = titles[next]
              if (title) bring(title.key)
            }}
            onSkip={skip}
            onSave={save}
            gone={gone}
            dimmed={mood.loading}
          />
          <Caption title={front} />
          <div className={styles.actions}>
            <ActionButton
              icon="x"
              title={t('tonight.skip')}
              note={t('tonight.skipNote')}
              onClick={skip}
            />
            {canTogether && !alone ? (
              <Suspense fallback={plainWatch}>
                <TogetherAction action={watchLink(front)} alone={plainWatch} />
              </Suspense>
            ) : (
              plainWatch
            )}
            <ActionButton
              tone="save"
              icon="bookmark"
              title={t('tonight.save')}
              note={t('tonight.saveNote')}
              disabled={library.status !== 'ready'}
              onClick={save}
            />
          </div>
          <p className={styles.message} role="status">
            {message ? (
              <>
                <span>{message.text}</span>
                <button
                  type="button"
                  onClick={() => {
                    message.undo()
                    clearMessage()
                  }}
                >
                  {t('common:actions.undo')}
                </button>
              </>
            ) : (
              <span className={styles.hint}>{t('tonight.hint')}</span>
            )}
          </p>
        </div>
      )}
      {(evening.status === 'error' || (evening.status === 'ready' && !front)) && (
        <div className={styles.nothing}>
          <h1>{t(evening.status === 'error' ? 'tonight.error' : 'tonight.emptyTitle')}</h1>
          {evening.status === 'ready' && <p>{t('tonight.emptyBody')}</p>}
          <div className={styles.nothingActions}>
            {evening.status === 'error' ? (
              <Button variant="primary" icon="refresh" onClick={evening.reload}>
                {t('common:actions.tryAgain')}
              </Button>
            ) : (
              filtered && (
                <Button variant="primary" onClick={() => setFilters({ kind: null, time: null })}>
                  {t('tonight.reset')}
                </Button>
              )
            )}
            <ButtonLink to="/catalog">{t('tonight.catalog')}</ButtonLink>
          </div>
        </div>
      )}
    </div>
  )
  const controls = (
    <div key="controls" className={styles.controls}>
      <MoodBar
        key={mood.query}
        query={mood.query}
        loading={mood.loading}
        onSearch={search}
        labels={mood.request.status === 'success' ? mood.request.data.labels : null}
        onRemoveLabel={mood.removeLabel}
        chosen={mood.chosen}
        onRefine={mood.toggleRefine}
        filtersOpen={filtersOpen}
        onToggleFilters={() => setFiltersOpen(!filtersOpen)}
        filtersId={filtersId}
      />
      <div id={filtersId} className={cx(styles.filters, filtersOpen && styles.open)}>
        <SegmentedControl<Kind>
          label={t('tonight.kind.label')}
          value={kind}
          onChange={(value) => setFilters({ kind: value === 'all' ? null : value })}
          options={KINDS.map((value) => ({ value, label: t(`tonight.kind.${value}`) }))}
        />
        <SegmentedControl<Length>
          label={t('tonight.time.label')}
          value={length}
          onChange={(value) => setFilters({ time: value === 'any' ? null : value })}
          options={LENGTHS.map((value) => ({ value, label: t(`tonight.time.${value}`) }))}
        />
        {canTogether && (
          <SegmentedControl
            label={t('tonight.who.label')}
            value={alone ? 'one' : 'two'}
            onChange={(value) => setFilters({ who: value === 'one' ? 'one' : null })}
            options={(['one', 'two'] as const).map((value) => ({
              value,
              label: t(`tonight.who.${value}`),
            }))}
          />
        )}
      </div>
      <SearchNote mood={mood} />
    </div>
  )

  return (
    <div className={styles.page} data-search={searchOnTop ? 'top' : 'below'}>
      <title>{t('pageTitle')}</title>

      {/* Keys: what was typed survives when the two change places. */}
      {searchOnTop ? [controls, deck] : [deck, controls]}

      <section aria-labelledby="tickets">
        <div className={styles.rowHeader}>
          <h2 id="tickets">{t('tonight.tickets.title')}</h2>
          {signedIn && <SectionLink to="/planner">{t('tonight.tickets.all')}</SectionLink>}
        </div>
        {user ? (
          <Suspense fallback={<TicketsRoom count={last.tickets ?? 0} />}>
            <Tickets expected={last.tickets ?? 0} />
          </Suspense>
        ) : (
          <TicketsRoom count={signedIn ? (last.tickets ?? 0) : 0} />
        )}
      </section>

      <ContinueWatching />
      <WhatsOn movies={trendingMovies} series={trendingSeries} />
    </div>
  )
}

/** The room of the tickets before their chunk is here, so that nothing below moves. */
function TicketsRoom({ count }: { count: number }) {
  return (
    <div className={styles.tickets}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={styles.ticketRoom} />
      ))}
      <NewTicket to="/planner/new" />
    </div>
  )
}

/** What came of the search, when it isn't a deck. */
function SearchNote({ mood }: { mood: ReturnType<typeof useMoodSearch> }) {
  const { t, i18n } = useTranslation(['home', 'mood'])
  const { request, loading, query } = mood
  if (!query) return null
  let text: string | null = null
  if (loading) text = t('mood:loading')
  else if (request.status === 'error') {
    text =
      request.error instanceof MoodLimitError
        ? t('tonight.limit', {
            time: new Date(request.error.resetsAt).toLocaleTimeString(i18n.language, {
              hour: '2-digit',
              minute: '2-digit',
            }),
          })
        : t('tonight.searchFailed')
  } else if (request.status === 'success' && !request.data.understood) text = t('tonight.confused')
  else if (request.status === 'success' && request.data.items.length === 0) {
    text = t('tonight.emptyMood')
  }
  return (
    text && (
      <p className={styles.note} role={request.status === 'error' ? 'alert' : 'status'}>
        {text}
      </p>
    )
  )
}
