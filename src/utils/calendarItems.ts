import type { CalendarItem } from '../components/CalendarMonth/CalendarMonth'
import type { Plan, PlannedSession } from '../types/plan'
import { sessionPoster } from './planner'
import { unitsLabel } from './schedule'

export const isCollectionPlan = (plan: Plan) =>
  plan.sourceListId?.startsWith('collection:') === true

export const chipTitle = (plan: Plan) => plan.media?.title ?? plan.title

export function toCalendarItem({ plan, session }: PlannedSession, editable = false): CalendarItem {
  return {
    key: `${plan.id}/${session.id}`,
    date: session.date,
    color: plan.color,
    title: chipTitle(plan),
    range: unitsLabel(session.units),
    time: session.time,
    status: session.status,
    posterPath: sessionPoster(plan, session.units),
    to: `/planner/${plan.id}`,
    movable: editable && session.status === 'pending',
  }
}
