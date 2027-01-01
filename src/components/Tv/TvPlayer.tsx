import { useState } from 'react'
import { loadPlayback, loadWatchTarget } from '../../services/playbackService'
import { useRequest } from '../../shared/hooks/useRequest'
import type { EpisodeRef } from '../../types/player'
import type { TvNow } from '../../types/tv'
import { pickPlayer, playerUrl, reportsTime, toPlayerEpisode } from '../../utils/players'
import type { WatchSignal } from '../../utils/watchEnd'
import IframePlayer from '../IframePlayer/IframePlayer'

interface TvPlayerProps {
  /** The code of this TV: its document is where it reports what was watched. */
  code: string
  now: TvNow
  /** The player went on to another episode by itself. */
  onEpisode?: (episode: EpisodeRef) => void
  /** Watched to the end; null for a film. */
  onWatched?: (episode: EpisodeRef | null) => void
  /** Where the video is, in whole minutes. */
  onPlace?: (minute: number) => void
}

/** On the TV: the player over the whole page, opened on what was chosen. */
export default function TvPlayer({ code, now, onEpisode, onWatched, onPlace }: TvPlayerProps) {
  // Player 3 goes on to the next episodes by itself, so this moves along with it.
  const [passed, setPassed] = useState(0)
  const playback = useRequest(now.player ? `${now.mediaKey}:${now.sentAt}` : null, (_key, signal) =>
    loadPlayback(now, signal),
  )

  const episodes = playback.data?.episodes ?? []
  const first = episodes.findIndex((episode) => episode.number === now.episode?.episode)
  const current = first === -1 ? null : (episodes[first + passed] ?? null)
  const player = pickPlayer(
    playback.data?.players ?? [],
    now.player ? { number: now.player, translation: now.translation } : null,
  )
  const exact = player !== undefined && reportsTime(player.number)
  const known = exact && (now.episode === null || current !== null)
  const target = useRequest(
    known ? `${now.mediaKey}:${current?.id ?? 'film'}` : null,
    (_key, signal) => loadWatchTarget(now.mediaKey, current, signal),
  )

  async function handleSignal(signal: WatchSignal) {
    if (signal === 'next') {
      const next = episodes[first + passed + 1]
      setPassed(passed + 1)
      if (next) onEpisode?.({ season: next.season, episode: next.number })
      return
    }
    if (signal === 'maybe' || !known) return
    const episode = current && { season: current.season, episode: current.number }
    onWatched?.(episode)
    try {
      const { reportWatched } = await import('../../services/tvService')
      await reportWatched(code, { mediaKey: now.mediaKey, episode })
    } catch (error) {
      // The film goes on; the title can still be marked on the phone.
      console.warn('Could not report what was watched', error)
    }
  }

  async function handlePlace(minute: number) {
    if (!known) return
    onPlace?.(minute)
    const episode = current && { season: current.season, episode: current.number }
    try {
      const { reportPlace } = await import('../../services/tvService')
      await reportPlace(code, { mediaKey: now.mediaKey, episode, minute })
    } catch (error) {
      console.warn('Could not report where the video is', error)
    }
  }

  // The page stays black, like the player, until the address is known.
  if (playback.status === 'loading') return null

  const source = player && {
    url: playerUrl(player, {
      translation: now.translation,
      episode: now.episode && toPlayerEpisode(now.episode, episodes[0]?.number ?? 1),
      minute: now.minute,
    }),
    reportsTime: exact,
  }
  return (
    <IframePlayer
      kpId={now.kpId}
      source={source}
      title={now.title}
      target={target.data}
      onSignal={(signal) => void handleSignal(signal)}
      onPlace={(minute) => void handlePlace(minute)}
      fullPage
    />
  )
}
