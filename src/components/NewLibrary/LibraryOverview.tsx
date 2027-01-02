import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { createSearchParams, Link, useLocation, useNavigate } from 'react-router'
import { useAuth } from '../../hooks/useAuth'
import { useLibrary } from '../../hooks/useLibrary'
import { useMyLists, useSharedLists } from '../../hooks/useLists'
import { imageUrl } from '../../shared/api/tmdb'
import { useTimedState } from '../../shared/hooks/useTimedState'
import { formatNumber, formatRuntime } from '../../shared/lib/format'
import { noticeFromState } from '../../shared/lib/notice'
import ButtonLink from '../../shared/ui/ButtonLink/ButtonLink'
import Icon from '../../shared/ui/Icon/Icon'
import ErrorState from '../../shared/ui/EmptyState/ErrorState'
import ProgressBar from '../../shared/ui/ProgressBar/ProgressBar'
import Skeleton from '../../shared/ui/Skeleton/Skeleton'
import StateTicket from '../../shared/ui/StateTicket/StateTicket'
import TextField from '../../shared/ui/TextField/TextField'
import Toast from '../../shared/ui/Toast/Toast'
import { useAppDispatch } from '../../store/hooks'
import { librarySyncRetried } from '../../store/librarySlice'
import type { LibraryEntry, LibraryStatus } from '../../types/library'
import { progressRatio, statusLabel } from '../../utils/library'
import { mediaHref } from '../../utils/media'
import ListShelf from '../Shelf/ListShelf'
import ShelfCard from '../Shelf/ShelfCard'
import styles from './LibraryOverview.module.css'

const WATCHING_SHOWN = 3
const statusPage = (status: LibraryStatus) => `/library?status=${status}`

