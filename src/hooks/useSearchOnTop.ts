import { useEffect, useState } from 'react'

const isPhone = () => window.innerWidth < 768

/** The field, a card that is still big enough and all the actions: the heights of Deck.module.css. */
const fits = () => window.innerHeight >= (isPhone() ? 780 : 750)

/**
 * Whether the search of Home stands above the deck: only when the actions under the deck still fit
 * the screen. A phone changes its height when the address bar or the keyboard comes and goes, so
 * there only another width (the phone was turned) asks again.
 */
export function useSearchOnTop(): boolean {
  const [onTop, setOnTop] = useState(fits)
  useEffect(() => {
    let width = window.innerWidth
    const handle = () => {
      if (isPhone() && window.innerWidth === width) return
      width = window.innerWidth
      setOnTop(fits())
    }
    window.addEventListener('resize', handle)
    return () => window.removeEventListener('resize', handle)
  }, [])
  return onTop
}
