import type { ReactNode } from 'react'
import { cx } from '../../lib/cx'
import styles from './StateTicket.module.css'

interface StateTicketProps {
  /**
   * What happened to the ticket: torn off (nothing there, an update), stuck (an error), gone dark
   * (no network), faded (over), whole (nothing planned yet).
   */
  mode: 'torn' | 'jam' | 'dim' | 'used' | 'whole'
  /** The small line on top, the big word, the small line below. */
  top: string
  word: string
  bottom: string
  stub: string
  number: string
  /** Of the page; its heading, text and buttons say everything, the ticket is decoration. */
  title: string
  text: ReactNode
  actions?: ReactNode
  headingLevel?: 'h1' | 'h2'
  alert?: boolean
}

/** A whole page for errors and empty places: one drawing, different positions of the stub. */
export default function StateTicket(props: StateTicketProps) {
  const Heading = props.headingLevel ?? 'h1'
  return (
    <section className={styles.state} role={props.alert ? 'alert' : undefined}>
      <div className={cx(styles.ticket, styles[props.mode])} aria-hidden="true">
        <div className={styles.main}>
          <small>{props.top}</small>
          <b className={cx(props.word.length > 6 && styles.long)}>{props.word}</b>
          <span>{props.bottom}</span>
        </div>
        <div className={styles.stub}>
          <small>{props.stub}</small>
          <b>{props.number}</b>
          <i />
        </div>
      </div>
      <Heading>{props.title}</Heading>
      <p>{props.text}</p>
      {props.actions && <div className={styles.actions}>{props.actions}</div>}
    </section>
  )
}