/** The library at a glance: what is being watched, the other statuses and the shelves. */
export default function LibraryOverview() {
  const { t } = useTranslation(['library', 'common'])
  const navigate = useNavigate()
  const dispatch = useAppDispatch()
  const location = useLocation()
  const { user } = useAuth()
  const { entries, status, error } = useLibrary()
  const mine = useMyLists()
  const shared = useSharedLists()
  const [query, setQuery] = useState('')
  const [notice] = useTimedState<string>(5000, noticeFromState(location.state))

  function search(event: FormEvent) {
    event.preventDefault()
    if (query.trim()) {
      void navigate(`/library?${createSearchParams({ status: 'all', q: query.trim() })}`)
    }
  }

  const byStatus = (wanted: LibraryStatus) =>
    entries
      .filter((entry) => entry.status === wanted)
      .toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const watching = byStatus('watching')
  const planned = byStatus('plan')
  const completed = byStatus('completed')
  const dropped = byStatus('dropped')
  const scores = completed.flatMap((entry) => (entry.score ? [entry.score] : []))
  const average = scores.reduce((sum, score) => sum + score, 0) / scores.length
  const card = (wanted: LibraryStatus, list: LibraryEntry[], note: string) => (
    <ShelfCard
      to={statusPage(wanted)}
      title={statusLabel(wanted)}
      count={list.length}
      covers={list.slice(0, 3).map((entry) => entry.posterPath)}
      note={list.length > 0 ? note : t('shelf.empty')}
      muted={wanted === 'dropped'}
    />
  )

  const shelves = [
    ...(mine.data ?? []).map((list) => ({ list, foreign: false })),
    ...(shared.data ?? []).map((list) => ({ list: { ...list, pinned: false }, foreign: true })),
  ].toSorted((a, b) => Number(b.list.pinned ?? false) - Number(a.list.pinned ?? false))
  const pinned = shelves.filter(({ list }) => list.pinned)
  const others = shelves.filter(({ list }) => !list.pinned)
  const newShelf = (
    <Link to="/lists/new" className={styles.newShelf}>
      <Icon name="plus" size={28} />
      <b>{t('shelf.newShelf')}</b>
      <span>{t('shelf.newShelfNote')}</span>
    </Link>
  )

  let statuses
  if (status === 'loading') {
    statuses = (
      <div className={styles.statuses} role="status" aria-label={t('common:states.loading')}>
        <Skeleton height={218} radius="lg" />
        <div className={styles.cards}>
          <Skeleton height={298} radius="lg" />
          <Skeleton height={298} radius="lg" />
          <Skeleton height={298} radius="lg" />
        </div>
      </div>
    )
  } else if (status === 'error') {
    statuses = (
      <ErrorState
        title={t('syncError')}
        body={t('syncErrorBody', { message: error ?? '' })}
        onRetry={() => dispatch(librarySyncRetried())}
      />
    )
  } else if (entries.length === 0) {
    statuses = (
      <StateTicket
        mode="whole"
        headingLevel="h2"
        top={t('shelf.emptyTop')}
        word={t('shelf.emptyWord')}
        bottom={t('shelf.emptyBottom')}
        stub="№"
        number="0"
        title={t('shelf.emptyTitle')}
        text={t('shelf.emptyText')}
        actions={
          <ButtonLink to="/catalog" variant="primary" size="lg" icon="compass">
            {t('discover')}
          </ButtonLink>
        }
      />
    )
  } else {
    statuses = (
      <div className={styles.statuses}>
        <section className={styles.watching} aria-label={statusLabel('watching')}>
          <Link to={statusPage('watching')} className={styles.summary}>
            <b>{statusLabel('watching')}</b>
            <span>{t(watching.length > 0 ? 'shelf.continueNote' : 'shelf.empty')}</span>
            <strong>{watching.length}</strong>
          </Link>
          {watching.slice(0, WATCHING_SHOWN).map((entry) => (
            <Watching key={entry.key} entry={entry} />
          ))}
        </section>
        <div className={styles.cards}>
          {card('plan', planned, t('shelf.newest', { title: planned[0]?.title }))}
          {card(
            'completed',
            completed,
            scores.length > 0
              ? t('shelf.average', {
                  score: formatNumber(Math.round(average * 10) / 10),
                })
              : '',
          )}
          {card('dropped', dropped, t('shelf.comeBack'))}
        </div>
      </div>
    )
  }

  return (
    <section className={styles.page} aria-labelledby="library-title">
      <title>{t('pageTitle')}</title>
      <header className={styles.header}>
        <div>
          <h1 id="library-title">{t('title')}</h1>
          <p>{t('shelf.subtitle')}</p>
        </div>
        <form role="search" onSubmit={search}>
          <TextField
            label={t('shelf.search')}
            hideLabel
            type="search"
            icon="search"
            value={query}
            onChange={setQuery}
            placeholder={t('shelf.search')}
            autoComplete="off"
          />
        </form>
        <ButtonLink to="/lists/new" variant="primary" icon="plus">
          {t('shelf.newShelf')}
        </ButtonLink>
      </header>

      {statuses}

      <section aria-labelledby="my-shelves" className={styles.shelves}>
        <header>
          <h2 id="my-shelves">
            {t('shelf.shelves')} {shelves.length > 0 && <small>{shelves.length}</small>}
          </h2>
          {pinned.length > 0 && <span>{t('shelf.pinnedFirst')}</span>}
        </header>
        {!user ? (
          <div className={styles.grid}>
            <Link to="/login?redirect=/library" className={styles.newShelf}>
              <Icon name="user" size={28} />
              <b>{t('signIn')}</b>
              <span>{t('shelf.signIn')}</span>
            </Link>
          </div>
        ) : mine.status === 'error' ? (
          <ErrorState
            title={t('common:states.errorTitle')}
            body={mine.error.message}
            onRetry={mine.retry}
            headingLevel="h3"
          />
        ) : (
          <>
            {pinned.length > 0 && (
              <div className={styles.pinned}>
                {pinned.map(({ list, foreign }) => (
                  <ListShelf key={list.id} list={list} foreign={foreign} />
                ))}
              </div>
            )}
            <div className={styles.grid}>
              {mine.status === 'loading' && <Skeleton height={298} radius="lg" />}
              {others.map(({ list, foreign }) => (
                <ListShelf key={list.id} list={list} foreign={foreign} />
              ))}
              {newShelf}
            </div>
          </>
        )}
      </section>
      {notice && <Toast icon="check">{notice}</Toast>}
    </section>
  )
}

/** One of the titles in progress: where it stopped and how much is left. */
function Watching({ entry }: { entry: LibraryEntry }) {
  const { t } = useTranslation(['library', 'common'])
  const poster = imageUrl(entry.posterPath, 'w185')
  const at = entry.place ?? entry.progress
  const ratio = progressRatio(entry)
  const minute = entry.place?.minute ?? entry.stoppedAt
  const part = ratio ?? (minute && entry.runtime ? minute / entry.runtime : null)
  return (
    <Link to={mediaHref(entry.mediaType, entry.tmdbId)} className={styles.title}>
      <span className={styles.poster}>{poster && <img src={poster} alt="" loading="lazy" />}</span>
      <span className={styles.titleText}>
        <b>{entry.title}</b>
        <span>
          {at
            ? t('shelf.season', { season: at.season, episode: at.episode })
            : t(entry.mediaType === 'movie' ? 'movie' : 'series')}
        </span>
        {part !== null && (
          <span className={styles.left}>
            {minute ? formatRuntime(minute) : `${Math.round(part * 100)}%`}
            <ProgressBar value={part} label={t('item.progress', { title: entry.title })} />
          </span>
        )}
      </span>
    </Link>
  )
}
