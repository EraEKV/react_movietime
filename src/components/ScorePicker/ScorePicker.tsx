import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { scoreWord, type Score } from '../../utils/library'
import { cx } from '../../shared/lib/cx'
import styles from './ScorePicker.module.css'

interface ScorePickerProps {
  value: number | null
  onChange: (value: number | null) => void
}

const STARS = [1, 2, 3, 4, 5]
const MAX = 10
const STAR = 'M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.4-5.8-3-5.8 3 1.1-6.4L2.6 9.4l6.5-.9z'
/** Arrow keys step through the scores; the one the user stops at is saved. */
const KEY_PAUSE_MS = 600
/** The new score stays on screen while the library saves it. */
const SETTLE_MS = 1000

/**
 * Five stars in halves, so the stored score is still 1–10. The stars fill under the pointer;
 * a click, a tap or the end of a swipe sets the score. For the keyboard and screen readers it
 * is one slider.
 */
export default function ScorePicker({ value, onChange }: ScorePickerProps) {
  const { t } = useTranslation()
  const [preview, setPreview] = useState<number | null>(null)
  // The score picked a moment ago, until `value` catches up.
  const [picked, setPicked] = useState<number | null>(null)
  const [typed, setTyped] = useState<number | null>(null)
  const pressed = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const shown = preview ?? typed ?? picked ?? value ?? 0

  function commit(score: number) {
    clearTimeout(timer.current)
    setTyped(null)
    setPicked(score)
    timer.current = setTimeout(() => setPicked(null), SETTLE_MS)
    if (score !== value) onChange(score)
  }

  function scoreAt(event: PointerEvent<HTMLElement>): number {
    const { left, width } = event.currentTarget.getBoundingClientRect()
    const score = Math.ceil(((event.clientX - left) / width) * MAX)
    return Math.min(MAX, Math.max(1, score))
  }

  function endPointer() {
    pressed.current = false
    setPreview(null)
  }

  function handleKeyDown(event: KeyboardEvent) {
    const next = {
      ArrowRight: shown + 1,
      ArrowUp: shown + 1,
      ArrowLeft: shown - 1,
      ArrowDown: shown - 1,
      Home: 1,
      End: MAX,
    }[event.key]
    if (next === undefined) return
    event.preventDefault()
    const score = Math.min(MAX, Math.max(1, next))
    setTyped(score)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => commit(score), KEY_PAUSE_MS)
  }

  return (
    <div className={styles.picker}>
      <div
        className={styles.stars}
        role="slider"
        tabIndex={0}
        aria-label={t('score.legend')}
        aria-valuemin={0}
        aria-valuemax={MAX}
        aria-valuenow={shown}
        aria-valuetext={
          shown
            ? t('score.option', { score: shown, label: scoreWord(shown as Score) })
            : t('score.none')
        }
        onKeyDown={handleKeyDown}
        onBlur={() => typed !== null && commit(typed)}
        onPointerDown={(event) => {
          if (event.button !== 0) return
          pressed.current = true
          setPreview(scoreAt(event))
        }}
        onPointerMove={(event) => {
          if (pressed.current || event.pointerType === 'mouse') setPreview(scoreAt(event))
        }}
        onPointerUp={(event) => {
          if (pressed.current) commit(scoreAt(event))
          endPointer()
        }}
        onPointerLeave={endPointer}
        // The finger turned out to be scrolling the page.
        onPointerCancel={endPointer}
      >
        {STARS.map((star) => {
          const fill = Math.min(2, Math.max(0, shown - (star - 1) * 2))
          return (
            <span
              // A new key replays the animation of the stars a new score has filled.
              key={`${star}-${picked !== null && fill > 0 ? picked : ''}`}
              className={cx(styles.star, picked !== null && fill > 0 && styles.pop)}
              style={{ animationDelay: `${(star - 1) * 40}ms` }}
              aria-hidden="true"
            >
              <svg viewBox="0 0 24 24" className={styles.empty}>
                <path d={STAR} />
              </svg>
              <span className={styles.fill} style={{ width: `${fill * 50}%` }}>
                <svg viewBox="0 0 24 24">
                  <path d={STAR} />
                </svg>
              </span>
            </span>
          )
        })}
      </div>
      <p className={styles.caption}>
        {shown ? (
          <>
            <strong>{shown}/10</strong> {scoreWord(shown as Score)}
          </>
        ) : (
          t('score.none')
        )}
        {value !== null && (
          <button
            type="button"
            className={styles.clear}
            onClick={() => {
              setPicked(null)
              onChange(null)
            }}
          >
            {t('score.clear')}
          </button>
        )}
      </p>
    </div>
  )
}
