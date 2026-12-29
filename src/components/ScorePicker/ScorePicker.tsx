import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { formatNumber } from '../../shared/lib/format'
import { scoreWord } from '../../utils/library'
import IconButton from '../../shared/ui/IconButton/IconButton'
import styles from './ScorePicker.module.css'

interface ScorePickerProps {
  value: number | null
  onChange: (value: number | null) => void
}

const MIN = 1
const MAX = 10
const STEP = 0.5
const clamp = (score: number) => Math.min(MAX, Math.max(MIN, score))
/** The icon set's 24px star, ten in a row with a 30px step. */
const STAR =
  'M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z'
const stars = Array.from({ length: MAX }, (_, i) => (
  <path key={i} d={STAR} transform={`translate(${3 + i * 30} 0)`} />
))
/** Arrow keys step through the scores; the one the user stops at is saved. */
const KEY_PAUSE_MS = 600
/** The new score stays on screen while the library saves it. */
const SETTLE_MS = 1000

/**
 * Ten stars, one per point, set in halves. They fill under the pointer; a click, a tap or the end of a swipe
 * sets the score. For the keyboard and screen readers it is one slider.
 */
export default function ScorePicker({ value, onChange }: ScorePickerProps) {
  const { t } = useTranslation()
  const gradientId = useId()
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
    const points = ((event.clientX - left) / width) * MAX
    return clamp(Math.ceil(points / STEP) * STEP)
  }

  function endPointer() {
    pressed.current = false
    setPreview(null)
  }

  function handleKeyDown(event: KeyboardEvent) {
    const next = {
      ArrowRight: shown + STEP,
      ArrowUp: shown + STEP,
      ArrowLeft: shown - STEP,
      ArrowDown: shown - STEP,
      Home: MIN,
      End: MAX,
    }[event.key]
    if (next === undefined) return
    event.preventDefault()
    const score = clamp(next)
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
            ? t('score.option', { score: formatNumber(shown), label: scoreWord(shown) })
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
        <svg viewBox="0 0 300 24" className={styles.empty} aria-hidden="true">
          {stars}
        </svg>
        {/* One brand gradient across the whole row, uncovered up to the score. */}
        <svg
          viewBox="0 0 300 24"
          className={styles.filled}
          style={{ clipPath: `inset(0 ${100 - shown * 10}% 0 0)` }}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={gradientId} gradientUnits="userSpaceOnUse" x1="0" x2="300">
              <stop offset="0" className={styles.from} />
              <stop offset="1" className={styles.to} />
            </linearGradient>
            <mask id={`${gradientId}-stars`} className={styles.mask}>
              {stars}
            </mask>
          </defs>
          <rect
            width="300"
            height="24"
            fill={`url(#${gradientId})`}
            mask={`url(#${gradientId}-stars)`}
          />
        </svg>
      </div>
      <div className={styles.caption}>
        {shown ? (
          <>
            <strong className={styles.number}>{formatNumber(shown)}</strong>
            <span>{scoreWord(shown)}</span>
          </>
        ) : (
          <span className={styles.quiet}>{t('score.none')}</span>
        )}
      </div>
      {value !== null && (
        <IconButton
          icon="x"
          label={t('score.clear')}
          className={styles.clear}
          onClick={() => {
            setPicked(null)
            onChange(null)
          }}
        />
      )}
    </div>
  )
}
