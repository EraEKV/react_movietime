interface MiniTicketProps {
  /** Used: the stub is torn off and hangs beside. */
  torn?: boolean
  width: number
  className?: string
}

const WHOLE =
  'M6 0H48a4 4 0 0 0 8 0h14a6 6 0 0 1 6 6v24a6 6 0 0 1-6 6H56a4 4 0 0 0-8 0H6a6 6 0 0 1-6-6V6a6 6 0 0 1 6-6Z'
/** The same ticket in two, with the teeth of the tear along both edges. */
const KEPT =
  'M6 0H50l-2.5 4.5L51 9l-3 4.5 2.5 4.5-3 4.5L51 27l-3 4.5 2 4.5H6a6 6 0 0 1-6-6V6a6 6 0 0 1 6-6Z'
const STUB =
  'M54 0h16a6 6 0 0 1 6 6v24a6 6 0 0 1-6 6H54l-2-4.5 3-4.5-3.5-4.5 3-4.5-2.5-4.5L55 9l-3.5-4.5Z'
const BARS = [
  [60, 2],
  [63.5, 1],
  [66, 2.5],
  [70, 1],
] as const

/** A ticket the size of a word: the mark of the site, a few lines and a stub with a bar code. */
export default function MiniTicket({ torn = false, width, className }: MiniTicketProps) {
  const viewBox = torn ? '0 -3 86 46' : '0 0 76 36'
  const [, , w = 1, h = 1] = viewBox.split(' ').map(Number)
  return (
    <svg
      className={className}
      width={width}
      height={Math.round((width * h) / w)}
      viewBox={viewBox}
      aria-hidden="true"
    >
      <path d={torn ? KEPT : WHOLE} fill="var(--ticket)" />
      <rect x="6" y="7" width="22" height="22" rx="6" fill="var(--ticket-ink)" />
      <path
        d="M17 12.5V18l4 2.5"
        fill="none"
        stroke="var(--brand-teal)"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <g fill="var(--ticket-muted)">
        <rect x="32" y="9" width="13" height="3.5" rx="1.7" fill="var(--ticket-ink)" />
        <rect x="32" y="16.5" width="10" height="2.5" rx="1.2" />
        <rect x="32" y="23" width="12" height="2.5" rx="1.2" />
      </g>
      {!torn && (
        <path
          d="M52 7v23"
          stroke="var(--ticket-muted)"
          strokeWidth="1.5"
          strokeDasharray="1.5 3"
          strokeLinecap="round"
        />
      )}
      <g transform={torn ? 'translate(6 1) rotate(11 64 18)' : undefined}>
        {torn && <path d={STUB} fill="var(--ticket)" />}
        {BARS.map(([x, bar]) => (
          <rect key={x} x={x} y="8" width={bar} height="20" fill="var(--ticket-ink)" />
        ))}
      </g>
    </svg>
  )
}
