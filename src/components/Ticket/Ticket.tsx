import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useImageFailed } from '../../shared/hooks/useImageFailed'
import { cx } from '../../shared/lib/cx'
import AvatarStack from '../../shared/ui/AvatarStack/AvatarStack'
import Icon from '../../shared/ui/Icon/Icon'
import styles from './Ticket.module.css'

interface TicketProps {
  to: string
  title: string
  posterUrl: string | null
  day: string
  time: string
  /** What the stub says: "Film" "M·04" or "Episode" "2×04". */
  kind: string
  number: string
  /** Whom it is shared with; empty for an evening alone. */
  people: string[]
  /** The line beside the faces. */
  company: string
}

/** A session as a paper ticket: the same in both themes, never see-through. */
export default function Ticket(props: TicketProps) {
  const { t } = useTranslation('home')
  const { to, title, posterUrl, day, time, kind, number, people, company } = props
  const poster = useImageFailed(posterUrl)
  return (
    <article className={styles.ticket}>
      <span className={styles.poster}>
        {poster.failed ? (
          <Icon name="film" size={28} />
        ) : (
          <img src={posterUrl ?? ''} alt="" loading="lazy" onError={poster.onError} />
        )}
      </span>
      <div className={styles.main}>
        <small>Movietime · {t('tonight.tickets.session')}</small>
        <h3 className={styles.title}>
          <Link to={to}>{title}</Link>
        </h3>
        <dl className={styles.when}>
          <div>
            <dt>{t('tonight.tickets.date')}</dt>
            <dd>{day}</dd>
          </div>
          <div>
            <dt>{t('tonight.tickets.time')}</dt>
            <dd>{time}</dd>
          </div>
        </dl>
        <p className={styles.company}>
          <AvatarStack people={people} size={24} />
          <span>{company}</span>
        </p>
      </div>
      <div className={styles.stub}>
        <p>
          <small>{kind}</small>
          <b>{number}</b>
        </p>
        <span className={styles.bars} aria-hidden="true" />
      </div>
    </article>
  )
}

/** The empty place for a ticket that isn't there yet. */
export function NewTicket({ to }: { to: string }) {
  const { t } = useTranslation('home')
  return (
    <Link to={to} className={cx(styles.place, styles.new)}>
      <b>
        <Icon name="plus" size={20} />
        {t('tonight.tickets.new')}
      </b>
      <span>{t('tonight.tickets.newNote')}</span>
    </Link>
  )
}

export const TicketSkeleton = () => <div className={cx(styles.place, styles.skeleton)} />
