import { useEffect, useEffectEvent, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { canControl, timeAt } from '../../../api/_lib/room'
import { useEpisodeRatings } from '../../hooks/useEpisodeRatings'
import { useNow } from '../../hooks/useFriends'
import { useKinopoiskSearch } from '../../hooks/useKinopoiskSearch'
import { useLibraryEntry } from '../../hooks/useLibrary'
import { useRoomCall } from '../../hooks/useRoomCall'
import { useWatchedMark } from '../../hooks/useWatchedMark'
import { useWatchSettings } from '../../hooks/useWatchSettings'
import { aboutTitle, track } from '../../services/analytics'
import { loadWatchTarget } from '../../services/playbackService'
import { loadPlayers } from '../../services/playersService'
import { newRoomClient } from '../../services/roomService'
import { endpoints } from '../../shared/api/tmdb'
import { useFetch } from '../../shared/hooks/useFetch'
import { useRequest } from '../../shared/hooks/useRequest'
import { cx } from '../../shared/lib/cx'
import { episodeCode, formatRuntime } from '../../shared/lib/format'
import Button from '../../shared/ui/Button/Button'
import ErrorState from '../../shared/ui/EmptyState/ErrorState'
import EmptyState from '../../shared/ui/EmptyState/EmptyState'
import Toast from '../../shared/ui/Toast/Toast'
import { useAppDispatch } from '../../store/hooks'
import { savePlace } from '../../store/watchedThunks'
import type { LibraryMedia } from '../../types/library'
import type { MediaKey } from '../../types/media'
import type { EpisodeRef } from '../../types/player'
import type { MovieBase, SeriesBase } from '../../types/tmdb'
import { episodeAfter, firstNumber, isWatched } from '../../utils/episodes'
import { movieToLibraryMedia, seriesToLibraryMedia } from '../../utils/library'
import { mediaHref, parseMediaKey } from '../../utils/media'
import { BEST_PLAYER, toPlayerEpisode } from '../../utils/players'
import { ownerOf, roomLine } from '../../utils/roomLine'
import type { PlayerView } from '../../utils/roomSync'
import AfterWatch from '../WatchPanel/AfterWatch'
import { STARTED_SECONDS } from '../WatchPanel/started'
import ChooseVideo from './ChooseVideo'
import { usePosterTint } from '../../hooks/usePosterTint'
import { useTheme } from '../../hooks/useTheme'
import { useNewDesign } from '../../shared/hooks/useNewDesign'
import HostBar from './HostBar'
import RoomChat from './RoomChat'
import RoomClosed from './RoomClosed'
import RoomPanel, { type PanelTab } from './RoomPanel'
import RoomPlayer from './RoomPlayer'
import StatusLine from './StatusLine'
import VoiceInvite from './VoiceInvite'
import styles from './Room.module.css'

/** As long as the silence usually lasts; asking sooner only makes it longer. */
const LIST_AGAIN_MS = 15_000

interface RoomProps {
  id: string
  me: string
  /** Known from the door, before the connection is there. */
  mediaKey: MediaKey
  kpId: number
  /** Into the voice chat as soon as the room is open. */
  mic?: boolean
  onComeBack: () => void
}

/** Inside a room: the video, one line about what is going on, and the panel beside them. */
export default function Room({ id, me, mediaKey, kpId, mic = false, onComeBack }: RoomProps) {
  const { t } = useTranslation(['room', 'catalog', 'common'])
  const navigate = useNavigate()
  const dispatch = useAppDispatch()
  const [client] = useState(() => newRoomClient(id))
  useEffect(() => {
    client.start()
    return () => client.stop()
  }, [client])
  const { status, reason, room, log } = useSyncExternalStore(client.subscribe, client.getSnapshot)
  useNow(1000)
  const call = useRoomCall(client, me)

  // ---------- the title ----------
  const { mediaType, id: tmdbId } = parseMediaKey(mediaKey) ?? { mediaType: 'movie', id: 0 }
  const film = mediaType === 'movie'
  const movie = useFetch<MovieBase>(film ? endpoints.movieSummary(tmdbId) : null)
  const show = useFetch<SeriesBase>(film ? null : endpoints.seriesSummary(tmdbId))
  const sizes = show.data?.seasons ?? []
  const episodes = useEpisodeRatings(
    tmdbId,
    sizes
      .filter((season) => season.season_number > 0 && season.episode_count > 0)
      .map((season) => season.season_number),
  )
  const seasons = episodes.seasons ?? []
  const media = useMemo<LibraryMedia>(() => {
    if (movie.data) return movieToLibraryMedia(movie.data)
    if (show.data) return seriesToLibraryMedia(show.data)
    return {
      ...{ mediaType, tmdbId, title: '', posterPath: null, year: null, genreIds: [] },
      ...{ tmdbRating: null, runtime: null, totalEpisodes: null },
    }
  }, [movie.data, show.data, mediaType, tmdbId])
  const title = media.title || room?.video.title || ''
  const newDesign = useNewDesign()
  const { theme } = useTheme()
  const poster = movie.data || show.data ? media.posterPath : undefined
  usePosterTint(newDesign ? poster : undefined, [], theme)

  const canTalk = status === 'open' && room?.voice === true
  const talked = useRef(false)
  const talk = useEffectEvent(() => call.join())
  useEffect(() => {
    if (!mic || !canTalk || talked.current) return
    talked.current = true
    talk()
  }, [mic, canTalk])
  const players = useRequest(String(kpId), (_key, signal) => loadPlayers(kpId, signal))
  const player = players.data?.find((item) => item.number === BEST_PLAYER) ?? null
  // The list goes silent now and then. The others are waiting, so it is asked again by itself.
  const silent = players.status === 'success' && players.data.length === 0
  const { reload } = players
  useEffect(() => {
    if (!silent) return
    const timer = setTimeout(reload, LIST_AGAIN_MS)
    return () => clearTimeout(timer)
  }, [silent, reload])

  // ---------- this page ----------
  const [view, setView] = useState<{ take: number; view: PlayerView }>({ take: 0, view: 'loading' })
  const [refusedAt, setRefusedAt] = useState(-Infinity)
  const [tab, setTab] = useState<PanelTab>('chat')
  const [kino, setKino] = useState(false)
  const [folded, setFolded] = useState(false)
  /** The last line seen before the chat went out of sight; null while it is on the screen. */
  const [seen, setSeen] = useState<number | null>(null)
  const [fullscreen, setFullscreen] = useState(false)
  const [missedSince, setMissedSince] = useState<number | null>(null)
  const [closedAfter, setClosedAfter] = useState(0)
  const lastId = log[log.length - 1]?.id ?? 0
  const texts = (since: number) =>
    log.filter((entry) => entry.kind === 'text' && entry.uid !== me && entry.id > since).length

  /** The chat is shown or hidden: from here on new messages are counted, or are seen. */
  function look(next: { tab?: PanelTab; folded?: boolean }) {
    const chat = (next.tab ?? tab) === 'chat' && !(next.folded ?? folded)
    setSeen(chat ? null : (seen ?? lastId))
    if (next.tab) setTab(next.tab)
    if (next.folded !== undefined) setFolded(next.folded)
    if (chat) setMissedSince(null)
  }

  // The player's own full screen hides everything of ours.
  useEffect(() => {
    const handle = () => {
      const now = document.fullscreenElement?.tagName === 'IFRAME'
      setFullscreen(now)
      if (now) setMissedSince(client.getSnapshot().log.at(-1)?.id ?? 0)
    }
    document.addEventListener('fullscreenchange', handle)
    return () => document.removeEventListener('fullscreenchange', handle)
  }, [client])

  useEffect(() => {
    if (!kino) return
    const handle = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) setKino(false)
    }
    document.addEventListener('keydown', handle)
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', handle)
      document.body.style.overflow = overflow
    }
  }, [kino])

  // ---------- what is watched goes into everybody's own library ----------
  const entry = useLibraryEntry(mediaKey)
  const { rateEpisodes } = useWatchSettings()
  const { markWatching } = useKinopoiskSearch(mediaType, tmdbId)
  const current = room?.video.episode ?? null
  const episode =
    seasons
      .find((item) => item.number === current?.season)
      ?.episodes.find((item) => item.number === current?.episode) ?? null
  const following = current && episodeAfter(seasons, current)
  const known = film || episode !== null
  const target = useRequest(known ? `${mediaKey}:${episode?.id ?? 'film'}` : null, (_key, signal) =>
    loadWatchTarget(mediaKey, episode, signal),
  )
  const watched = useWatchedMark({
    media,
    series: show.data ? { sizes, over: !show.data.in_production } : undefined,
    seasons,
    current,
  })
  const loaded = Boolean(movie.data ?? show.data)
  // The room has reached the end: it is watched, also for somebody who came in late.
  const atEnd = loaded && known && room?.play.phase === 'ended'
  const markEnd = useEffectEvent(() => void watched.mark())
  useEffect(() => {
    if (atEnd) markEnd()
  }, [atEnd])

  function handlePlaying(seconds: number) {
    if (seconds !== STARTED_SECONDS || !loaded) return
    markWatching(media)
    track('watch', aboutTitle(mediaKey))
    if (current) void dispatch(savePlace(mediaKey, { episode: current, minute: 0 }))
  }

  if (status === 'refused' || status === 'closed') {
    return (
      <RoomClosed
        reason={reason ?? 'gone'}
        to={mediaHref(mediaType, tmdbId)}
        onComeBack={onComeBack}
      />
    )
  }

  const take = room?.take ?? 0
  const playerView = view.take === take ? view.view : 'loading'
  const chatHidden = tab !== 'chat' || folded
  const now = client.now()
  const line = roomLine({
    ...{ status, room, log, me, now, refusedAt, chatHidden },
    view: playerView,
  })
  const controls = room ? canControl(room, me) : false
  const owner = room && ownerOf(room)
  const ended = room?.play.phase === 'ended' && closedAfter !== take
  const choose = (next: EpisodeRef | null, translation: string | null) =>
    client.send({ type: 'video', episode: next, translation })
  const next = following && { season: following.season, episode: following.number }

  const leave = () => {
    client.leave()
    void navigate(mediaHref(mediaType, tmdbId))
  }

  return (
    <div className={cx(styles.room, kino && styles.kino, folded && styles.folded)}>
      {room && (
        <VoiceInvite
          roomId={id}
          people={room.people.filter((person) => person.uid !== me && person.voice)}
          free={
            call.state === 'off' &&
            !fullscreen &&
            !room.people.some((person) => person.uid === me && (person.voice || person.noVoice))
          }
          onJoin={call.join}
        />
      )}
      {call.mutedForMe && call.muted && <Toast icon="mic-off">{t('room:call.mutedForYou')}</Toast>}

      {kino && (
        <header className={styles.kinoHead}>
          <span className={styles.kinoTitle}>{title}</span>
          {current && (
            <span className={styles.note}>{episodeCode(current.season, current.episode)}</span>
          )}
          <span className={styles.space} />
          <kbd className={styles.key}>Esc</kbd>
          <Button onClick={() => setKino(false)}>{t('room:panel.kinoExit')}</Button>
        </header>
      )}

      <div className={styles.stage}>
        <div className={styles.video}>
          {room && player ? (
            <RoomPlayer
              key={take}
              client={client}
              room={room}
              me={me}
              player={player}
              episode={current && toPlayerEpisode(current, firstNumber(seasons, current.season))}
              title={current ? `${title} ${episodeCode(current.season, current.episode)}` : title}
              target={target.data}
              onView={(value) => setView({ take, view: value })}
              onRefused={() => setRefusedAt(client.now())}
              onPlaying={handlePlaying}
              onPlace={(minute) => {
                if (known) void dispatch(savePlace(mediaKey, { episode: current, minute }))
              }}
              onWatched={() => {
                if (loaded && known) void watched.mark()
              }}
            />
          ) : (
            players.status === 'success' && (
              <div className={styles.videoNote}>
                {silent ? (
                  <ErrorState
                    title={t('room:player.error')}
                    body={t('room:player.errorBody')}
                    onRetry={players.reload}
                  />
                ) : (
                  !player && <EmptyState icon="film" title={t('room:player.noBest')} />
                )}
              </div>
            )
          )}
        </div>
        <StatusLine
          line={line}
          room={room}
          missed={!fullscreen && missedSince !== null && chatHidden ? texts(missedSince) : 0}
          onSkip={() => client.send({ type: 'skip' })}
          onSeek={(at) => room && client.send({ type: 'seek', seq: room.play.seq, at })}
          onOpenChat={() => look({ tab: 'chat', folded: false })}
        />
        {newDesign && room && room.owner === me && room.people.length > 1 && (
          <HostBar
            room={room}
            me={me}
            onPause={() =>
              client.send({ type: 'pause', seq: room.play.seq, at: timeAt(room.play, now) })
            }
            onPlay={() => client.send({ type: 'play', seq: room.play.seq, at: room.play.at })}
            onMute={(uid) => client.send({ type: 'mute', uid })}
          />
        )}
        <div className={styles.under}>
          <div className={styles.about}>
            <h1 className={styles.title}>{title}</h1>
            <p className={styles.note}>
              {[
                current && t('catalog:pick.season', { number: current.season }),
                current && t('catalog:pick.episode', { number: current.episode }),
                formatRuntime(episode?.runtime ?? media.runtime),
                room?.video.translation,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
          <Button variant="ghost" icon="logout" onClick={leave}>
            {t('room:panel.leave')}
          </Button>
          {ended && loaded && (
            <AfterWatch
              done
              title={
                current
                  ? t('catalog:pick.watchedEpisode', {
                      code: episodeCode(current.season, current.episode),
                    })
                  : t('catalog:pick.afterFilm')
              }
              note={
                film
                  ? title
                  : !following
                    ? t('catalog:pick.afterLast')
                    : controls
                      ? episode?.name
                      : t('room:choose.nextOwner', { name: owner?.name ?? '' })
              }
              score={
                film || rateEpisodes ? { value: watched.score, onChange: watched.rate } : undefined
              }
              next={
                next && controls
                  ? {
                      label: t('room:choose.episode', {
                        code: episodeCode(next.season, next.episode),
                      }),
                      onClick: () => {
                        track('next_episode', aboutTitle(mediaKey))
                        choose(next, room.video.translation)
                      },
                    }
                  : undefined
              }
              onUndo={watched.takeBack ?? undefined}
              onClose={() => setClosedAfter(take)}
            />
          )}
        </div>
      </div>

      {room ? (
        <RoomPanel
          room={room}
          me={me}
          now={now}
          film={film}
          tab={tab}
          onTab={(value) => look({ tab: value })}
          kino={kino}
          onKino={() => setKino(!kino)}
          folded={folded}
          onFold={(value) => look({ folded: value })}
          unread={seen === null ? 0 : texts(seen)}
          call={call}
          onAllowCall={(on) => client.send({ type: 'voice-allowed', on })}
          onMute={(uid) => client.send({ type: 'mute', uid })}
          onVoiceAccess={(uid, on) => client.send({ type: 'voice-access', uid, on })}
          onRemove={(uid) => client.send({ type: 'remove', uid })}
          onLeave={leave}
          onClose={() => client.send({ type: 'close' })}
          chat={
            <RoomChat
              log={log}
              people={room.people}
              me={me}
              onSend={(text) => client.send({ type: 'text', text })}
            />
          }
          video={
            <ChooseVideo
              room={room}
              me={me}
              seasons={seasons}
              player={player}
              marks={{
                isWatched: (ref) =>
                  entry?.status === 'completed' || isWatched(seasons, entry?.progress ?? null, ref),
              }}
              onChoose={(ref, translation) => {
                choose(ref, translation)
                look({ tab: 'chat' })
              }}
            />
          }
        />
      ) : (
        <aside className={styles.panel} aria-hidden="true" />
      )}
    </div>
  )
}
