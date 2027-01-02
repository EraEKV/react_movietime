import type { ReactNode } from 'react'
import { imageUrl } from '../../shared/api/tmdb'
import { useImageFailed } from '../../shared/hooks/useImageFailed'
import { cx } from '../../shared/lib/cx'
import styles from './Cover.module.css'

interface CoverProps {
  /** A wide picture; without one the cover is a dark ground. */
  backdropPath: string | null
  children: ReactNode
  /** Where the picture turns into the page: `side` for text on the left, `bottom` for a wide row. */
  shade?: 'side' | 'bottom'
  /** More than a picture can hold on a phone: there it ends and the rest lies on the page. */
  tall?: boolean
  className?: string
}

/**
 * The top of a page as wide as the window, with a picture from edge to edge. The app header lies
 * on it (Layout.module.css looks for data-cover), and everything inside uses light-on-dark
 * colours in both themes (data-on-cover, tokens.css).
 */
export default function Cover({
  backdropPath,
  children,
  shade = 'side',
  tall,
  className,
}: CoverProps) {
  const src = imageUrl(backdropPath, 'w1280')
  const image = useImageFailed(src)
  return (
    <div className={cx(styles.cover, tall && styles.tall)} data-cover data-on-cover>
      <div className={cx(styles.picture, styles[shade])} aria-hidden="true">
        {!image.failed && <img src={src ?? ''} alt="" onError={image.onError} />}
      </div>
      <div className={cx(styles.content, className)}>{children}</div>
    </div>
  )
}
