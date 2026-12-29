import { useEffect, useEffectEvent, useRef } from 'react'
import { cx } from '../../shared/lib/cx'
import styles from './IframePlayer.module.css'

interface IframePlayerProps {
  kpId: number
  title?: string
  /** Called every second once the player was started, with the seconds it has been on screen. */
  onPlaying?: (seconds: number) => void
  /** The TV page: fills its container and takes the remote's focus once loaded. */
  fullPage?: boolean
}

const TICK_MS = 1000

/**
 * What the player page may do. The list leaves out `allow-popups` and
 * `allow-top-navigation*` on purpose: an ad can neither open a tab nor take this page away.
 * The frames inside the player inherit the same limits.
 */
const SANDBOX = [
  'allow-scripts',
  'allow-same-origin',
  'allow-forms',
  'allow-presentation',
  'allow-orientation-lock',
].join(' ')

/**
 * iframe.cloud has two players: /iframe plays the video itself, /see embeds other sites'
 * players with their ads. /iframe is used on every device; it goes to /see on its own when
 * it has no video for the title.
 *
 * The player reports nothing to this page, but it waits for a tap to start, and a tap inside an
 * iframe moves the page's focus to it. So focus on the iframe means "started". Pausing and
 * seeking can't be seen: the time is how long the player was on screen, not a position.
 */
export default function IframePlayer({
  kpId,
  title = 'Player',
  onPlaying,
  fullPage = false,
}: IframePlayerProps) {
  const frame = useRef<HTMLIFrameElement>(null)
  const report = useEffectEvent((seconds: number) => onPlaying?.(seconds))

  useEffect(() => {
    let started = false
    let seconds = 0
    const timer = setInterval(() => {
      if (!started) started = document.activeElement === frame.current
      else if (document.visibilityState === 'visible') report(++seconds)
    }, TICK_MS)
    return () => clearInterval(timer)
  }, [])

  return (
    <div className={cx(styles.wrapper, fullPage && styles.fullPage)}>
      <iframe
        ref={frame}
        src={`https://iframe.cloud/iframe/${kpId}`}
        title={title}
        className={styles.iframe}
        sandbox={SANDBOX}
        allowFullScreen
        allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
        referrerPolicy="no-referrer"
        loading={fullPage ? 'eager' : 'lazy'}
        onLoad={fullPage ? () => frame.current?.focus() : undefined}
      />
    </div>
  )
}
