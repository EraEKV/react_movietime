import { usePointerSteps } from '../hooks/usePointerSteps'
import TvPage from './TvPage'
import styles from './TvBetaPage.module.css'

/**
 * /tvbeta: the TV page with what is being tried out, so that /tv stays as it works. Now: blocks
 * instead of the browser's pointer. The line below is for a photo of the screen, so it isn't
 * translated.
 */
export default function TvBetaPage() {
  const { lock, keys, moves, steps, wheels, clicks } = usePointerSteps()
  return (
    <div className={styles.beta}>
      <TvPage base="/tvbeta" />
      <p className={styles.report} aria-hidden="true">
        <b>BETA</b>
        <span>lock: {lock}</span>
        <span>moves: {moves}</span>
        <span>steps: {steps}</span>
        <span>wheel: {wheels}</span>
        <span>ok: {clicks}</span>
        <span>keys: {keys.join(', ') || 'none'}</span>
        <span>
          {navigator.userAgent.match(/(Tizen|SamsungBrowser|Chrome|Web0S)\/?[ \d.]*/g)?.join(' ')}
        </span>
      </p>
    </div>
  )
}
