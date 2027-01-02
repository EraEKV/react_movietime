import { useEffect, useEffectEvent, useState, type PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { imageUrl } from '../../shared/api/tmdb'
import { useImageFailed } from '../../shared/hooks/useImageFailed'
import { cx } from '../../shared/lib/cx'
import Icon from '../../shared/ui/Icon/Icon'
import RatingBadge from '../../shared/ui/RatingBadge/RatingBadge'
import { FAR, placeInRing, type DeckTitle } from '../../utils/deck'
import { mediaHref } from '../../utils/media'
import styles from './Deck.module.css'

/** How far a card is dragged to count as an answer, px. */
const THRESHOLD = 90
/** Beside the front card, or the side to which an answered card flies. */
type Place = number | 'left' | 'right'

interface DeckProps {
  titles: DeckTitle[]
  /** Index of the card in front. */
  front: number
  onFront: (index: number) => void
  /** Dragged to the left: "Not this". */
  onSkip: () => void
  /** Dragged to the right: "Plan to watch". */
  onSave: () => void
  /** The card that has just been answered: it flies to its side instead of vanishing. */
  gone: { title: DeckTitle; side: 'left' | 'right' } | null
  /** Another selection is on its way. */
  dimmed?: boolean
}

/**
 * One title in front, the neighbours at the sides. A computer turns it with the arrows, the keys
 * or a click on a neighbour; a finger answers by dragging. Every drag has a button that does the
 * same (the actions under the deck).
 */
export default function Deck({ titles, front, onFront, onSkip, onSave, gone, dimmed }: DeckProps) {
  const { t } = useTranslation('home')
  const count = titles.length
  const turn = (by: number) => {
    if (count > 1) onFront((front + by + count) % count)
  }

  const handleKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
    // Arrows belong to whatever has the focus: a field, a switch, an open menu.
    const target = event.target as HTMLElement
    if (target !== document.body && !target.closest('[data-deck]')) return
    event.preventDefault()
    turn(event.key === 'ArrowLeft' ? -1 : 1)
  })
  useEffect(() => {
    const listener = (event: KeyboardEvent) => handleKey(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])

  // One list: a card that leaves keeps its key and so its element, and moves from where it was.
  const cards: { item: DeckTitle; place: Place; index: number }[] = []
  titles.forEach((item, index) => {
    const place = placeInRing(index, front, count)
    if (place !== null) cards.push({ item, place, index })
  })
  if (gone && !titles.some((item) => item.key === gone.title.key)) {
    cards.push({ item: gone.title, place: gone.side, index: front })
  }
  return (
    <section
      className={cx(styles.deck, dimmed && styles.dimmed)}
      aria-label={t('tonight.deck')}
      data-deck
    >
      <ul>
        {cards.map(({ item, place, index }) => (
          <Card
            key={item.key}
            item={item}
            place={place}
            onPick={() => onFront(index)}
            onSkip={onSkip}
            onSave={onSave}
          />
        ))}
      </ul>
      {count > 1 && (
        <>
          <button
            type="button"
            className={cx(styles.arrow, styles.previous)}
            aria-label={t('tonight.previous')}
            onClick={() => turn(-1)}
          >
            <Icon name="chevron-left" size={26} />
          </button>
          <button
            type="button"
            className={cx(styles.arrow, styles.next)}
            aria-label={t('tonight.next')}
            onClick={() => turn(1)}
          >
            <Icon name="chevron-right" size={26} />
          </button>
        </>
      )}
    </section>
  )
}

interface CardProps {
  item: DeckTitle
  place: Place
  onPick: () => void
  onSkip: () => void
  onSave: () => void
}

function Card({ item, place, onPick, onSkip, onSave }: CardProps) {
  const { t } = useTranslation('home')
  const [drag, setDrag] = useState<{ from: number; by: number } | null>(null)
  const isFront = place === 0
  const by = isFront ? (drag?.by ?? 0) : 0

  function start(event: PointerEvent) {
    // A mouse clicks and has the arrows; dragging is for fingers.
    if (isFront && event.pointerType !== 'mouse') setDrag({ from: event.clientX, by: 0 })
  }
  function move(event: PointerEvent<HTMLLIElement>) {
    if (!drag) return
    const next = event.clientX - drag.from
    // From here on the finger belongs to the card, even outside of it.
    if (Math.abs(next) > 8 && !event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.setPointerCapture(event.pointerId)
    }
    setDrag({ ...drag, by: next })
  }
  function end() {
    if (!drag) return
    setDrag(null)
    if (drag.by < -THRESHOLD) onSkip()
    else if (drag.by > THRESHOLD) onSave()
  }

  return (
    <li
      className={styles.card}
      data-place={place}
      style={
        drag ? { transform: `translateX(${by}px) rotate(${by / 22}deg)`, transition: 'none' } : {}
      }
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={() => setDrag(null)}
      aria-hidden={typeof place === 'string' || Math.abs(place) === FAR || undefined}
    >
      <Poster item={item} />
      {isFront ? (
        <Link
          to={mediaHref(item.mediaType, item.id)}
          className={styles.cover}
          aria-label={item.title}
          draggable={false}
        />
      ) : (
        // The arrows do the same for a keyboard, so the neighbours are no Tab stops.
        <button
          type="button"
          className={styles.cover}
          aria-label={item.title}
          tabIndex={-1}
          onClick={onPick}
        />
      )}
      <span
        className={cx(styles.answer, styles.no)}
        style={{ opacity: by < -20 ? Math.min(1, -by / THRESHOLD) : 0 }}
        aria-hidden="true"
      >
        {t('tonight.skip')}
      </span>
      <span
        className={cx(styles.answer, styles.yes)}
        style={{ opacity: by > 20 ? Math.min(1, by / THRESHOLD) : 0 }}
        aria-hidden="true"
      >
        {t('tonight.save')}
      </span>
    </li>
  )
}

function Poster({ item }: { item: DeckTitle }) {
  const poster = useImageFailed(imageUrl(item.posterPath, 'w500'))
  return (
    <>
      {poster.failed ? (
        <span className={styles.noPoster}>
          <Icon name={item.mediaType === 'movie' ? 'film' : 'tv'} size={40} />
          <b>{item.title}</b>
        </span>
      ) : (
        <img
          src={imageUrl(item.posterPath, 'w500') ?? ''}
          alt=""
          draggable={false}
          onError={poster.onError}
        />
      )}
      <span className={styles.rating}>
        <RatingBadge value={item.rating} />
      </span>
    </>
  )
}

/** Five empty cards in the places of the real ones. */
export function DeckSkeleton({ label }: { label: string }) {
  return (
    <div className={styles.deck} role="status" aria-label={label}>
      <ul aria-hidden="true">
        {[-2, -1, 0, 1, 2].map((place) => (
          <li key={place} className={cx(styles.card, styles.empty)} data-place={place} />
        ))}
      </ul>
    </div>
  )
}
