import { useTranslation } from 'react-i18next'
import type { ReactNode } from 'react'
import { cx } from '../../shared/lib/cx'
import PosterSkeleton from '../../shared/ui/Skeleton/PosterSkeleton'
import styles from './PosterRow.module.css'

interface PosterRowProps {
  /** <li> items, usually PosterCards. */
  children: ReactNode
  label: string
  /** For PosterGrid, which takes its place: a row has no columns. */
  dense?: boolean
  /** Four posters share the whole width on a computer, so a short row has nothing to scroll. */
  four?: boolean
}

/** One horizontal, swipeable row of posters (Home sections). Scroll snaps to each poster. */
export default function PosterRow({ children, label, four }: PosterRowProps) {
  return (
    <ul className={cx(styles.row, four && styles.four)} aria-label={label}>
      {children}
    </ul>
  )
}

export function PosterRowSkeleton({ count = 8, four }: { count?: number; four?: boolean }) {
  const { t } = useTranslation()
  return (
    <div
      className={cx(styles.row, four && styles.four)}
      role="status"
      aria-label={t('states.loading')}
    >
      {Array.from({ length: count }, (_, i) => (
        <PosterSkeleton key={i} />
      ))}
    </div>
  )
}
