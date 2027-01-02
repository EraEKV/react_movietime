import { useTranslation } from 'react-i18next'
import { useAuth } from '../../hooks/useAuth'
import { useUpcoming } from '../../hooks/usePlanner'
import { imageUrl } from '../../shared/api/tmdb'
import type { LibraryMedia } from '../../types/library'
import { relativeDay } from '../../utils/calendar'
import { listNames } from '../../utils/friends'
import { mediaKey } from '../../utils/media'
import { companyOf, sessionPoster, stubOf } from '../../utils/planner'
import Ticket, { NewTicket } from '../Ticket/Ticket'

const DAYS_AHEAD = 30

/** The next evening with this title, or a place for one. A chunk of its own: brings Firestore. */
export default function TitleTicket({ media, to }: { media: LibraryMedia; to: string }) {
  const { t } = useTranslation('home')
  const { user } = useAuth()
  const { sessions, today } = useUpcoming(DAYS_AHEAD)
  const key = mediaKey(media.mediaType, media.tmdbId)
  const isThis = (plan: { media: LibraryMedia | null }, unit: string | undefined) =>
    media.mediaType === 'tv' ? plan.media?.tmdbId === media.tmdbId : unit === key
  const next = sessions?.find(
    ({ plan, session }) => session.status === 'pending' && isThis(plan, session.units[0]?.mediaKey),
  )
  if (!next) return <NewTicket to={to} />
  const { plan, session } = next
  const people = companyOf(plan, user)
  const stub = stubOf(session)
  return (
    <Ticket
      to={`/planner/${plan.id}`}
      title={media.title}
      posterUrl={imageUrl(sessionPoster(plan, session.units), 'w342')}
      day={relativeDay(session.date, today)}
      time={session.time}
      kind={t(stub.isEpisode ? 'tonight.tickets.episode' : 'tonight.tickets.film')}
      number={stub.number}
      people={people}
      company={people.length > 0 ? listNames(people, 2) : t('tonight.tickets.alone')}
    />
  )
}
