import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useEpisodeRatings } from '../../hooks/useEpisodeRatings'
import { useWatchSettings } from '../../hooks/useWatchSettings'
import { loadPlayers } from '../../services/playersService'
import { endpoints, imageUrl, tmdbGet } from '../../shared/api/tmdb'
import { useRequest } from '../../shared/hooks/useRequest'
import { cx } from '../../shared/lib/cx'
import { episodeCode, formatRuntime, getYear } from '../../shared/lib/format'
import Icon from '../../shared/ui/Icon/Icon'
import SegmentedControl from '../../shared/ui/SegmentedControl/SegmentedControl'
import { saveWatchSettings } from '../../storage/watchSettingsStorage'
import type { EpisodeRef, PlayerChoice } from '../../types/player'
import type { MovieBase, SeriesBase } from '../../types/tmdb'
import type { TvNow } from '../../types/tv'
import { episodeAfter, isWatched, startEpisode } from '../../utils/episodes'
import { parseMediaKey } from '../../utils/media'
import { BEST_PLAYER, pickPlayer, pickTranslation } from '../../utils/players'
import { focusOnTv, handleRemoteKey } from '../../utils/remoteKeys'
import EpisodeRow from '../EpisodePicker/EpisodeRow'
import SeasonTabs from '../EpisodePicker/SeasonTabs'
import styles from './TvPicker.module.css'

interface TvPickerProps {
  now: TvNow
  /** The episode on the screen last. */
  at: EpisodeRef | null
  /** Watched to the end on this TV since the phone has sent the title. */
  watchedHere: (episode: EpisodeRef | null) => boolean
  choice: PlayerChoice
  onChoose: (choice: PlayerChoice) => void
  onWatch: (episode: EpisodeRef | null) => void
  /** The list of translations is its own screen: the remote's Back closes it. */
  choosingVoice: boolean
  onVoice: () => void
  onBack: () => void
}

interface Title {
  kicker: (string | null)[]
  overview: string | null
  backdrop: string | null
  /** Numbers of the regular seasons; none for a film. */
  seasons: number[]
}

async function loadTitle(now: TvNow, signal: AbortSignal): Promise<Title | null> {
  const media = parseMediaKey(now.mediaKey)
  if (!media) return null
  if (media.mediaType === 'movie') {
    const movie = await tmdbGet<MovieBase>(endpoints.movieSummary(media.id), { signal })
    return {
      kicker: [getYear(movie.release_date), formatRuntime(movie.runtime)],
      overview: movie.overview,
      backdrop: movie.backdrop_path,
      seasons: [],
    }
  }
  const series = await tmdbGet<SeriesBase>(endpoints.seriesSummary(media.id), { signal })
  return {
    kicker: [getYear(series.first_air_date)],
    overview: null,
    backdrop: series.backdrop_path,
    seasons: series.seasons
      .filter((season) => season.season_number > 0 && season.episode_count > 0)
      .map((season) => season.season_number),
  }
}

/**
 * What to watch next, chosen with the remote. The TV doesn't know the library: everything before
 * the episode the phone has sent counts as watched.
 */
