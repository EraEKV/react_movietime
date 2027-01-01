import { cx } from '../../lib/cx'
import type { KeyboardEvent } from 'react'
import { focusItem, nextIndexForKey } from '../../lib/rovingFocus'
import type { IconName } from '../Icon/icons'
import Icon from '../Icon/Icon'
import styles from './SegmentedControl.module.css'

export interface SegmentOption<V extends string> {
  value: V
  label: string
  icon?: IconName
  /** A short word under the label: "Best". */
  note?: string
  /** What a screen reader says instead of a label that is too short, e.g. "Player 3". */
  name?: string
  /** For icon-only segments. */
  hideLabel?: boolean
}

interface SegmentedControlProps<V extends string> {
  options: SegmentOption<V>[]
  value: V
  onChange: (value: V) => void
  label: string
  /** On phones the options share the row and show the icon above the label (long labels). */
  stacked?: boolean
}

/** Switches a filter or presentation in place (Movies/Series, grid/list). A radio group. */
export default function SegmentedControl<V extends string>({
  options,
  value,
  onChange,
  label,
  stacked = false,
}: SegmentedControlProps<V>) {
  const selectedIndex = options.findIndex((o) => o.value === value)

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const next = nextIndexForKey(event, selectedIndex, options.length)
    const option = next === null ? undefined : options[next]
    if (next === null || !option) return
    onChange(option.value)
    focusItem(event, 'radio', next)
  }

  return (
    <div
      className={cx(styles.group, stacked && styles.stacked)}
      role="radiogroup"
      aria-label={label}
      onKeyDown={handleKeyDown}
    >
      {options.map((option) => {
        const checked = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            className={cx(styles.option, option.note && styles.noted)}
            aria-checked={checked}
            aria-label={option.name ?? (option.hideLabel ? option.label : undefined)}
            tabIndex={checked ? 0 : -1}
            onClick={() => onChange(option.value)}
          >
            {option.icon && <Icon name={option.icon} size={16} />}
            {!option.hideLabel && option.label}
            {option.note && <small className={styles.note}>{option.note}</small>}
          </button>
        )
      })}
    </div>
  )
}
