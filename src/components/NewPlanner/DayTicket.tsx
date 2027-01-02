import { useDraggable } from '@dnd-kit/core'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useAuth } from '../../hooks/useAuth'
import { imageUrl } from '../../shared/api/tmdb'
import { useImageFailed } from '../../shared/hooks/useImageFailed'
import { cx } from '../../shared/lib/cx'
import AvatarStack from '../../shared/ui/AvatarStack/AvatarStack'
import Icon from '../../shared/ui/Icon/Icon'
import type { PlannedSession } from '../../types/plan'
import { companyOf, sessionPoster, stubOf } from '../../utils/planner'
import styles from './NewPlanner.module.css'

export const ticketKey = ({ plan, session }: PlannedSession) => `${plan.id}/${session.id}`

/** An evening as a standing ticket; with `movable` it can be dragged to another day. */
export default function DayTicket({
  item,
  movable = false,
  lifted = false,
}: {
  item: PlannedSession
  movable?: boolean
  lifted?: boolean
}) {
  const { plan, session } = item
  const { t } = useTranslation(['home', 'planner'])
  const { user } = useAuth()
  const { setNodeRef, listeners, isDragging } = useDraggable({
    id: ticketKey(item),
    disabled: !movable,
  })
  const src = imageUrl(sessionPoster(plan, session.units), 'w342')
  const poster = useImageFailed(src)
  const stub = stubOf(session)
  return (
    <article
      ref={lifted ? undefined : setNodeRef}
      {...(movable && !lifted ? listeners : {})}
      className={cx(
        styles.ticket,
        movable && styles.movable,
        isDragging && !lifted && styles.away,
        session.status !== 'pending' && styles.past,
      )}
    >
      <span className={styles.poster}>
        {poster.failed ? (
          <Icon name={stub.isEpisode ? 'tv' : 'film'} size={32} />
        ) : (
          <img src={src ?? ''} alt="" draggable={false} onError={poster.onError} />
        )}
      </span>
      <div className={styles.stub}>
        <div className={styles.stubTop}>
          <b>{session.time}</b>
          <AvatarStack people={companyOf(plan, user)} size={26} max={2} />
        </div>
        <h3>
          <Link to={`/planner/${plan.id}`} draggable={false}>
            {plan.media?.title ?? session.units[0]?.title ?? plan.title}
          </Link>
        </h3>
        <span>
          {stub.isEpisode
            ? `${t('tonight.tickets.episode')} ${stub.number}`
            : t('tonight.tickets.film')}
          {session.status === 'done' && `, ${t('planner:side.watched').toLowerCase()}`}
        </span>
      </div>
    </article>
  )
}