export default function TvPicker({
  now,
  at,
  watchedHere,
  choice,
  onChoose,
  onWatch,
  choosingVoice,
  onVoice,
  onBack,
}: TvPickerProps) {
  const { t } = useTranslation(['tv', 'catalog'])
  const { hideSpoilers } = useWatchSettings()
  const root = useRef<HTMLDivElement>(null)
  const film = now.mediaKey.startsWith('movie')

  const title = useRequest(now.mediaKey, (_key, signal) => loadTitle(now, signal))
  const players = useRequest(String(now.kpId), (_key, signal) => loadPlayers(now.kpId, signal))
  const numbers = title.data?.seasons ?? []
  const loaded = useEpisodeRatings(parseMediaKey(now.mediaKey)?.id ?? 0, numbers)
  const seasons = loaded.seasons ?? []
  // Not for the players: their list can take 18 seconds, and the remote would be dead until then.
  const waiting = title.status === 'loading' || loaded.status === 'loading'

  const last = at ?? now.episode
  const finished = watchedHere(film ? null : last)
  const following = last && finished ? episodeAfter(seasons, last) : null
  const start = last ? null : startEpisode(seasons, undefined)
  const selected = following
    ? { season: following.season, episode: following.number }
    : (last ?? (start && { season: start.season, episode: start.number }))
  const [season, setSeason] = useState<number | null>(null)
  const shownSeason = season ?? selected?.season ?? null
  const shown = seasons.find((item) => item.number === shownSeason)

  const before = now.episode && { ...now.episode, watchedEpisodes: 0 }
  const marks = {
    next: selected,
    isWatched: (ref: EpisodeRef) =>
      watchedHere(ref) ||
      (before !== null &&
        !(ref.season === before.season && ref.episode === before.episode) &&
        isWatched(seasons, before, ref)),
  }

  const list = players.data ?? []
  const player = pickPlayer(list, choice)
  const voice = player && pickTranslation(player, choice.translation)

  // The remote has no pointer, so something always has the focus: after an episode the button
  // that starts the next one, otherwise the episode itself.
  useEffect(() => {
    if (waiting) return
    const find = (selector: string) => root.current?.querySelector<HTMLElement>(selector)
    focusOnTv(
      choosingVoice
        ? (find('[data-voice] [aria-pressed="true"]') ?? find('[data-voice] button'))
        : ((finished ? null : find('[data-episodes] [aria-pressed="true"]')) ??
            find('[data-first]')),
    )
  }, [waiting, choosingVoice, finished])

  const backdrop = imageUrl(title.data?.backdrop, 'w1280')
  const key = (symbol: string, text: string) => (
    <span>
      <kbd>{symbol}</kbd>
      {text}
    </span>
  )

  return (
    <div ref={root} className={styles.screen} onKeyDownCapture={handleRemoteKey}>
      <div className={styles.backdrop}>{backdrop && <img src={backdrop} alt="" />}</div>
      <div className={cx(styles.content, film && styles.film)} inert={choosingVoice}>
        <header className={styles.header}>
          <div>
            <p className={styles.label}>
              {[t(film ? 'picker.film' : 'picker.series'), ...(title.data?.kicker ?? [])]
                .filter(Boolean)
                .join(' · ')}
            </p>
            <h1 className={styles.title}>{now.title}</h1>
            {title.data?.overview && <p className={styles.overview}>{title.data.overview}</p>}
          </div>
          {!film && (
            <div data-row>
              <button
                type="button"
                className={styles.button}
                onClick={() => saveWatchSettings({ hideSpoilers: !hideSpoilers })}
              >
                <Icon name={hideSpoilers ? 'eye-off' : 'eye'} />
                {t(hideSpoilers ? 'catalog:pick.spoilers' : 'catalog:pick.spoilersShown')}
              </button>
            </div>
          )}
        </header>

        {!film && (
          <div className={styles.rows}>
            {shown && (
              <>
                <div data-row className={styles.seasons}>
                  <SeasonTabs
                    seasons={seasons.map((item) => item.number)}
                    value={shown.number}
                    onChange={setSeason}
                  />
                </div>
                <p className={styles.count}>
                  {t('picker.of', {
                    current:
                      selected?.season === shown.number
                        ? shown.episodes.findIndex((item) => item.number === selected.episode) + 1
                        : 1,
                    total: shown.episodes.length,
                  })}
                </p>
                <div data-row data-episodes className={styles.episodes}>
                  <EpisodeRow
                    episodes={shown.episodes}
                    selected={selected}
                    marks={marks}
                    hideSpoilers={hideSpoilers}
                    onPick={onWatch}
                  />
                </div>
              </>
            )}
          </div>
        )}

        {finished && (
          <p className={styles.done} role="status">
            <Icon name="check" size={28} />
            {film || !last
              ? t('catalog:pick.afterFilm')
              : t('catalog:pick.watchedEpisode', { code: episodeCode(last.season, last.episode) })}
          </p>
        )}

        <div data-row className={styles.controls}>
          {player && (
            <>
              <SegmentedControl
                label={t('catalog:pick.player')}
                value={String(player.number)}
                onChange={(value) => onChoose({ ...choice, number: Number(value) })}
                options={list.map(({ number }) => ({
                  value: String(number),
                  label: String(number),
                  name: t('catalog:pick.playerNumber', { number }),
                  note: number === BEST_PLAYER ? t('catalog:pick.recommended') : undefined,
                }))}
              />
              {player.translations.length > 0 ? (
                <button type="button" className={cx(styles.button, styles.voice)} onClick={onVoice}>
                  <small>{t('catalog:pick.voice')}</small>
                  <span>{voice?.name ?? t('catalog:pick.voiceAuto')}</span>
                  <Icon name="chevron-right" />
                </button>
              ) : (
                <p className={cx(styles.button, styles.voice, styles.inside)}>
                  {t('catalog:pick.voiceInside')}
                </p>
              )}
            </>
          )}
          <span className={styles.spacer} />
          {film && finished && (
            <button type="button" className={styles.button} data-first onClick={onBack}>
              {t('catalog:pick.done')}
            </button>
          )}
          <button
            type="button"
            className={cx(styles.button, styles.watch)}
            data-first={film && finished ? undefined : true}
            disabled={waiting}
            onClick={() => onWatch(film ? null : selected)}
          >
            <Icon name="play" />
            {film
              ? t('catalog:pick.watchFilm')
              : selected
                ? t('catalog:pick.watchEpisode', {
                    code: episodeCode(selected.season, selected.episode),
                  })
                : t('catalog:pick.watchPlain')}
          </button>
        </div>

        <p className={styles.keys} aria-hidden="true">
          {key('▲▼', t('picker.rows'))}
          {key('◀▶', t('picker.inRow'))}
          {key('OK', t('picker.choose'))}
          {key('↩', t('picker.close'))}
          <span className={styles.spacer} />
          {key('↩', t('picker.during'))}
        </p>
      </div>

      {choosingVoice && player && (
        <div data-voice className={styles.panel}>
          <h2 className={styles.panelTitle}>{t('catalog:pick.voice')}</h2>
          <ul className={styles.voices}>
            {[null, ...player.translations.map(({ name }) => name)].map((name) => (
              <li key={name ?? ''} data-row>
                <button
                  type="button"
                  className={styles.option}
                  aria-pressed={name === (voice?.name ?? null)}
                  onClick={() => {
                    onChoose({ number: player.number, translation: name })
                    onBack()
                  }}
                >
                  {name ?? t('catalog:pick.voiceAuto')}
                  {name === (voice?.name ?? null) && <Icon name="check" size={28} />}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
