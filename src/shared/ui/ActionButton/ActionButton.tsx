import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { cx } from '../../lib/cx'
import type { IconName } from '../Icon/icons'
import Icon from '../Icon/Icon'
import styles from './ActionButton.module.css'

interface ActionButtonProps {
  title: string
  /** What will happen: the second line. Phones show only the title. */
  note: string
  icon?: IconName
  /** Instead of the icon, e.g. the faces of friends. */
  leading?: ReactNode
  /** `main` is the one turquoise action of the page, `save` keeps something for later. */
  tone?: 'main' | 'save'
  disabled?: boolean
  onClick?: () => void
  /** With `to` it is a link. */
  to?: string
  state?: unknown
}

/** A big button of two lines: what to do and what comes of it. */
export default function ActionButton({
  title,
  note,
  icon,
  leading,
  tone,
  disabled,
  onClick,
  to,
  state,
}: ActionButtonProps) {
  const className = cx(styles.action, tone && styles[tone])
  const content = (
    <>
      {leading ?? <span className={styles.icon}>{icon && <Icon name={icon} size={22} />}</span>}
      <span className={styles.text}>
        <b>{title}</b>
        <span className={styles.note}>{note}</span>
      </span>
    </>
  )
  if (to && !disabled) {
    return (
      <Link to={to} state={state} className={className}>
        {content}
      </Link>
    )
  }
  return (
    <button type="button" className={className} disabled={disabled} onClick={onClick}>
      {content}
    </button>
  )
}
