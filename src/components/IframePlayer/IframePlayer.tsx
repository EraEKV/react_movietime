import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { cx } from '../../shared/lib/cx'
import { allPlayersUrl } from '../../utils/players'
import {
  createWatchTracker,
  pauseMeansExit,
  readPlayerMessage,
  type WatchSignal,
  type WatchTarget,
} from '../../utils/watchEnd'
import styles from './IframePlayer.module.css'

/** One player opened directly, instead of the page that lists them all. */
export interface PlayerSource {
  url: string
  /** It tells the page where the video is (Player 3). */
  reportsTime: boolean
}

interface IframePlayerProps {
  kpId: number
  /** Left out: the page with all the players. */
  source?: PlayerSource | null
  title?: string
  /** Called every second once the player was started, with the seconds it has been playing. */
  onPlaying?: (seconds: number) => void
  /** When the video counts as watched; it may arrive after the player has started. */
  target?: WatchTarget | null
  /** The video is over, or the player went on to the next episode. */
  onSignal?: (signal: WatchSignal) => void
  /** The TV page: fills its container, takes the remote's focus once loaded, and closing it is
      the same as leaving fullscreen elsewhere. */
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
 * Without a `source` this is iframe.cloud/see, the page that lists all the players (1, 2, 3, 8…,
 * whichever have the title). It reports nothing, and neither do most players, but a video waits
 * for a tap to start, and a tap inside an iframe moves the page's focus to it. So focus on the
 * iframe means "started", and the time is how long the player was on screen, not a position.
 * Player 3 posts its time, so there both are exact.
 */
export default function IframePlayer(props: IframePlayerProps) {
  const src = props.source?.url ?? allPlayersUrl(props.kpId)
  // Another address is another video: everything counted so far starts over.
  return <Frame key={src} {...props} src={src} />
}

function Frame({
  src,
  source,
  title = 'Player',
  onPlaying,
  target = null,
  onSignal,
  fullPage = false,
}: IframePlayerProps & { src: string }) {
  const frame = useRef<HTMLIFrameElement>(null)
  const exact = source?.reportsTime ?? false
  const [tracker] = useState(() => createWatchTracker({ exact, pauseIsExit: pauseMeansExit() }))
  const reportPlaying = useEffectEvent((seconds: number) => onPlaying?.(seconds))
  const report = useEffectEvent((signals: WatchSignal[]) => signals.forEach((s) => onSignal?.(s)))

  useEffect(() => tracker.setTarget(target), [tracker, target])

  useEffect(() => {
    let started = false
    let seconds = 0
    let position = 0
    let lastPosition = 0

    /** Player 3 is playing when its time has moved; the others when they are on the screen. */
    function isPlaying(): boolean {
      if (exact) {
        const moved = position !== lastPosition
        lastPosition = position
        return moved
      }
      if (started) return document.visibilityState === 'visible'
      started = document.activeElement === frame.current
      return false
    }
    const timer = setInterval(() => {
      if (!isPlaying()) return
      reportPlaying(++seconds)
      if (!exact) report(tracker.time(seconds))
    }, TICK_MS)

    const origin = new URL(src).origin
    function handleMessage(event: MessageEvent) {
      if (!exact || event.origin !== origin) return
      const message = readPlayerMessage(event.data)
      if (!message) return
      position = message.seconds
      report(tracker.time(position))
      if (message.type === 'pause') report(tracker.paused())
    }

    let fullscreen = false
    function handleFullscreen() {
      const was = fullscreen
      fullscreen = frame.current !== null && document.fullscreenElement === frame.current
      if (was && !fullscreen) report(tracker.left())
    }

    window.addEventListener('message', handleMessage)
    document.addEventListener('fullscreenchange', handleFullscreen)
    return () => {
      clearInterval(timer)
      window.removeEventListener('message', handleMessage)
      document.removeEventListener('fullscreenchange', handleFullscreen)
      if (fullPage) report(tracker.left())
    }
  }, [exact, src, tracker, fullPage])

  return (
    <div className={cx(styles.wrapper, fullPage && styles.fullPage)}>
      <iframe
        ref={frame}
        src={src}
        title={title}
        className={styles.iframe}
        sandbox={SANDBOX}
        allowFullScreen
        allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
        // Player 3 refuses a page that hides its address. Only the site is told, not the title.
        referrerPolicy={source ? 'origin' : 'no-referrer'}
        loading={fullPage ? 'eager' : 'lazy'}
        onLoad={fullPage ? () => frame.current?.focus() : undefined}
      />
    </div>
  )
}
