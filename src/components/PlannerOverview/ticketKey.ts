import type { PlannedSession } from '../../types/plan'

/** One session of one plan: session ids repeat between plans. */
export const ticketKey = ({ plan, session }: PlannedSession) => `${plan.id}/${session.id}`
