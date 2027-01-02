import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useEpisodeRatings } from '../../hooks/useEpisodeRatings'
import type { KinopoiskSearch } from '../../hooks/useKinopoiskSearch'
import { useLibrary, useLibraryEntry } from '../../hooks/useLibrary'
import { useWatchSettings } from '../../hooks/useWatchSettings'
import { aboutTitle, track } from '../../services/analytics'
import { loadPlayers } from '../../services/playersService'
import { useRequest } from '../../shared/hooks/useRequest'
import { episodeCode, formatRuntime } from '../../shared/lib/format'
import Button from '../../shared/ui/Button/Button'
import Icon from '../../shared/ui/Icon/Icon'
import Section from '../../shared/ui/Section/Section'
import { loadPlayerChoice, savePlayerChoice } from '../../storage/playerStorage'
import { saveWatchSettings } from '../../storage/watchSettingsStorage'
import type { LibraryMedia } from '../../types/library'
import type { EpisodeRef, PlayerChoice } from '../../types/player'
import { isWatched, nextUnwatched, startedPlace, startEpisode } from '../../utils/episodes'
import type { SeasonSize } from '../../utils/library'
import { mediaKey } from '../../utils/media'
import { BEST_PLAYER, canStartAt, pickPlayer, pickTranslation } from '../../utils/players'
import EpisodeRow from '../EpisodePicker/EpisodeRow'
import PlayerPicker from '../EpisodePicker/PlayerPicker'
import PlayerTip from '../EpisodePicker/PlayerTip'
import SeasonTabs from '../EpisodePicker/SeasonTabs'
import IframePlayer from '../IframePlayer/IframePlayer'
import TogetherButton from '../Room/TogetherButton'
import WatchOnTvButton from '../Tv/WatchOnTvButton'
import PickerSkeleton, { ControlsSkeleton } from './PickerSkeleton'
import Playing from './Playing'
import { STARTED_SECONDS } from './started'
import WatchedRow from './WatchedRow'
import styles from './TitlePlayer.module.css'

export interface SeriesInfo {
  sizes: SeasonSize[]
  /** No more episodes are coming: after the last one the series is completed. */
  over: boolean
}

interface TitlePlayerProps {
  kp: KinopoiskSearch
  kpId: number
  media: LibraryMedia
  series?: SeriesInfo
  /** The episode to begin with instead of the next one. */
  start?: EpisodeRef
}

/**
 * First what to watch and in which player, then the video. When the list of players doesn't
 * load, "Watch" opens the page with all of them (a film does that by itself).
 */
