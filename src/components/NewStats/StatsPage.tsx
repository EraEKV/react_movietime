import { useId, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { useAuth } from '../../hooks/useAuth'
import { useDashboardStats } from '../../hooks/useDashboardStats'
import { imageUrl } from '../../shared/api/tmdb'
import { cx } from '../../shared/lib/cx'
import { formatNumber, formatRating, formatRuntime } from '../../shared/lib/format'
import Banner from '../../shared/ui/Banner/Banner'
import ButtonLink from '../../shared/ui/ButtonLink/ButtonLink'
import ErrorState from '../../shared/ui/EmptyState/ErrorState'
import SegmentedControl from '../../shared/ui/SegmentedControl/SegmentedControl'
import Skeleton from '../../shared/ui/Skeleton/Skeleton'
import StateTicket from '../../shared/ui/StateTicket/StateTicket'
import type { Plan } from '../../types/plan'
import { formatDay, relativeDay, weekdayShort } from '../../utils/calendar'
import { listNames } from '../../utils/friends'
import { statusLabel } from '../../utils/library'
import { mediaHref } from '../../utils/media'
import { companyOf, sessionPoster } from '../../utils/planner'
import {
  companions,
  favouriteTime,
  hoursValue,
  longestEvening,
  parsePeriod,
  periodStart,
  scoreCounts,
  STATS_PERIODS,
  type StatsPeriod,
} from '../../utils/stats'
import ActivityCalendar from '../Dashboard/ActivityCalendar'
import Donut from '../Dashboard/Donut'
import WeeklyActivity from '../Dashboard/WeeklyActivity'
import { Company, Days, Halves, Ring, Scores, Taste } from './Charts'
import styles from './NewStats.module.css'

/** A colour keeps its meaning: "will watch" is always the third one. */
const STATUS_COLOR = {
  completed: 'var(--chart-1)',
  watching: 'var(--chart-2)',
  plan: 'var(--chart-3)',
  dropped: 'var(--border-strong)',
}
/** With fewer titles than this the charts would only show noise. */
const ENOUGH = 3
const AXES = 6
const MIN_AXES = 3
const PLANS_SHOWN = 4
const DAY_MINUTES = 1440

/** Statistics of the new design: hours and records on top, then a chart for every question. */
export default function StatsPage() {
  const { t } = useTranslation(['dashboard', 'common', 'library'])
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const period = parsePeriod(params.get('period'))
  const { today, library, genres, plans } = useDashboardStats(period)
  const start = periodStart(period, today)
  const { stats, entries } = library
  const sessions = plans.sessions ?? []

  const title = <title>{t('stats.pageTitle')}</title>
  if (library.status === 'error') {
    return (
      <>
        {title}
        <ErrorState title={t('libraryError')} body={t('retryBody')} onRetry={library.retry} />
      </>
    )
  }
  if (library.status === 'loading' || plans.status === 'loading') {
    return (
      <div className={styles.page} role="status" aria-label={t('loading')}>
        {title}
        <h1>{t('title')}</h1>
        <div className={styles.grid}>
          <div className={styles.hero}>
            <Skeleton height={300} radius="lg" />
          </div>
          <Skeleton height={300} radius="lg" />
          <div className={styles.wide}>
            <Skeleton height={380} radius="lg" />
          </div>
          <Skeleton height={380} radius="lg" />
        </div>
      </div>
    )
  }

  const evenings = longestEvening(sessions, null, today)
  const enough = period !== 'all' || stats.completed >= ENOUGH || evenings !== null
  if (!enough) {
    return (
      <>
        {title}
        <StateTicket
          mode="whole"
          top={`Movietime · ${t('title')}`}
          word={`${stats.completed}/${ENOUGH}`}
          bottom={t('stats.soonTicket')}
          stub={t('stats.soonStub')}
          number="1"
          title={t('stats.soonTitle')}
          text={t('stats.soonBody')}
          actions={
            <ButtonLink to="/" variant="primary">
              {t('stats.soonAction')}
            </ButtonLink>
          }
        />
      </>
    )
  }

  const hours = hoursValue(stats.minutes)
  const long = longestEvening(sessions, start, today)
  const time = favouriteTime(sessions, start, today)
  const best = entries
    .filter((entry) => entry.score !== null)
    .toSorted((a, b) => (b.score ?? 0) - (a.score ?? 0) || b.updatedAt.localeCompare(a.updatedAt))
  const favourite = best[0]
  const posters = entries
    .filter((entry) => entry.status === 'completed' && entry.posterPath)
    .toSorted((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''))
    .slice(0, 4)
  const scores = scoreCounts(entries)
  const axes = genres.bars.slice(0, AXES)
  const company = companions(sessions, start, today, (plan) => companyOf(plan, user))
  const weekdays = plans.weekdays ?? []
  const topDay = weekdays.toSorted((a, b) => b.count - a.count)[0]
  const weeks = plans.weeks ?? []
  const inWeeks = weeks.reduce((sum, week) => sum + week.count, 0)

  return (
    <div className={styles.page}>
      {title}
      <header className={styles.header}>
        <h1>{t('title')}</h1>
        <SegmentedControl<StatsPeriod>
          label={t('period')}
          options={STATS_PERIODS}
          value={period}
          onChange={(next) =>
            setParams((before) => {
              const changed = new URLSearchParams(before)
              if (next === 'all') changed.delete('period')
              else changed.set('period', next)
              return changed
            })
          }
        />
      </header>

      {library.isGuest && (
        <Banner
          action={
            <ButtonLink to="/login?redirect=/dashboard" size="sm">
              {t('signIn')}
            </ButtonLink>
          }
        >
          {t('guestBanner')}
        </Banner>
      )}

      <div className={styles.grid}>
        <Link to="/library?status=completed" className={cx(styles.card, styles.hero, styles.hours)}>
          <span className={styles.fan} aria-hidden="true">
            {posters.map((entry) => (
              <img key={entry.key} src={imageUrl(entry.posterPath, 'w342') ?? ''} alt="" />
            ))}
          </span>
          <span>{t('stats.withCinema')}</span>
          <strong>
            {hours.value}{' '}
            {stats.minutes >= 60 ? t('stats.hours', { count: Number(hours.value) }) : hours.unit}
          </strong>
          <span>
            {stats.minutes >= DAY_MINUTES
              ? t('stats.nonstop', { days: formatRating(stats.minutes / DAY_MINUTES) })
              : t('tiles.hoursHint')}
          </span>
        </Link>

        <ChartCard title={t('stats.library')}>
          <Donut
            parts={library.byStatus
              .toSorted(
                (a, b) =>
                  Object.keys(STATUS_COLOR).indexOf(a.value) -
                  Object.keys(STATUS_COLOR).indexOf(b.value),
              )
              .map((bar) => ({
                ...bar,
                label: statusLabel(bar.value),
                color: STATUS_COLOR[bar.value],
                href: `/library?status=${bar.value}`,
              }))}
          />
        </ChartCard>

        {(long || time || favourite) && (
          <div className={styles.records}>
            {long && (
              <Record
                label={t('stats.longest')}
                value={formatRuntime(long.minutes) ?? ''}
                note={[
                  formatDay(long.day, { day: 'numeric', month: 'long' }),
                  listNames(
                    long.titles.map((name) => `«${name}»`),
                    2,
                  ),
                ].join(', ')}
              />
            )}
            {time && (
              <Record
                label={t('stats.time')}
                value={time.time}
                note={t('stats.timeNote', { count: time.count, total: time.total })}
              />
            )}
            {favourite && (
              <Record
                label={t('stats.best')}
                value={formatNumber(favourite.score ?? 0)}
                note={favourite.title}
                to={mediaHref(favourite.mediaType, favourite.tmdbId)}
                poster={imageUrl(favourite.posterPath, 'w185')}
              />
            )}
          </div>
        )}

        {axes.length >= MIN_AXES && (
          <ChartCard title={t('stats.taste')} note={t('stats.tasteNote')}>
            <Taste genres={axes} />
          </ChartCard>
        )}
        {inWeeks > 0 && (
          <ChartCard
            title={t('cards.weeks')}
            note={t('stats.weeksNote', { count: inWeeks })}
            className={styles.wide}
          >
            <WeeklyActivity weeks={weeks} color="var(--chart-5)" height={260} />
          </ChartCard>
        )}

        {scores.length > 0 && (
          <ChartCard
            title={t('stats.scores')}
            note={t('stats.scoresNote', { score: formatRating(stats.averageScore) })}
            to="/library?sort=score"
          >
            <Scores counts={scores} />
          </ChartCard>
        )}
        {entries.length > 0 && (
          <ChartCard title={t('cards.split')}>
            <Halves
              parts={library.byType.toReversed().map((part) => ({
                ...part,
                label: t(part.value === 'tv' ? 'library:types.tv' : 'library:types.movie'),
                color: part.value === 'tv' ? 'var(--chart-4)' : 'var(--chart-3)',
                to: `/library?type=${part.value}`,
              }))}
            />
          </ChartCard>
        )}
        {topDay && topDay.count > 0 && (
          <ChartCard
            title={t('stats.days')}
            note={t('stats.daysNote', {
              day: weekdayShort(Number(topDay.value) as 0),
              count: topDay.count,
            })}
          >
            <Days days={weekdays} />
          </ChartCard>
        )}

        {sessions.some(({ session }) => session.status === 'done') && (
          <ChartCard title={t('stats.year')} className={styles.wide}>
            <ActivityCalendar sessions={sessions} today={today} />
          </ChartCard>
        )}
        {company.people.length > 0 && (
          <ChartCard
            title={t('stats.company')}
            note={t('stats.companyNote', { count: company.total })}
          >
            <Company {...company} />
          </ChartCard>
        )}

        {plans.status === 'error' && (
          <div className={styles.full}>
            <ErrorState
              headingLevel="h2"
              title={t('plansError')}
              body={t('retryBody')}
              onRetry={plans.retry}
            />
          </div>
        )}
        {plans.active && plans.active.length > 0 && (
          <ChartCard title={t('stats.plans')} className={styles.full}>
            <ul className={styles.plans}>
              {plans.active.slice(0, PLANS_SHOWN).map((plan, i) => (
                <PlanRow
                  key={plan.id}
                  plan={plan}
                  poster={
                    sessionPoster(
                      plan,
                      sessions.find((item) => item.plan.id === plan.id)?.session.units ?? [],
                    ) ?? null
                  }
                  today={today}
                  color={i % 2 === 0 ? 'var(--chart-5)' : 'var(--chart-2)'}
                />
              ))}
            </ul>
          </ChartCard>
        )}
      </div>
      {period !== 'all' && <p className={styles.periodNote}>{t('periodNote')}</p>}
    </div>
  )
}

interface ChartCardProps {
  title: string
  note?: string
  /** Where the heading leads: the library with what the chart is about. */
  to?: string
  className?: string
  children: ReactNode
}

function ChartCard({ title, note, to, className, children }: ChartCardProps) {
  const id = useId()
  return (
    <section className={cx(styles.card, className)} aria-labelledby={id}>
      <h2 id={id}>{to ? <Link to={to}>{title}</Link> : title}</h2>
      {note && <p>{note}</p>}
      <div className={styles.chart}>{children}</div>
    </section>
  )
}

interface RecordProps {
  label: string
  value: string
  note: string
  to?: string
  poster?: string | null
}

/** One fact on a bright tile: the same colours in both themes. */
function Record({ label, value, note, to, poster }: RecordProps) {
  const content = (
    <>
      <span>{label}</span>
      <strong>{value}</strong>
      <span>{note}</span>
      {poster && <img src={poster} alt="" />}
    </>
  )
  return to ? (
    <Link to={to} className={styles.record}>
      {content}
    </Link>
  ) : (
    <div className={styles.record}>{content}</div>
  )
}

const PLAN_RING = 60

function PlanRow({
  plan,
  poster,
  today,
  color,
}: {
  plan: Plan
  poster: string | null
  today: string
  color: string
}) {
  const { t } = useTranslation('dashboard')
  const src = imageUrl(poster, 'w92')
  return (
    <li>
      <Link to={`/planner/${plan.id}`}>
        <span className={styles.planPoster}>{src && <img src={src} alt="" loading="lazy" />}</span>
        <span className={styles.planText}>
          <b>{plan.media?.title ?? plan.title}</b>
          <span>
            {plan.nextDate
              ? t('cards.nextSession', { day: relativeDay(plan.nextDate, today) })
              : t('cards.noNext')}
          </span>
        </span>
        <span className={styles.planRing}>
          <svg width={PLAN_RING} height={PLAN_RING} aria-hidden="true">
            <Ring
              radius={PLAN_RING / 2 - 3}
              center={PLAN_RING / 2}
              width={6}
              share={plan.totalUnits ? plan.doneUnits / plan.totalUnits : 0}
              color={color}
            />
          </svg>
          <b>
            {plan.doneUnits}/{plan.totalUnits}
          </b>
        </span>
      </Link>
    </li>
  )
}
