import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useActivity } from '../../hooks/useActivity'
import { useAuth } from '../../hooks/useAuth'
import { useLibrary } from '../../hooks/useLibrary'
import { useMyLists } from '../../hooks/useLists'
import { usePlans } from '../../hooks/usePlanner'
import { useProfile } from '../../hooks/useProfile'
import { useTitleBackdrop } from '../../hooks/useTitleBackdrop'
import { currentLocale } from '../../shared/i18n'
import { formatDateWith } from '../../shared/i18n/intl'
import { imageUrl } from '../../shared/api/tmdb'
import { formatNumber } from '../../shared/lib/format'
import { relativeTime } from '../../shared/lib/relativeTime'
import Avatar from '../../shared/ui/Avatar/Avatar'
import Button from '../../shared/ui/Button/Button'
import ButtonLink from '../../shared/ui/ButtonLink/ButtonLink'
import Dialog from '../../shared/ui/Dialog/Dialog'
import ErrorState from '../../shared/ui/EmptyState/ErrorState'
import Icon from '../../shared/ui/Icon/Icon'
import Skeleton from '../../shared/ui/Skeleton/Skeleton'
import { selectAvatar } from '../../store/authSlice'
import { useAppSelector } from '../../store/hooks'
import type { ActivityItem } from '../../types/activity'
import { describeActivity } from '../../utils/activity'
import { mediaHref } from '../../utils/media'
import { hoursValue, libraryStats } from '../../utils/stats'
import InviteByLink from '../Friends/InviteByLink'
import ProfileNav from '../Layout/ProfileNav'
import Cover from '../Cover/Cover'
import PosterCard from '../PosterCard/PosterCard'
import PosterRow from '../PosterRow/PosterRow'
import ListShelf from '../Shelf/ListShelf'
import styles from './NewProfile.module.css'

const RECENT_SHOWN = 6

