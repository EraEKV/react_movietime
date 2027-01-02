import RemoteReport from '../components/Tv/RemoteReport'
import { usePointerSteps } from '../hooks/usePointerSteps'
import TvPage from './TvPage'
import styles from './TvBetaPage.module.css'

/**
 * /tvbeta: the TV page with what is being tried out in the TV's browser, so that /tv stays as it
 * works. Now: blocks instead of the browser's pointer.
 */
export default function TvBetaPage() {
  const { lock, keys, moves, steps, wheels, clicks } = usePointerSteps()
  return (
    <div className={styles.beta}>
      <TvPage base="/tvbeta" />
      <RemoteReport name="BETA">
        <span>lock: {lock}</span>
        <span>moves: {moves}</span>
        <span>steps: {steps}</span>
        <span>wheel: {wheels}</span>
        <span>ok: {clicks}</span>
        <span>keys: {keys.join(', ') || 'none'}</span>
      </RemoteReport>
    </div>
  )
}
