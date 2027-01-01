import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Season } from '../../hooks/useEpisodeRatings'
import { useLibrary, useLibraryEntry } from '../../hooks/useLibrary'
import { useWatchSettings } from '../../hooks/useWatchSettings'
import { aboutTitle, track } from '../../services/analytics'
import { loadWatchTarget } from '../../services/playbackService'
import { useRequest } from '../../shared/hooks/useRequest'
import { episodeCode } from '../../shared/lib/format'
import Button from '../../shared/ui/Button/Button'
import Icon from '../../shared/ui/Icon/Icon'
import SelectField from '../../shared/ui/SelectField/SelectField'
import { useAppDispatch } from '../../store/hooks'
import {
  markEpisodeWatched,
  markMovieWatched,
  savePlace,
  type UndoWatched,
} from '../../store/watchedThunks'
import type { LibraryMedia } from '../../types/library'
import type { EpisodeRef, Player, PlayerChoice } from '../../types/player'
import { episodeAfter, firstNumber, progressAt } from '../../utils/episodes'
import { episodeKey } from '../../utils/library'
import { mediaKey } from '../../utils/media'
import { playerUrl, reportsTime, toPlayerEpisode } from '../../utils/players'
import type { WatchSignal } from '../../utils/watchEnd'
import EpisodeRow, { type EpisodeMarks } from '../EpisodePicker/EpisodeRow'
import PlayerPicker from '../EpisodePicker/PlayerPicker'
import IframePlayer from '../IframePlayer/IframePlayer'
import AfterWatch from './AfterWatch'
import { STARTED_SECONDS } from './started'
import type { SeriesInfo } from './TitlePlayer'
import WatchedRow from './WatchedRow'
import styles from './Playing.module.css'

interface PlayingProps {
  kpId: number
  media: LibraryMedia
  series?: SeriesInfo
  seasons: Season[]
  players: Player[]
  player: Player
  translation: string | null
  /** The episode the player was opened on; null for a film. */
  opened: EpisodeRef | null
  /** Where the video starts, in whole minutes. */
  minute: number
  marks: EpisodeMarks
  hideSpoilers: boolean
  onOpen: (episode: EpisodeRef) => void
  onChoose: (choice: PlayerChoice, current: EpisodeRef | null, minute: number) => void
  onPlaying: (seconds: number) => void
}

const toRef = (episode: { season: number; number: number }): EpisodeRef => ({
  season: episode.season,
  episode: episode.number,
})
const codeOf = (ref: EpisodeRef) => episodeCode(ref.season, ref.episode)

