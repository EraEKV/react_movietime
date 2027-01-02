import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
} from '@dnd-kit/core'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useAuth } from '../../hooks/useAuth'
import { cx } from '../../shared/lib/cx'
import Icon from '../../shared/ui/Icon/Icon'
import type { PlannedSession } from '../../types/plan'
import { addDays, formatDay } from '../../utils/calendar'
import { canEditSessions } from '../../utils/planner'
import { roleOf } from '../../utils/sharing'
import type { DropHint } from '../CalendarMonth/CalendarMonth'
import DayTicket from './DayTicket'
import { ticketKey } from './ticketKey'
import styles from './PlannerOverview.module.css'

interface WeekProps {
  /** The first of seven days. */
  from: string
  today: string
  sessions: PlannedSession[]
  onMove: (item: PlannedSession, date: string) => void
  hint: (item: PlannedSession, date: string) => DropHint
}

/**
 * Seven days: an evening with a session is a big ticket, a free one is narrow with a plus. A
 * ticket is dragged to another day; the plan's own page does the same with a button.
 */
export default function Week({ from, today, sessions, onMove, hint }: WeekProps) {
  const { t } = useTranslation(['planner', 'common'])
  const { user } = useAuth()
  const [dragged, setDragged] = useState<PlannedSession | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
  )
  const days = Array.from({ length: 7 }, (_, i) => addDays(from, i))
  const itemOf = (key: string | number) => sessions.find((item) => ticketKey(item) === key)
  const titleOf = (key: string | number) => {
    const plan = itemOf(key)?.plan
    return plan?.media?.title ?? plan?.title
  }
  const longDay = (day: string) =>
    formatDay(day, { weekday: 'long', month: 'long', day: 'numeric' })
  const announcements: Announcements = {
    onDragStart: ({ active }) => t('common:calendar.dragStart', { title: titleOf(active.id) }),
    onDragOver: ({ active, over: day }) => {
      const item = itemOf(active.id)
      return item && day ? hint(item, String(day.id)).text : undefined
    },
    onDragEnd: ({ active, over: day }) =>
      day
        ? t('common:calendar.dragEnd', {
            title: titleOf(active.id),
            day: longDay(String(day.id)),
          })
        : t('common:calendar.dragCancel', { title: titleOf(active.id) }),
    onDragCancel: ({ active }) => t('common:calendar.dragCancel', { title: titleOf(active.id) }),
  }
  const stop = () => {
    setDragged(null)
    setOver(null)
  }
  const note = dragged && over && over !== dragged.session.date ? hint(dragged, over) : null

  return (
    <DndContext
      sensors={sensors}
      accessibility={{ announcements }}
      onDragStart={({ active }) => setDragged(itemOf(active.id) ?? null)}
      onDragOver={({ over: day }) => setOver(day ? String(day.id) : null)}
      onDragCancel={stop}
      onDragEnd={({ active, over: day }) => {
        stop()
        const item = itemOf(active.id)
        if (item && day && day.id !== item.session.date) onMove(item, String(day.id))
      }}
    >
      <ol className={styles.week}>
        {days.map((day) => (
          <Day
            key={day}
            day={day}
            label={longDay(day)}
            isToday={day === today}
            items={sessions.filter((item) => item.session.date === day)}
            canMove={(item) => {
              const role = roleOf(item.plan, user)
              return item.session.status === 'pending' && role !== null && canEditSessions(role)
            }}
          />
        ))}
      </ol>
      <DragOverlay>
        {dragged && (
          <div className={styles.carried}>
            <DayTicket item={dragged} lifted />
            {note && (
              <p className={cx(styles.hint, note.warning && styles.warn)} aria-hidden="true">
                {note.text}
              </p>
            )}
          </div>
        )}
      </DragOverlay>
    </DndContext>
  )
}

interface DayProps {
  day: string
  label: string
  isToday: boolean
  items: PlannedSession[]
  canMove: (item: PlannedSession) => boolean
}

function Day({ day, label, isToday, items, canMove }: DayProps) {
  const { t } = useTranslation('planner')
  const { setNodeRef, isOver } = useDroppable({ id: day })
  const weekday = formatDay(day, { weekday: 'short' })
  const number = Number(day.slice(-2))
  if (items.length === 0) {
    return (
      <li ref={setNodeRef} className={cx(styles.free, isOver && styles.over)}>
        <Link
          to={`/planner/new?date=${day}`}
          aria-label={t('week.free', { day: label })}
          className={cx(isToday && styles.today)}
        >
          <span>{isToday ? t('today').toLowerCase() : weekday}</span>
          <b>{number}</b>
          <span className={styles.plus}>
            <Icon name="plus" size={20} />
          </span>
        </Link>
      </li>
    )
  }
  return (
    <li ref={setNodeRef} className={cx(styles.evening, isOver && styles.over)} aria-label={label}>
      <p className={cx(styles.dayName, isToday && styles.today)} aria-hidden="true">
        <b>{number}</b>
        <span>{isToday ? t('today').toLowerCase() : weekday}</span>
      </p>
      {items.map((item) => (
        <DayTicket key={ticketKey(item)} item={item} movable={canMove(item)} />
      ))}
    </li>
  )
}
