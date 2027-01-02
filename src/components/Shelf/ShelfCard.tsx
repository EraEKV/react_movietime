import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { imageUrl } from '../../shared/api/tmdb'
import { cx } from '../../shared/lib/cx'
import { formatNumber } from '../../shared/lib/format'
import Icon from '../../shared/ui/Icon/Icon'
import styles from './ShelfCard.module.css'

interface ShelfCardProps {
  to: string
  title: string
  count: number
  note?: ReactNode
  /** Poster paths, the newest first. */
  covers: (string | null)[]
  /** A row of posters instead of a fan: for pinned shelves. */
  wide?: boolean
  pinned?: boolean
  /** Dropped titles: without colour. */
  muted?: boolean
}

/** A status or a shelf: a fan of three posters, the name and how many titles are there. */
export default function ShelfCard(props: ShelfCardProps) {
  const { to, title, count, note, covers, wide, pinned, muted } = props
  const shown = covers.filter((path) => path !== null)
  return (
    <Link to={to} className={cx(styles.card, wide && styles.wide, muted && styles.muted)}>
      {wide ? <PosterStrip covers={shown} /> : <PosterFan covers={shown} className={styles.fan} />}
      {pinned && (
        <span className={styles.pin}>
          <Icon name="pin" size={18} />
        </span>
      )}
      <span className={styles.text}>
        <b>{title}</b>
        <span className={styles.count}>{formatNumber(count)}</span>
        <span className={styles.note}>{note}</span>
      </span>
    </Link>
  )
}

/** Three posters held like cards; empty places stay as plain cards. */
export function PosterFan({ covers, className }: { covers: string[]; className?: string }) {
  // The first one lies on top, in the middle.
  const places = [covers[1], covers[2], covers[0]]
  return (
    <span className={cx(styles.cover, className)} aria-hidden="true">
      {places.map((path, i) => {
        const src = imageUrl(path, 'w185')
        return (
          <span key={i} className={styles.poster}>
            {src && <img src={src} alt="" loading="lazy" />}
          </span>
        )
      })}
    </span>
  )
}

function PosterStrip({ covers }: { covers: string[] }) {
  return (
    <span className={cx(styles.cover, styles.strip)} aria-hidden="true">
      {(covers.length > 0 ? covers : ['']).map((path, i) => {
        const src = imageUrl(path, 'w342')
        return <span key={i}>{src && <img src={src} alt="" loading="lazy" />}</span>
      })}
    </span>
  )
}
