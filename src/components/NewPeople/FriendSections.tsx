import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useFriendLibrary, useFriendLists } from '../../hooks/useFriends'
import { useLibrary } from '../../hooks/useLibrary'
import { imageUrl } from '../../shared/api/tmdb'
import { formatNumber } from '../../shared/lib/format'
import ButtonLink from '../../shared/ui/ButtonLink/ButtonLink'
import ErrorState from '../../shared/ui/EmptyState/ErrorState'
import Icon from '../../shared/ui/Icon/Icon'
import Skeleton from '../../shared/ui/Skeleton/Skeleton'
import type { ListsReach } from '../../services/listsService'
import { LIBRARY_STATUSES } from '../../utils/library'
import { mediaHref } from '../../utils/media'
import PosterCard from '../PosterCard/PosterCard'
import PosterRow, { PosterRowSkeleton } from '../PosterRow/PosterRow'
import ListShelf from '../Shelf/ListShelf'
import ShelfCard from '../Shelf/ShelfCard'
import styles from './NewPeople.module.css'

const BOTH_SHOWN = 10

/** What a close friend's library says: recommendations, titles in common, statuses. */
export function CloseLibrary({ uid }: { uid: string }) {
  const { t } = useTranslation('friends')
  const theirs = useFriendLibrary(uid)
  const { entries: mine } = useLibrary()
  if (theirs.status === 'error') {
    return <ErrorState title={t('page.libraryError')} onRetry={theirs.retry} headingLevel="h3" />
  }
  if (!theirs.data) return <PosterRowSkeleton />
  const newest = theirs.data.toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const recommended = newest
    .filter((entry) => entry.recommendedAt !== null)
    .toSorted((a, b) => (b.recommendedAt ?? '').localeCompare(a.recommendedAt ?? ''))
  const own = new Map(mine.map((entry) => [entry.key, entry]))
  // Titles neither has finished are good for tonight, so they come first.
  const both = newest
    .filter((entry) => own.has(entry.key))
    .toSorted((a, b) => Number(a.status === 'completed') - Number(b.status === 'completed'))
  const tonight = both.find(
    (entry) => entry.status !== 'completed' && own.get(entry.key)?.status !== 'completed',
  )

  return (
    <>
      {recommended.length > 0 && (
        <section aria-labelledby="recommends">
          <h2 id="recommends">
            <Icon name="heart" size={22} className={styles.heart} /> {t('people.recommends')}{' '}
            <small>{recommended.length}</small>
          </h2>
          <PosterRow label={t('people.recommends')}>
            {recommended.map((entry) => (
              <li key={entry.key}>
                <PosterCard
                  title={entry.title}
                  href={mediaHref(entry.mediaType, entry.tmdbId)}
                  posterUrl={imageUrl(entry.posterPath, 'w342')}
                  year={entry.year}
                  meta={
                    entry.score
                      ? t('people.score', { score: formatNumber(entry.score) })
                      : undefined
                  }
                  rating={entry.tmdbRating}
                  placeholderIcon={entry.mediaType === 'movie' ? 'film' : 'tv'}
                />
              </li>
            ))}
          </PosterRow>
        </section>
      )}
      {both.length > 0 && (
        <section className={styles.both} aria-labelledby="in-both">
          <header>
            <h2 id="in-both">
              {t('people.both')} <small>{both.length}</small>
            </h2>
            {tonight && (
              <ButtonLink to={mediaHref(tonight.mediaType, tonight.tmdbId)}>
                {t('people.pickTonight')}
              </ButtonLink>
            )}
          </header>
          <ul>
            {both.slice(0, BOTH_SHOWN).map((entry) => {
              const src = imageUrl(entry.posterPath, 'w185')
              return (
                <li key={entry.key}>
                  <Link
                    to={mediaHref(entry.mediaType, entry.tmdbId)}
                    aria-label={entry.title}
                    title={entry.title}
                  >
                    {src ? <img src={src} alt="" loading="lazy" /> : entry.title}
                  </Link>
                </li>
              )
            })}
            {both.length > BOTH_SHOWN && (
              <li className={styles.moreBoth}>
                {t('people.more', { count: both.length - BOTH_SHOWN })}
              </li>
            )}
          </ul>
        </section>
      )}
      <section aria-labelledby="their-statuses">
        <h2 id="their-statuses">{t('people.statuses')}</h2>
        <div className={styles.statuses}>
          {LIBRARY_STATUSES.map((status) => {
            const list = newest.filter((entry) => entry.status === status.value)
            return (
              <ShelfCard
                key={status.value}
                to={`/friends/${uid}?tab=library&status=${status.value}`}
                title={status.label}
                count={list.length}
                covers={list.slice(0, 3).map((entry) => entry.posterPath)}
                muted={status.value === 'dropped'}
              />
            )
          })}
        </div>
      </section>
    </>
  )
}

/** Shelves a friend lets you see; the pinned ones first and wide. */
export function FriendShelves({ uid, reach }: { uid: string; reach: ListsReach }) {
  const { t } = useTranslation('friends')
  const lists = useFriendLists(uid, reach)
  return (
    <section aria-labelledby="their-shelves">
      <h2 id="their-shelves">{t('people.shelves')}</h2>
      {lists.status === 'error' ? (
        <ErrorState title={t('page.listsError')} onRetry={lists.retry} headingLevel="h3" />
      ) : !lists.data ? (
        <Skeleton height={280} radius="lg" />
      ) : lists.data.length === 0 ? (
        <p className={styles.note}>
          {t(reach === 'close' ? 'page.noLists' : 'page.noPublicLists')}
        </p>
      ) : (
        <div className={styles.shelves}>
          {lists.data
            .toSorted((a, b) => Number(b.pinned ?? false) - Number(a.pinned ?? false))
            .map((list) => (
              <ListShelf key={list.id} list={{ ...list, roles: {} }} />
            ))}
        </div>
      )}
    </section>
  )
}
