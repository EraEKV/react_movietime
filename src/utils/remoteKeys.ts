import type { KeyboardEvent } from 'react'

const STEP: Record<string, { row: number; item: number }> = {
  ArrowUp: { row: -1, item: 0 },
  ArrowDown: { row: 1, item: 0 },
  ArrowLeft: { row: 0, item: -1 },
  ArrowRight: { row: 0, item: 1 },
}

const itemsOf = (row: Element) => [
  ...row.querySelectorAll<HTMLElement>('button:not(:disabled), [data-item]'),
]

/** Where the focus lands in a row: what is chosen there, else what is closest from above. */
function entryOf(row: Element, from: HTMLElement): HTMLElement | undefined {
  const items = itemsOf(row)
  const chosen = items.find((item) =>
    item.matches('[data-first], [aria-pressed="true"], [aria-selected="true"]'),
  )
  if (chosen) return chosen
  const x = (element: HTMLElement) => {
    const { left, width } = element.getBoundingClientRect()
    return left + width / 2
  }
  return items.sort((a, b) => Math.abs(x(a) - x(from)) - Math.abs(x(b) - x(from)))[0]
}

/** Back on a Samsung remote. A browser handles it itself; in an app it is a key like any other. */
const TIZEN_BACK = 10009
export const isBackKey = (event: { keyCode: number }) => event.keyCode === TIZEN_BACK

/**
 * A TV remote: up and down go between the rows ([data-row]), left and right along one. OK is
 * the browser's own click. For onKeyDownCapture: it comes before the components' own arrows,
 * which choose what they pass.
 */
export function handleRemoteKey(event: KeyboardEvent<HTMLElement>) {
  const step = STEP[event.key]
  if (!step) return
  event.preventDefault()
  event.stopPropagation()

  const rows = [...event.currentTarget.querySelectorAll('[data-row]')].filter(
    (row) => itemsOf(row).length > 0,
  )
  const focused = document.activeElement
  const at = rows.findIndex((row) => row.contains(focused))
  const row = rows[at]
  let target: HTMLElement | undefined
  if (!row || !(focused instanceof HTMLElement)) target = rows[0] && itemsOf(rows[0])[0]
  else if (step.item) {
    const items = itemsOf(row)
    target = items[items.indexOf(focused) + step.item]
  } else {
    const next = rows[at + step.row]
    target = next && entryOf(next, focused)
  }
  focusOnTv(target)
}

/** Focuses it and brings it to the middle of its row. */
export function focusOnTv(element: HTMLElement | null | undefined) {
  if (!element) return
  element.focus({ preventScroll: true })
  void element.scrollIntoView?.({ block: 'nearest', inline: 'center' })
}
