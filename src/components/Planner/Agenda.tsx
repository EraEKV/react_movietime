import { useTranslation } from 'react-i18next'
import type { PlannedSession } from '../../types/plan'
import { monthKey, monthOf, relativeDay, type MonthRef } from '../../utils/calendar'
import { toCalendarItem } from '../../utils/calendarItems'
import SessionChip from '../SessionChip/SessionChip'
import styles from './Agenda.module.css'

/** Phones: the month's sessions grouped by day (from today on in the current month). */
export default function Agenda({
  sessions,
  today,
  month,
}: {
  sessions: PlannedSession[]
  today: string
  month: MonthRef
}) {
  const { t } = useTranslation('planner')
  const current = monthKey(month) === monthKey(monthOf(today))
  const inMonth = sessions.filter(
    (s) =>
      monthKey(monthOf(s.session.date)) === monthKey(month) &&
      (!current || s.session.date >= today),
  )
  if (inMonth.length === 0) {
    return <p className={styles.empty}>{t(current ? 'noMoreMonth' : 'noneMonth')}</p>
  }
  const days = new Map<string, PlannedSession[]>()
  for (const s of inMonth) days.set(s.session.date, [...(days.get(s.session.date) ?? []), s])

  return (
    <ol className={styles.agenda}>
      {[...days].map(([day, list]) => (
        <li key={day} className={styles.agendaDay}>
          <h3 className={styles.agendaTitle}>{relativeDay(day, today)}</h3>
          <ul className={styles.agendaList}>
            {list.map((item) => {
              const chip = toCalendarItem(item)
              return (
                <li key={chip.key}>
                  <SessionChip
                    color={chip.color}
                    title={chip.title}
                    range={chip.range}
                    time={chip.time}
                    status={chip.status}
                    posterPath={chip.posterPath}
                    to={chip.to}
                  />
                </li>
              )
            })}
          </ul>
        </li>
      ))}
    </ol>
  )
}
