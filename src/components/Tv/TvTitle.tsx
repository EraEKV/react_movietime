import { useState } from 'react'
import type { EpisodeRef, PlayerChoice } from '../../types/player'
import type { TvNow } from '../../types/tv'
import { episodeKey } from '../../utils/library'
import { BEST_PLAYER } from '../../utils/players'
import TvPicker from './TvPicker'
import TvPlayer from './TvPlayer'

/** Each one is an entry of the browser's history, so the remote's Back walks through them. */
export type TvView = 'pick' | 'voice' | 'play'

interface TvTitleProps {
  code: string
  now: TvNow
  view: TvView
  onView: (view: TvView) => void
  onBack: () => void
}

const keyOf = (episode: EpisodeRef | null) =>
  episode ? episodeKey(episode.season, episode.episode) : 'film'

/** What the phone has sent: the player first, and behind it the choice of another episode. */
export default function TvTitle({ code, now, view, onView, onBack }: TvTitleProps) {
  const [opened, setOpened] = useState(now)
  const [at, setAt] = useState(now.episode)
  const [minute, setMinute] = useState(now.minute)
  const [watched, setWatched] = useState<string[]>([])
  const [choice, setChoice] = useState<PlayerChoice>({
    number: now.player ?? BEST_PLAYER,
    translation: now.translation,
  })

  if (view === 'play') {
    return (
      <TvPlayer
        key={opened.sentAt}
        code={code}
        now={opened}
        onEpisode={(episode) => {
          setAt(episode)
          setMinute(0)
        }}
        onPlace={setMinute}
        onWatched={(episode) => setWatched((before) => [...before, keyOf(episode)])}
      />
    )
  }
  return (
    <TvPicker
      now={now}
      at={at}
      watchedHere={(episode) => watched.includes(keyOf(episode))}
      choice={choice}
      onChoose={setChoice}
      choosingVoice={view === 'voice'}
      onVoice={() => onView('voice')}
      onBack={onBack}
      onWatch={(episode) => {
        // The one that was on: from where it stopped, unless it was watched to the end.
        const again = keyOf(episode) === keyOf(at) && !watched.includes(keyOf(episode))
        const start = again ? minute : 0
        setAt(episode)
        setMinute(start)
        // A new time makes it a new opening, also of the same episode.
        setOpened({
          ...now,
          episode,
          player: choice.number,
          translation: choice.translation,
          minute: start,
          sentAt: opened.sentAt + 1,
        })
        onView('play')
      }}
    />
  )
}
