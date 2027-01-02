import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { canControl, timeAt, type RoomView } from '../../../api/_lib/room'
import type { RoomClient } from '../../services/roomService'
import type { Player, EpisodeRef } from '../../types/player'
import { createPlayerEar } from '../../utils/playerEar'
import { playerUrl } from '../../utils/players'
import { RoomSync, type PlayerView } from '../../utils/roomSync'
import { createWatchTracker, readPlayerEvent, type WatchTarget } from '../../utils/watchEnd'
import { PLAYER_ALLOW, PLAYER_SANDBOX } from '../IframePlayer/sandbox'
import styles from './Room.module.css'

interface RoomPlayerProps {
  client: RoomClient
  /** As it is when the player opens; a new `take` mounts a new player. */
  room: RoomView
  me: string
  player: Player
  /** As the player counts the episodes (toPlayerEpisode); null for a film. */
  episode: EpisodeRef | null
  title: string
  target: WatchTarget | null
  onView: (view: PlayerView) => void
  onRefused: () => void
  /** Once a second while the film goes, with the seconds it has been going. */
  onPlaying: (seconds: number) => void
  onPlace: (minute: number) => void
  onWatched: () => void
}

const TICK_MS = 250
/** Often enough for another device, and few enough writes (as in IframePlayer). */
const PLACE_EVERY_MIN = 2
/** A player that stays silent is opened again this many times, then the person is asked. */
const MAX_RELOADS = 3

/** Player 3 that does what the room says, and tells the room what this person does in it. */
export default function RoomPlayer(props: RoomPlayerProps) {
  const { client, room, me, player, episode, title, target } = props
  const { take } = room
  const frame = useRef<HTMLIFrameElement>(null)
  const [reloads, setReloads] = useState(0)
  const [src] = useState(() =>
    playerUrl(player, {
      translation: room.video.translation,
      episode,
      minute: Math.floor(timeAt(room.play, client.now())) / 60,
    }),
  )
  const [tracker] = useState(() => createWatchTracker({ exact: true, pauseIsExit: false }))
  useEffect(() => tracker.setTarget(target), [tracker, target])

  const onView = useEffectEvent(props.onView)
  const onRefused = useEffectEvent(props.onRefused)
  const onPlaying = useEffectEvent(props.onPlaying)
  const onWatched = useEffectEvent(props.onWatched)
  const onPlace = useEffectEvent((seconds: number) => {
    const minute = Math.floor(seconds / 60)
    if (minute > 0 && !(target && seconds >= target.endsAt)) props.onPlace(minute)
  })

  useEffect(() => {
    const { origin } = new URL(src)
    const sync = new RoomSync({
      command: (command) =>
        frame.current?.contentWindow?.postMessage(JSON.stringify(command), origin),
      send: client.send,
      now: client.now,
      clock: () => performance.now(),
      onView: (view) => onView(view),
      onRefused: () => onRefused(),
    })

    // Opened again: whatever was said about the last one is over.
    if (reloads > 0) onView('loading')
    const ear = createPlayerEar({
      ask: () =>
        frame.current?.contentWindow?.postMessage(JSON.stringify({ api: 'duration' }), origin),
      reload: () => reloads < MAX_RELOADS && setReloads(reloads + 1),
      clock: () => performance.now(),
    })
    const opened = frame.current
    opened?.addEventListener('load', ear.loaded)

    let known: RoomView | null = null
    let start: ReturnType<typeof setTimeout> | undefined
    let open = false
    function listen() {
      const snapshot = client.getSnapshot()
      const before = open
      open = snapshot.status === 'open'
      const latest = open ? snapshot.room : null
      // A new line of the chat is no answer to what was asked.
      if (latest === known && open === before) return
      known = latest
      const mine = latest?.take === take ? latest : null
      sync.update(mine && { take, play: mine.play, control: canControl(mine, me) })
      if (open && !before) sync.greet()
      // Exactly on time: waiting for the next tick would leave everybody a little apart.
      clearTimeout(start)
      const wait = mine ? mine.play.since - client.now() : 0
      if (wait > 0) start = setTimeout(() => sync.tick(), wait)
    }
    listen()
    const stopListening = client.subscribe(listen)

    let playedMs = 0
    let lastPlace = 0
    let lastAt = 0
    function tellPlace(atLeast: number) {
      const minute = Math.floor(sync.at / 60)
      if (Math.abs(minute - lastPlace) < atLeast) return
      lastPlace = minute
      onPlace(sync.at)
    }
    const timer = setInterval(() => {
      ear.tick()
      sync.tick()
      if (sync.at === lastAt) return
      lastAt = sync.at
      playedMs += TICK_MS
      if (playedMs % 1000 === 0) onPlaying(playedMs / 1000)
    }, TICK_MS)

    function handleMessage(event: MessageEvent) {
      if (event.origin !== origin || event.source !== frame.current?.contentWindow) return
      const message = readPlayerEvent(event.data)
      if (!message) return
      ear.heard()
      sync.event(message.event, message.seconds)
      if (message.event === 'timeupdate') {
        if (tracker.time(message.seconds).includes('watched')) onWatched()
        tellPlace(PLACE_EVERY_MIN)
      } else if (message.event === 'pause') tellPlace(1)
    }
    const handleHide = () => document.visibilityState === 'hidden' && tellPlace(1)
    window.addEventListener('message', handleMessage)
    document.addEventListener('visibilitychange', handleHide)
    return () => {
      stopListening()
      clearInterval(timer)
      clearTimeout(start)
      opened?.removeEventListener('load', ear.loaded)
      window.removeEventListener('message', handleMessage)
      document.removeEventListener('visibilitychange', handleHide)
      tellPlace(1)
    }
  }, [client, me, reloads, src, take, tracker])

  return (
    <iframe
      key={reloads}
      ref={frame}
      src={src}
      title={title}
      className={styles.iframe}
      sandbox={PLAYER_SANDBOX}
      allowFullScreen
      allow={PLAYER_ALLOW}
      referrerPolicy="origin"
    />
  )
}
