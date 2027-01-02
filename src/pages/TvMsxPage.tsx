import { useEffect, useState } from 'react'
import RemoteReport from '../components/Tv/RemoteReport'
import TvPage from './TvPage'

/**
 * /tv-beta: the TV page as Media Station X opens it (public/msx). The app should hand the
 * remote's keys to the page, so nothing is turned into steps here as on /tvbeta: the line below
 * tells whether the keys really come.
 */
export default function TvMsxPage() {
  const [keys, setKeys] = useState<string[]>([])
  const [moves, setMoves] = useState(0)
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) =>
      setKeys((before) => [`${event.key || '?'} ${event.keyCode}`, ...before].slice(0, 5))
    const handleMove = () => setMoves((before) => before + 1)
    window.addEventListener('keydown', handleKey, true)
    window.addEventListener('mousemove', handleMove)
    return () => {
      window.removeEventListener('keydown', handleKey, true)
      window.removeEventListener('mousemove', handleMove)
    }
  }, [])

  return (
    <>
      <TvPage base="/tv-beta" />
      <RemoteReport name="MSX BETA">
        <span>keys: {keys.join(', ') || 'none'}</span>
        <span>moves: {moves}</span>
        <span>history: {window.history.length}</span>
        <span>frame: {window.top === window ? 'no' : 'yes'}</span>
      </RemoteReport>
    </>
  )
}
