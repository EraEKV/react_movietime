import { useEffect, useState } from 'react'
import { useLocation } from 'react-router'

/** The middle of the floating header, from the top of the window. */
const LINE = 44

/**
 * Whether a page that starts with a picture (Cover) has been scrolled past it: then the header
 * lies on the page itself and takes the colours of the theme.
 */
export function useOffCover(): boolean {
  const { pathname } = useLocation()
  const [off, setOff] = useState(false)
  useEffect(() => {
    let frame = 0
    const look = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const cover = document.querySelector('[data-cover]')
        setOff(cover !== null && cover.getBoundingClientRect().bottom < LINE)
      })
    }
    look()
    window.addEventListener('scroll', look, { passive: true })
    window.addEventListener('resize', look)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', look)
      window.removeEventListener('resize', look)
    }
  }, [pathname])
  return off
}
