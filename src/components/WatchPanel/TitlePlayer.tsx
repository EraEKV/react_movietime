import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useEpisodeRatings } from '../../hooks/useEpisodeRatings'
import type { KinopoiskSearch } from '../../hooks/useKinopoiskSearch'
import { useLibrary, useLibraryEntry } from '../../hooks/useLibrary'
import { useWatchSettings } from '../../hooks/useWatchSettings'
import { aboutTitle, track } from '../../services/analytics'
import { loadPlayers } from '../../services/playersService'
import { useRequest } from '../../shared/hooks/useRequest'
import { episodeCode } from '../../shared/lib/format'
import Button from '../../shared/ui/Button/Button'
import Section from '../../shared/ui/Section/Section'
import { loadPlayerChoice, savePlayerChoice } from '../../storage/playerStorage'
import { saveWatchSettings } from '../../storage/watchSettingsStorage'
import type { LibraryMedia } from '../../types/library'
import type { EpisodeRef, PlayerChoice } from '../../types/player'
import { isWatched, nextUnwatched, startEpisode } from '../../utils/episodes'
import type { SeasonSize } from '../../utils/library'
import { mediaKey } from '../../utils/media'
import { BEST_PLAYER, pickPlayer, pickTranslation } from '../../utils/players'
import EpisodeRow from '../EpisodePicker/EpisodeRow'
import PlayerPicker from '../EpisodePicker/PlayerPicker'
import PlayerTip from '../EpisodePicker/PlayerTip'
import SeasonTabs from '../EpisodePicker/SeasonTabs'
import IframePlayer from '../IframePlayer/IframePlayer'
import WatchOnTvButton from '../Tv/WatchOnTvButton'
import PickerSkeleton from './PickerSkeleton'
import Playing from './Playing'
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
}

/** Playing this long means watching, not a look at the wrong film or a player that is stuck. */
const STARTED_SECONDS = 30

/**
 * First what to watch and in which player, then the video. When the list of players doesn't
 * load, the page with all of them opens at once, as if there were nothing to choose.
 */
export default function TitlePlayer({ kp, kpId, media, series }: TitlePlayerProps) {
  const { t } = useTranslation('catalog')
  const key = mediaKey(media.mediaType, media.tmdbId)
  const entry = useLibraryEntry(key)
  const { status: libraryStatus } = useLibrary()
  const { hideSpoilers } = useWatchSettings()
  const place = useRef<HTMLDivElement>(null)

  const players = useRequest(String(kpId), (_key, signal) => loadPlayers(kpId, signal))
  const numbers = (series?.sizes ?? [])
    .filter((season) => season.season_number > 0 && season.episode_count > 0)
    .map((season) => season.season_number)
  const episodes = useEpisodeRatings(media.tmdbId, numbers)
  const seasons = episodes.seasons ?? []

  const [choice, setChoice] = useState<PlayerChoice | null>(loadPlayerChoice)
  const [picked, setPicked] = useState<EpisodeRef | null>(null)
  const [season, setSeason] = useState<number | null>(null)
  /** What is open; a new `id` opens the video again. */
  const [opened, setOpened] = useState<{ id: number; episode: EpisodeRef | null } | null>(null)
  const marked = useRef(false)

  // The button that opens this is in the hero, a screen higher on a phone.
  // Braces: new browsers return a promise here, which React would take for a cleanup.
  useEffect(() => {
    void place.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
  }, [])

  function handlePlaying(seconds: number) {
    // Once per visit: a status the user changes afterwards (or an Undo) is left alone.
    if (!marked.current && seconds >= STARTED_SECONDS) marked.current = kp.markWatching(media)
    // Exactly once for every opened video: the seconds start over with each of them.
    if (seconds === STARTED_SECONDS) track('watch', aboutTitle(key))
  }
  const open = (episode: EpisodeRef | null) =>
    setOpened((before) => ({ id: (before?.id ?? 0) + 1, episode }))
  function choose(next: PlayerChoice) {
    setChoice(next)
    savePlayerChoice(next)
  }

  const film = media.mediaType === 'movie'
  const waiting =
    players.status === 'loading' || episodes.status === 'loading' || libraryStatus === 'loading'
  const list = players.data ?? []
  const player = pickPlayer(list, choice)
  const translation = player ? (pickTranslation(player, choice?.translation)?.name ?? null) : null

  const first = startEpisode(seasons, entry)
  const selected = picked ?? (first && { season: first.season, episode: first.number })
  const progress = entry?.progress ?? null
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
  } else if (!player) {
    content = (
      <>
        <IframePlayer kpId={kpId} title={media.title} onPlaying={handlePlaying} />
        <WatchedRow media={media} />
      </>
    )
  } else if (opened) {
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
        marks={marks}
        hideSpoilers={hideSpoilers}
        onOpen={open}
        onChoose={(next, current) => {
          choose(next)
          open(current)
        }}
        onPlaying={handlePlaying}
      />
    )
  } else {
    const shown = seasons.find((item) => item.number === shownSeason)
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
        <div className={styles.actions}>
          <Button variant="primary" size="lg" icon="play" onClick={() => open(selected)}>
            {film
              ? t('pick.watchFilm')
              : selected
                ? t('pick.watchEpisode', { code: episodeCode(selected.season, selected.episode) })
                : t('pick.watchPlain')}
          </Button>
          <WatchOnTvButton
            kp={kp}
            media={media}
            size="lg"
            request={{ episode: selected, player: player.number, translation }}
          />
        </div>
      </div>
    )
  }

  return (
    <div ref={place} className={styles.place}>
      <Section
        title={t(film || (!waiting && !player) ? 'player.title' : 'pick.episodes')}
        aside={
          <div className={styles.aside}>
            {seasons.length > 0 && player && (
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
