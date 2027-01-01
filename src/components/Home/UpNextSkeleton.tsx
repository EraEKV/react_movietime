import { useTranslation } from 'react-i18next'
import { useState } from 'react'
import { loadHomeShape } from '../../storage/homeShapeStorage'
import { cx } from '../../shared/lib/cx'
import Skeleton from '../../shared/ui/Skeleton/Skeleton'
import styles from './Home.module.css'

/**
 * As tall as "Up next" was last time on this screen, so the sections below stay where they are
 * when the sessions arrive. A card's height depends on its texts and the screen, hence measured.
 */
export default function UpNextSkeleton() {
  const { t } = useTranslation('home')
  const [last] = useState(() => loadHomeShape().upNext)
  const cards = last ? Math.max(1, last.cards) : 1
  const height = last?.width === window.innerWidth ? last.height : undefined

  return (
    <div
      className={cx(styles.upNext, last?.cards === 0 && styles.upNextEmpty)}
      style={{ height }}
      aria-busy="true"
      aria-label={t('upNext.loading')}
    >
      {Array.from({ length: cards }, (_, i) => (
        <Skeleton key={i} height={height ? '100%' : 120} radius="md" />
      ))}
    </div>
  )
}
