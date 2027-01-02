import type { ReactNode } from 'react'
import { useImageFailed } from '../../shared/hooks/useImageFailed'
import Icon from '../../shared/ui/Icon/Icon'
import type { IconName } from '../../shared/ui/Icon/icons'
import styles from './TallTicket.module.css'

interface TallTicketProps {
  imageUrl: string | null
  icon: IconName
  /** "Series, 20 episodes". */
  kind: string
  title: string
  facts: { label: string; value: string }[]
  /** Under the tear line. */
  total: ReactNode
  note: ReactNode
}

/** A ticket that stands: a picture on top, the tear line across. */
export default function TallTicket(props: TallTicketProps) {
  const image = useImageFailed(props.imageUrl)
  return (
    <div className={styles.ticket}>
      <div className={styles.picture}>
        {image.failed ? (
          <Icon name={props.icon} size={40} />
        ) : (
          <img src={props.imageUrl ?? ''} alt="" onError={image.onError} />
        )}
      </div>
      <div className={styles.body}>
        <small>{props.kind}</small>
        <b className={styles.title}>{props.title}</b>
        <dl className={styles.facts}>
          {props.facts.map((fact) => (
            <div key={fact.label}>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className={styles.stub}>
        <b>{props.total}</b>
        <span>{props.note}</span>
      </div>
    </div>
  )
}
