import { useTranslation } from 'react-i18next'
import { imageUrl } from '../../shared/api/tmdb'
import { cx } from '../../shared/lib/cx'
import type { AuthUser } from '../../types/auth'
import type { PlannedSession } from '../../types/plan'
import { addDays, formatDay, relativeDay } from '../../utils/calendar'
import { listNames } from '../../utils/friends'
import { companyOf, sessionPoster, stubOf } from '../../utils/planner'
import Ticket from '../Ticket/Ticket'
import { ticketKey } from './ticketKey'
import styles from './PlannerOverview.module.css'

const SHOWN = 12

/** Phones: seven days in a strip, under it the coming evenings as tickets, day by day. */
export default function PlanTickets({
  sessions,
  today,
  user,
}: {
  sessions: PlannedSession[]
  today: string
  user: AuthUser | null
}) {
  const { t } = useTranslation(['planner', 'home'])
  const coming = sessions
    .filter(({ session }) => session.date >= today && session.status === 'pending')
    .slice(0, SHOWN)
  const days = [...new Set(coming.map(({ session }) => session.date))]
  const strip = Array.from({ length: 7 }, (_, i) => addDays(today, i))
  return (
    <div className={styles.list}>
      <ol className={styles.strip}>
        {strip.map((day) => {
          const busy = days.includes(day)
          const name = formatDay(day, { weekday: 'long', month: 'long', day: 'numeric' })
          return (
            <li key={day}>
              <a
                href={busy ? `#day-${day}` : undefined}
                aria-label={name}
                className={cx(day === today && styles.now, busy && styles.dotted)}
              >
                <span>{formatDay(day, { weekday: 'short' })}</span>
                <b>{Number(day.slice(-2))}</b>
              </a>
            </li>
          )
        })}
      </ol>
      {days.map((day) => (
        <section key={day} id={`day-${day}`} aria-label={relativeDay(day, today)}>
          <h3>
            {relativeDay(day, today) ===
            formatDay(day, { weekday: 'short', month: 'short', day: 'numeric' })
              ? formatDay(day, { weekday: 'long', month: 'long', day: 'numeric' })
              : relativeDay(day, today)}
          </h3>
          {coming
            .filter(({ session }) => session.date === day)
            .map((item) => {
              const { plan, session } = item
              const stub = stubOf(session)
              const people = companyOf(plan, user)
              return (
                <Ticket
                  key={ticketKey(item)}
                  to={`/planner/${plan.id}`}
                  title={plan.media?.title ?? session.units[0]?.title ?? plan.title}
                  posterUrl={imageUrl(sessionPoster(plan, session.units), 'w342')}
                  day={relativeDay(day, today)}
                  time={session.time}
                  kind={t(
                    stub.isEpisode ? 'home:tonight.tickets.episode' : 'home:tonight.tickets.film',
                  )}
                  number={stub.number}
                  people={people}
                  company={
                    people.length > 0 ? listNames(people, 2) : t('home:tonight.tickets.alone')
                  }
                />
              )
            })}
        </section>
      ))}
    </div>
  )
}
