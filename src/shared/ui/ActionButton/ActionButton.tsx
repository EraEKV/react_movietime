import { Link } from 'react-router'
import ActionContent, { type ActionContentProps } from './ActionContent'
import { actionClass, type ActionTone } from './variants'

interface ActionButtonProps extends ActionContentProps {
  tone?: ActionTone
  disabled?: boolean
  /** The action is on its way: the button waits and says so. */
  busy?: boolean
  onClick?: () => void
  /** With `to` it is a link. */
  to?: string
  state?: unknown
}

/** A big button of two lines: what to do and what comes of it. */
export default function ActionButton({
  tone,
  disabled,
  busy,
  onClick,
  to,
  state,
  ...content
}: ActionButtonProps) {
  if (to && !disabled) {
    return (
      <Link to={to} state={state} className={actionClass(tone)}>
        <ActionContent {...content} />
      </Link>
    )
  }
  return (
    <button
      type="button"
      className={actionClass(tone)}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      onClick={onClick}
    >
      <ActionContent {...content} />
    </button>
  )
}
