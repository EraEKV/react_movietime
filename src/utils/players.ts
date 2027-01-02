// The players of a title: reading the API's answer, choosing one, and its address for an episode.
import type { EpisodeRef, Player, PlayerChoice, PlayerTranslation } from '../types/player'

/** The API's names → the numbers shown to people. */
const NUMBERS: Record<string, number> = {
  turbo: 1,
  collaps: 2,
  alloha: 3,
  videocdn: 4,
  vibix: 5,
  hdvb: 6,
  kodik: 7,
  veoveo: 8,
}

/** The one that says where the video is, and the default when the title has it. */
export const BEST_PLAYER = 3

export const reportsTime = (playerNumber: number): boolean => playerNumber === BEST_PLAYER

/** How each player is told where to start, in seconds. Player 1 has no such parameter. */
const START_PARAM: Record<number, string> = { 2: 'time', 3: 'start', 8: 't' }

export const canStartAt = (playerNumber: number): boolean => playerNumber in START_PARAM

/** The page with its own list of all the players: used when our list doesn't load. */
export const allPlayersUrl = (kpId: number): string => `https://iframe.cloud/see/${kpId}`

type Raw = Record<string, unknown>
const isRaw = (value: unknown): value is Raw => typeof value === 'object' && value !== null

/**
 * The addresses come from somebody else's API. Only https is let through, and never our own
 * origin: the iframe's sandbox has allow-same-origin, which would let such a page out of it.
 */
function safeUrl(value: unknown): string | null {
  try {
    const url = new URL(String(value))
    return url.protocol === 'https:' && url.origin !== window.location.origin ? url.href : null
  } catch {
    return null
  }
}

function readTranslations(value: unknown, playerUrl: string): PlayerTranslation[] {
  if (!Array.isArray(value)) return []
  const names = new Set<string>()
  return value.filter(isRaw).flatMap(({ name, iframeUrl }) => {
    const url = safeUrl(iframeUrl)
    // The same address as the player's: the translation can only be chosen inside it.
    if (!url || url === playerUrl || typeof name !== 'string' || !name || names.has(name)) return []
    names.add(name)
    return [{ name, url }]
  })
}

/** The API's answer → the players we know, the best one first. Anything odd is left out. */
export function parsePlayers(data: unknown): Player[] {
  const list = isRaw(data) && Array.isArray(data.data) ? data.data : []
  const players = new Map<number, Player>()
  for (const raw of list.filter(isRaw)) {
    const number = NUMBERS[String(raw.type).toLowerCase()]
    const url = safeUrl(raw.iframeUrl)
    if (!number || !url || players.has(number)) continue
    players.set(number, { number, url, translations: readTranslations(raw.translations, url) })
  }
  const rank = (player: Player) => (player.number === BEST_PLAYER ? 0 : player.number)
  // sort on a copy, not toSorted: TV browsers are years behind.
  return [...players.values()].sort((a, b) => rank(a) - rank(b))
}

/** The last choice when this title has it, otherwise the best one there is. */
export const pickPlayer = (players: Player[], choice: PlayerChoice | null): Player | undefined =>
  players.find((player) => player.number === choice?.number) ?? players[0]

/** The chosen translation when this player has it; null leaves the choice to the player. */
export const pickTranslation = (
  player: Player,
  name: string | null | undefined,
): PlayerTranslation | null => player.translations.find((item) => item.name === name) ?? null

/** The address that opens the player on an episode (films have none). */
export function playerUrl(
  player: Player,
  {
    translation,
    episode,
    minute = 0,
  }: { translation?: string | null; episode?: EpisodeRef | null; minute?: number } = {},
): string {
  const url = new URL(pickTranslation(player, translation)?.url ?? player.url)
  if (episode) {
    url.searchParams.set('season', String(episode.season))
    url.searchParams.set('episode', String(episode.episode))
  }
  const start = START_PARAM[player.number]
  if (start && minute > 0) url.searchParams.set(start, String(Math.round(minute * 60)))
  return url.href
}

/**
 * TMDB splits some long series into seasons but keeps counting the episodes: season 2 of One
 * Piece starts with episode 62. The players have such a series as one season.
 *
 * @param firstEpisode number of the season's first episode on TMDB
 */
export const toPlayerEpisode = (ref: EpisodeRef, firstEpisode: number): EpisodeRef =>
  ref.season > 1 && firstEpisode > 1 ? { season: 1, episode: ref.episode } : ref