/** The video, what can be done under it, and the other episodes. */
export default function Playing({
  kpId,
  media,
  series,
  seasons,
  players,
  player,
  translation,
  opened,
  minute,
  marks,
  hideSpoilers,
  onOpen,
  onChoose,
  onPlaying,
}: PlayingProps) {
  const { t } = useTranslation(['catalog', 'common'])
  const dispatch = useAppDispatch()
  const { update } = useLibrary()
  const { rateEpisodes } = useWatchSettings()
  const key = mediaKey(media.mediaType, media.tmdbId)
  const entry = useLibraryEntry(key)

  // Player 3 goes on to the next episode by itself: the address stays, this moves.
  const [current, setCurrent] = useState(opened)
  const [season, setSeason] = useState(opened?.season ?? null)
  const [after, setAfter] = useState<'finished' | 'maybe' | null>(null)
  /** The last minute the player has told, to open another one there. */
  const lastMinute = useRef(minute)
  const [undo, setUndo] = useState<{ run: UndoWatched } | null>(null)

  const film = media.mediaType === 'movie'
  const episode =
    current &&
    (seasons
      .find((item) => item.number === current.season)
      ?.episodes.find((item) => item.number === current.episode) ??
      null)
  const following = current && episodeAfter(seasons, current)
  const known = film || episode !== null
  const target = useRequest(known ? `${key}:${episode?.id ?? 'film'}` : null, (_key, signal) =>
    loadWatchTarget(key, episode, signal),
  )
  const watched = current !== null && marks.isWatched(current)

  async function mark() {
    if (!known) return
    let done: UndoWatched | null
    if (film) {
      done = await dispatch(markMovieWatched(media))
    } else {
      if (!current || !series) return
      const progress = progressAt(series.sizes, current, firstNumber(seasons, current.season))
      done = await dispatch(
        markEpisodeWatched(media, progress, series.over && isLast(seasons, current)),
      )
    }
    // Null: marked before. The way back from the first mark stays.
    if (done) setUndo({ run: done })
  }

  function handlePlace(at: number) {
    lastMinute.current = at
    if (known) void dispatch(savePlace(key, { episode: current, minute: at }))
  }

  function handlePlaying(seconds: number) {
    onPlaying(seconds)
    // Any player: after a while the episode counts as begun, even without a minute.
    if (seconds === STARTED_SECONDS + 1 && current) {
      void dispatch(savePlace(key, { episode: current, minute: 0 }))
    }
  }

  function handleSignal(signal: WatchSignal) {
    switch (signal) {
      case 'watched':
        return void mark()
      case 'finished':
        void mark()
        return setAfter('finished')
      case 'maybe':
        return following ? setAfter('maybe') : undefined
      case 'next':
        lastMinute.current = 0
        setAfter(null)
        setUndo(null)
        // Past the last known episode nobody can say what is playing.
        setCurrent(following && toRef(following))
        if (following) setSeason(following.season)
    }
  }

  function takeBack() {
    void undo?.run()
    setUndo(null)
    setAfter(null)
  }

  async function openNext() {
    if (!following) return
    if (after === 'maybe') await mark()
    track('next_episode', aboutTitle(key))
    onOpen(toRef(following))
  }

  function rate(value: number | null) {
    if (film) return void update(key, { score: value })
    if (!current || !entry) return
    const { [episodeKey(current.season, current.episode)]: _old, ...others } = entry.episodeScores
    void update(key, {
      episodeScores:
        value === null
          ? others
          : { ...others, [episodeKey(current.season, current.episode)]: value },
    })
  }

  const score = film
    ? (entry?.score ?? null)
    : current
      ? (entry?.episodeScores[episodeKey(current.season, current.episode)] ?? null)
      : null
  const shown = seasons.find((item) => item.number === season)

  return (
    <div className={shown ? styles.withEpisodes : undefined}>
      <div className={styles.video}>
        {import.meta.env.DEV && reportsTime(player.number) && <LocalAddress />}
        <IframePlayer
          kpId={kpId}
          source={{
            url: playerUrl(player, {
              translation,
              episode: opened && toPlayerEpisode(opened, firstNumber(seasons, opened.season)),
              minute,
            }),
            reportsTime: reportsTime(player.number),
          }}
          title={current ? `${media.title} ${codeOf(current)}` : media.title}
          onPlaying={handlePlaying}
          onPlace={handlePlace}
          target={target.data}
          onSignal={handleSignal}
        />
      </div>

      <div className={styles.under}>
        <div className={styles.change}>
          <PlayerPicker
            players={players}
            player={player}
            translation={translation}
            onChange={(choice) => onChoose(choice, current, lastMinute.current)}
          />
          <p className={styles.reopens}>
            <Icon name="refresh" size={16} />
            {t(reportsTime(player.number) ? 'pick.reopensHere' : 'pick.reopens')}
          </p>
        </div>
        <div className={styles.actions}>
          {current &&
            (watched ? (
              <>
                <p className={styles.watched}>
                  <Icon name="check" size={18} />
                  {t('pick.watchedEpisode', { code: codeOf(current) })}
                </p>
                {undo && (
                  <Button variant="ghost" icon="undo" onClick={takeBack}>
                    {t('common:actions.undo')}
                  </Button>
                )}
              </>
            ) : (
              <Button variant="ghost" icon="check" onClick={() => void mark()}>
                {t('pick.markEpisode', { code: codeOf(current) })}
              </Button>
            ))}
        </div>
        {film && <WatchedRow media={media} savesPlace={reportsTime(player.number)} />}

        {after === 'finished' && (
          <AfterWatch
            done
            title={
              current ? t('pick.watchedEpisode', { code: codeOf(current) }) : t('pick.afterFilm')
            }
            note={film ? media.title : following ? episode?.name : t('pick.afterLast')}
            score={film || rateEpisodes ? { value: score, onChange: rate } : undefined}
            next={
              following
                ? {
                    label: t('pick.afterNext', { code: codeOf(toRef(following)) }),
                    onClick: () => void openNext(),
                  }
                : undefined
            }
            onUndo={undo ? takeBack : undefined}
            onClose={() => setAfter(null)}
          />
        )}
        {after === 'maybe' && current && following && (
          <AfterWatch
            done={false}
            title={t('pick.afterMaybe', { code: codeOf(toRef(following)) })}
            note={t('pick.afterMaybeNote', { code: codeOf(current) })}
            next={{ label: t('pick.afterNextEpisode'), onClick: () => void openNext() }}
            onClose={() => setAfter(null)}
          />
        )}
      </div>

      {shown && (
        <div className={styles.side}>
          <div className={styles.list}>
            <SelectField
              label={t('pick.seasons')}
              hideLabel
              value={String(shown.number)}
              options={seasons.map(({ number }) => ({
                value: String(number),
                label: t('pick.season', { number }),
              }))}
              onChange={(value) => setSeason(Number(value))}
            />
            <EpisodeRow
              beside
              episodes={shown.episodes}
              selected={current}
              marks={{ ...marks, next: null, now: current }}
              hideSpoilers={hideSpoilers}
              onPick={onOpen}
            />
          </div>
        </div>
      )}
    </div>
  )
}

/** The very last episode of all the regular seasons, aired or not. */
function isLast(seasons: Season[], ref: EpisodeRef): boolean {
  const last = seasons[seasons.length - 1]
  return (
    last?.number === ref.season && last.episodes[last.episodes.length - 1]?.number === ref.episode
  )
}

/**
 * Only while developing. Player 3 answers "content not found" to an address without a dot, such
 * as localhost; the same server under movietime.localhost is fine.
 */
function LocalAddress() {
  const { protocol, hostname, port, pathname } = window.location
  if (hostname !== 'localhost') return null
  const address = `movietime.localhost:${port}`
  return (
    <p className={styles.local}>
      Player 3 doesn’t work on localhost. Open{' '}
      <a href={`${protocol}//${address}${pathname}`}>{address}</a> instead.
    </p>
  )
}