/** /profile of the new design: a favourite film on the cover, numbers, advice, shelves, news. */
export default function ProfileOverview() {
  const { t } = useTranslation(['profile', 'common', 'friends', 'dashboard'])
  const { user } = useAuth()
  const { profile } = useProfile(user?.uid ?? null)
  const avatar = useAppSelector(selectAvatar)
  const library = useLibrary()
  const lists = useMyLists()
  const plans = usePlans()
  const activity = useActivity()
  const [inviting, setInviting] = useState(false)

  const recommended = library.entries
    .filter((entry) => entry.recommendedAt !== null)
    .toSorted((a, b) => (b.recommendedAt ?? '').localeCompare(a.recommendedAt ?? ''))
  const best = library.entries.toSorted((a, b) => (b.score ?? 0) - (a.score ?? 0))[0]
  const favourite = recommended[0] ?? best ?? null
  const backdrop = useTitleBackdrop(favourite)
  if (!user) return null

  const name = profile?.displayName || user.displayName || user.email || t('movieFan')
  const hours = hoursValue(libraryStats(library.entries).minutes)
  const pinned = (lists.data ?? []).filter((list) => list.pinned)
  const active = plans.plans?.filter((plan) => plan.status === 'active').length
  const posters = new Map(library.entries.map((entry) => [entry.key, entry.posterPath]))
  const number = (value: number | undefined) => (value === undefined ? '—' : formatNumber(value))

  return (
    <div className={styles.page}>
      <title>{t('pageTitle')}</title>
      <Cover backdropPath={backdrop} shade="bottom" className={styles.cover}>
        {null}
      </Cover>
      <header className={styles.header}>
        <span className={styles.avatar}>
          <Avatar name={name} photoUrl={user.photoURL} avatar={avatar} size={144} />
        </span>
        <div className={styles.identity}>
          <h1>{name}</h1>
          <p>
            {profile?.createdAt &&
              t('memberSince', {
                date: formatDateWith(
                  new Date(profile.createdAt),
                  { month: 'long', year: 'numeric' },
                  currentLocale(),
                ),
              })}
          </p>
        </div>
        <div className={styles.actions}>
          <Button icon="share" onClick={() => setInviting(true)}>
            {t('friends:people.invite')}
          </Button>
          <ButtonLink to="/profile/settings">{t('overview.edit')}</ButtonLink>
        </div>
      </header>
      <Dialog open={inviting} onClose={() => setInviting(false)} title={t('friends:people.invite')}>
        {inviting && <InviteByLink />}
      </Dialog>

      <ProfileNav />

      <ul className={styles.numbers} aria-label={t('counters.label')}>
        <li>
          <Link to="/dashboard" className={styles.hours}>
            <b>
              {hours.value} {hours.unit}
            </b>
            <span>{t('overview.stats')}</span>
            <Icon name="chevron-right" size={24} />
          </Link>
        </li>
        <li>
          <Link to="/library">
            <b>{library.status === 'loading' ? '—' : number(library.entries.length)}</b>
            <span>{t('counters.titlesUnit', { count: library.entries.length })}</span>
          </Link>
        </li>
        <li>
          <Link to="/library">
            <b>{number(lists.data?.length)}</b>
            <span>{t('overview.shelves', { count: lists.data?.length ?? 0 })}</span>
          </Link>
        </li>
        <li>
          <Link to="/planner">
            <b>{number(active)}</b>
            <span>{t('counters.plansUnit', { count: active ?? 0 })}</span>
          </Link>
        </li>
      </ul>

      <section aria-labelledby="my-advice">
        <h2 id="my-advice">
          <Icon name="heart" size={22} className={styles.heart} /> {t('overview.recommend')}
        </h2>
        {recommended.length > 0 ? (
          <PosterRow label={t('overview.recommend')}>
            {recommended.map((entry) => (
              <li key={entry.key}>
                <PosterCard
                  title={entry.title}
                  href={mediaHref(entry.mediaType, entry.tmdbId)}
                  posterUrl={imageUrl(entry.posterPath, 'w342')}
                  year={entry.year}
                  meta={
                    entry.score
                      ? t('friends:people.score', { score: formatNumber(entry.score) })
                      : undefined
                  }
                  rating={entry.tmdbRating}
                  placeholderIcon={entry.mediaType === 'movie' ? 'film' : 'tv'}
                />
              </li>
            ))}
          </PosterRow>
        ) : (
          <p className={styles.note}>{t('overview.noAdvice')}</p>
        )}
      </section>

      <div className={styles.columns}>
        <section aria-labelledby="my-shelves">
          <h2 id="my-shelves">{t('overview.pinned')}</h2>
          {lists.status === 'loading' ? (
            <Skeleton height={220} radius="lg" />
          ) : pinned.length > 0 ? (
            <div className={styles.shelves}>
              {pinned.map((list) => (
                <ListShelf key={list.id} list={list} />
              ))}
            </div>
          ) : (
            <p className={styles.note}>{t('overview.noPinned')}</p>
          )}
        </section>
        <section aria-labelledby="my-news">
          <h2 id="my-news">{t('overview.recent')}</h2>
          {activity.status === 'error' ? (
            <ErrorState headingLevel="h3" title={t('activity.error')} onRetry={activity.retry} />
          ) : activity.status !== 'success' ? (
            <Skeleton height={320} radius="lg" />
          ) : activity.data.length === 0 ? (
            <p className={styles.note}>{t('activity.emptyBody')}</p>
          ) : (
            <ul className={styles.recent}>
              {activity.data.slice(0, RECENT_SHOWN).map((item) => (
                <Recent
                  key={item.id}
                  item={item}
                  poster={item.mediaKey ? (posters.get(item.mediaKey) ?? null) : null}
                />
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}

function Recent({ item, poster }: { item: ActivityItem; poster: string | null }) {
  const text = describeActivity(item)
  const src = imageUrl(poster, 'w92')
  return (
    <li>
      <span className={styles.recentPoster}>
        {src ? <img src={src} alt="" loading="lazy" /> : <Icon name={text.icon} size={20} />}
      </span>
      <span className={styles.recentText}>
        <span>{[text.before.replace(/:$/, ''), text.after].filter(Boolean).join(' ')}</span>
        {text.href ? <Link to={text.href}>{text.title}</Link> : <b>{text.title}</b>}
      </span>
      <time dateTime={item.createdAt}>{relativeTime(item.createdAt)}</time>
    </li>
  )
}
