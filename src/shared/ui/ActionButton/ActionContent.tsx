import type { ReactNode } from 'react'
import type { IconName } from '../Icon/icons'
import Icon from '../Icon/Icon'
import styles from './ActionButton.module.css'

export interface ActionContentProps {
  title: string
  /** What will happen: the second line. Phones show only the title. */
  note: string
  icon?: IconName
  /** Instead of the icon, e.g. the faces of friends. */
  leading?: ReactNode
}

/** The inside of an ActionButton, also for a button that opens a menu. */
export default function ActionContent({ title, note, icon, leading }: ActionContentProps) {
  return (
    <>
      {leading ?? <span className={styles.icon}>{icon && <Icon name={icon} size={22} />}</span>}
      <span className={styles.text}>
        <b>{title}</b>
        <span className={styles.note}>{note}</span>
      </span>
    </>
  )
}
