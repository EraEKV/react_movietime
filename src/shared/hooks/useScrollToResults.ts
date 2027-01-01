import { useLayoutEffect, useRef } from 'react'

/**
 * Turning a page of results puts its first row at the top of the screen. The router commits a
 * new page number in a transition, so scrolling in the click handler would start on the old,
 * taller page and be cut short (phones then stay at the bottom). This scrolls after the new
 * page is in the DOM and before it is painted, without an animation: a smooth scroll over
 * content that is being replaced is what got lost.
 *
 * Only a page turned with the returned function scrolls; browser Back keeps its own position.
 */
export function useScrollToResults<T extends HTMLElement>(page: number) {
  const target = useRef<T>(null)
  const requested = useRef(false)

  useLayoutEffect(() => {
    if (!requested.current) return
    requested.current = false
    // The pressed button may be gone with the old page: the keyboard and the screen reader
    // continue from the results, not from the top of the document.
    target.current?.focus({ preventScroll: true })
    target.current?.scrollIntoView({ block: 'start' })
  }, [page])

  function request(nextPage: number) {
    requested.current = nextPage !== page
  }

  return [target, request] as const
}
