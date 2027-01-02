import { useTranslation } from 'react-i18next'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useImageFailed } from '../../shared/hooks/useImageFailed'
import { useNewDesign } from '../../shared/hooks/useNewDesign'
import Icon from '../../shared/ui/Icon/Icon'
import type { IconName } from '../../shared/ui/Icon/icons'
import RatingBadge from '../../shared/ui/RatingBadge/RatingBadge'
import styles from './PosterCard.module.css'

interface PosterCardProps {
  title: string
  href: string
  posterUrl: string | null
  year?: string | null
  /** Second meta line part: genres, "S2E5 · 40%"… */
  meta?: string
  rating?: number | null
  /** Top-right marker, e.g. the library status. */
  badge?: ReactNode
  /** 0…1, drawn as a thin bar at the bottom of the poster. */
  progress?: number
  /** Hover actions (Add, Plan) — buttons layered above the link. */
  actions?: ReactNode
  /** The type of the title: the icon when there is no poster, and the word under it. */
  placeholderIcon?: Extract<IconName, 'film' | 'tv'>
}

export default function PosterCard({
  title,
  href,
  posterUrl,
  year,
  meta,
  rating,
  badge,
  progress,
  actions,
  placeholderIcon = 'film',
}: PosterCardProps) {
  const { t } = useTranslation()
  const poster = useImageFailed(posterUrl)
  const newDesign = useNewDesign()
  const type = t(placeholderIcon === 'tv' ? 'title.series' : 'title.movie')
  // The new design names the type itself: "Movie, 2024".
  const date = newDesign ? [type, year].filter(Boolean).join(', ') : year
  const metaLine = [date, meta].filter(Boolean).join(' · ')

  return (
    <div className={styles.card}>
      <div className={styles.art}>
        {!poster.failed ? (
          <img src={posterUrl ?? ''} alt="" loading="lazy" onError={poster.onError} />
        ) : (
          <div className={styles.placeholder}>
            <Icon name={placeholderIcon} size={28} />
            <span>{title}</span>
          </div>
        )}
        <div className={styles.badges}>
          {rating !== undefined ? <RatingBadge value={rating} /> : <span />}
          {badge}
        </div>
        {progress !== undefined && (
          <div
            className={styles.progress}
            role="progressbar"
            aria-label={t('ui.watched')}
            aria-valuenow={Math.round(progress * 100)}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <span style={{ width: `${progress * 100}%` }} />
          </div>
        )}
        {actions && <div className={styles.actions}>{actions}</div>}
      </div>
      <h3 className={styles.title}>{title}</h3>
      {metaLine && <p className={styles.meta}>{metaLine}</p>}
      <Link
        to={href}
        className={styles.link}
        aria-label={year ? t('title.withYear', { title, year }) : title}
      />
    </div>
  )
}
