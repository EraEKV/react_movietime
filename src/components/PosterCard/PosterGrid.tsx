import type { ReactNode } from 'react'
import { cx } from '../../shared/lib/cx'
import styles from './PosterCard.module.css'

interface PosterGridProps {
  children: ReactNode
  label?: string
  busy?: boolean
  /** Three in a row on phones in the new design (the catalogue). */
  dense?: boolean
}

/** Responsive poster grid; children are <li> items. */
export default function PosterGrid({ children, label, busy, dense }: PosterGridProps) {
  return (
    <ul
      className={cx(styles.grid, dense && styles.dense)}
      aria-label={label}
      aria-busy={busy || undefined}
    >
      {children}
    </ul>
  )
}
