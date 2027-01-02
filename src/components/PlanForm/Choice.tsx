import type { ReactNode } from 'react'
import { cx } from '../../shared/lib/cx'
import styles from './PlanForm.module.css'

interface ChoiceProps {
  children: ReactNode
  on: boolean
  onClick: () => void
  label?: string
  className?: string
}

/** One of several round buttons: a weekday, a time, a number of episodes. */
export default function Choice({ children, on, onClick, label, className }: ChoiceProps) {
  return (
    <button
      type="button"
      className={cx(styles.choice, className)}
      aria-pressed={on}
      aria-label={label}
      onClick={onClick}
    >
      {children}
    </button>
  )
}
