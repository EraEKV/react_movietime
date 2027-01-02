import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { imageUrl } from '../../shared/api/tmdb'
import { cx } from '../../shared/lib/cx'
import type { PlannedSession } from '../../types/plan'
import { formatDay, monthOf, WEEK_ORDER, weekdayShort, type MonthRef } from '../../utils/calendar'
import { sessionPoster } from '../../utils/planner'
import styles from './PlannerOverview.module.css'

interface PosterMonthProps {
  month: MonthRef
  days: string[]
  today: string
  sessions: PlannedSession[]
}

/** A month of pictures: a day with a session shows its poster and time and opens the plan. */
export default function PosterMonth({ month, days, today, sessions }: PosterMonthProps) {
  const { t } = useTranslation('planner')
  return (
    <div className={styles.month}>
      {WEEK_ORDER.map((day) => (
        <span key={day} className={styles.weekday} aria-hidden="true">
          {weekdayShort(day)}
        </span>
      ))}
      {days.map((day) => {
        if (monthOf(day).month !== month.month) return <span key={day} aria-hidden="true" />
        const items = sessions.filter((item) => item.session.date === day)
        const first = items[0]
        const name = formatDay(day, { weekday: 'long', month: 'long', day: 'numeric' })
        const src = first && imageUrl(sessionPoster(first.plan, first.session.units), 'w342')
        const label = first
          ? [
              name,
              ...items.map(
                ({ plan, session }) => `${session.time} ${plan.media?.title ?? plan.title}`,
              ),
            ].join(', ')
          : t('week.free', { day: name })
        const past = day < today
        const content = (
          <>
            {src && <img src={src} alt="" loading="lazy" />}
            <b className={styles.date}>{Number(day.slice(-2))}</b>
            {first && (
              <span className={styles.time}>
                {items.length > 1 ? `+${items.length}` : first.session.time}
              </span>
            )}
          </>
        )
        const className = cx(
          styles.cell,
          day === today && styles.now,
          past && styles.pastCell,
          first && styles.filled,
        )
        return past && !first ? (
          <span key={day} className={className}>
            {content}
          </span>
        ) : (
          <Link
            key={day}
            to={first ? `/planner/${first.plan.id}` : `/planner/new?date=${day}`}
            aria-label={label}
            className={className}
          >
            {content}
          </Link>
        )
      })}
    </div>
  )
}