export default function TitlePlayer({ kp, kpId, media, series, start }: TitlePlayerProps) {
  const { t } = useTranslation('catalog')
  const key = mediaKey(media.mediaType, media.tmdbId)
  const entry = useLibraryEntry(key)
  const { status: libraryStatus } = useLibrary()
  const { hideSpoilers } = useWatchSettings()
  const section = useRef<HTMLDivElement>(null)

  const players = useRequest(String(kpId), (_key, signal) => loadPlayers(kpId, signal))
  const numbers = (series?.sizes ?? [])
    .filter((season) => season.season_number > 0 && season.episode_count > 0)
    .map((season) => season.season_number)
  const episodes = useEpisodeRatings(media.tmdbId, numbers)
  const seasons = episodes.seasons ?? []

  const [choice, setChoice] = useState<PlayerChoice | null>(loadPlayerChoice)
  const [picked, setPicked] = useState<EpisodeRef | null>(start ?? null)
  const [season, setSeason] = useState<number | null>(null)
  /** What is open; a new `id` opens the video again. */
  const [opened, setOpened] = useState<{
    id: number
    episode: EpisodeRef | null
    /** Fixed when it opens: the saved place moves on while the video plays. */
    minute: number
  } | null>(null)
  const marked = useRef(false)

  // The button that opens this is in the hero, a screen higher on a phone.
  // Braces: new browsers return a promise here, which React would take for a cleanup.
  useEffect(() => {
    void section.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
  }, [])

  function handlePlaying(seconds: number) {
    // Once per visit: a status the user changes afterwards (or an Undo) is left alone.
    if (!marked.current && seconds >= STARTED_SECONDS) marked.current = kp.markWatching(media)
    // Exactly once for every opened video: the seconds start over with each of them.
    if (seconds === STARTED_SECONDS) track('watch', aboutTitle(key))
  }
  const open = (episode: EpisodeRef | null, minute = stoppedMinute(episode)) =>
    setOpened((before) => ({ id: (before?.id ?? 0) + 1, episode, minute }))
  function choose(next: PlayerChoice) {
    setChoice(next)
    savePlayerChoice(next)
  }

  const film = media.mediaType === 'movie'
  const listing = players.status === 'loading'
  // The episodes don't wait for the players; a film has nothing else to show.
  const waiting = episodes.status === 'loading' || libraryStatus === 'loading' || (film && listing)
  const list = players.data ?? []
  const player = pickPlayer(list, choice)
  const translation = player ? (pickTranslation(player, choice?.translation)?.name ?? null) : null

  const first = startEpisode(seasons, entry)
  const selected = picked ?? (first && { season: first.season, episode: first.number })
  const progress = entry?.progress ?? null
  const place = startedPlace(seasons, entry)
  /** Where this episode, or the film, was left; 0 when it wasn't begun. */
  function stoppedMinute(episode: EpisodeRef | null): number {
    if (film) return entry?.stoppedAt ?? 0
    const same = place?.season === episode?.season && place?.episode === episode?.episode
    return same ? (place?.minute ?? 0) : 0
  }
  const next = entry?.status === 'completed' ? null : nextUnwatched(seasons, progress)
  const marks = {
    isWatched: (ref: EpisodeRef) =>
      entry?.status === 'completed' || isWatched(seasons, progress, ref),
    next: next && { season: next.season, episode: next.number },
  }
  const shownSeason = season ?? selected?.season ?? seasons[0]?.number ?? 1

  let content
  if (waiting) {
    content = <PickerSkeleton film={film} />
  } else if (!player && !listing && (film || opened)) {
    content = (
      <>
        <IframePlayer kpId={kpId} title={media.title} onPlaying={handlePlaying} />
        <WatchedRow media={media} />
      </>
    )
  } else if (player && opened) {
    content = (
      <Playing
        key={opened.id}
        kpId={kpId}
        media={media}
        series={series}
        seasons={seasons}
        players={list}
        player={player}
        translation={translation}
        opened={opened.episode}
        minute={opened.minute}
        marks={marks}
        hideSpoilers={hideSpoilers}
        onOpen={open}
        onChoose={(next, current, minute) => {
          choose(next)
          open(current, minute)
        }}
        onPlaying={handlePlaying}
      />
    )
  } else {
    const shown = seasons.find((item) => item.number === shownSeason)
    const minute = stoppedMinute(selected)
    const time = formatRuntime(minute)
    content = (
      <div className={styles.picker}>
        {shown && (
          <div className={styles.episodes}>
            <SeasonTabs
              seasons={seasons.map((item) => item.number)}
              value={shownSeason}
              onChange={setSeason}
            />
            <EpisodeRow
              episodes={shown.episodes}
              selected={selected}
              marks={marks}
              hideSpoilers={hideSpoilers}
              onPick={setPicked}
            />
          </div>
        )}
        {listing && <ControlsSkeleton />}
        {!listing && !player && (
          <p className={styles.stopped}>
            <Icon name="info" size={18} />
            {t('pick.insideEpisode')}
          </p>
        )}
        {player && (
          <>
            <PlayerTip
              players={list}
              player={player}
              film={film}
              onUseBest={() =>
                choose({ number: BEST_PLAYER, translation: choice?.translation ?? null })
              }
            />
            <PlayerPicker
              players={list}
              player={player}
              translation={choice?.translation ?? null}
              onChange={choose}
            />
          </>
        )}
        <div className={styles.actions}>
          <Button
            variant="primary"
            size="lg"
            icon="play"
            // Pressed before the list has come: it opens by itself then.
            loading={listing && opened !== null}
            onClick={() => open(selected)}
          >
            {film
              ? t(minute > 0 ? 'pick.continueFilm' : 'pick.watchFilm')
              : selected && (player || listing)
                ? t(minute > 0 ? 'pick.continueEpisode' : 'pick.watchEpisode', {
                    code: episodeCode(selected.season, selected.episode),
                  })
                : t('pick.watchPlain')}
          </Button>
          <WatchOnTvButton
            kp={kp}
            media={media}
            size="lg"
            request={{
              episode: selected,
              player: player?.number ?? choice?.number ?? BEST_PLAYER,
              translation: player ? translation : (choice?.translation ?? null),
              minute,
            }}
          />
          <TogetherButton
            media={media}
            kpId={kpId}
            players={listing ? null : list}
            episode={selected}
            translation={choice?.translation ?? null}
            minute={minute}
          />
        </div>
        {time && player && (
          <p className={styles.stopped}>
            <Icon name="clock" size={18} />
            {t(canStartAt(player.number) ? 'pick.stoppedHere' : 'pick.stoppedMove', { time })}
          </p>
        )}
      </div>
    )
  }

  return (
    <div ref={section} className={styles.place}>
      <Section
        title={t(film ? 'player.title' : 'pick.episodes')}
        aside={
          <div className={styles.aside}>
            {seasons.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                icon={hideSpoilers ? 'eye-off' : 'eye'}
                aria-pressed={!hideSpoilers}
                onClick={() => saveWatchSettings({ hideSpoilers: !hideSpoilers })}
              >
                {t(hideSpoilers ? 'pick.spoilers' : 'pick.spoilersShown')}
              </Button>
            )}
            <Button variant="ghost" size="sm" icon="edit" onClick={kp.correct}>
              {t('player.wrongFilm')}
            </Button>
          </div>
        }
      >
        {content}
      </Section>
    </div>
  )
}
