/** One voice-over (or subtitles) of a player, with its own address. */
export interface PlayerTranslation {
  name: string
  url: string
}

/** A player that has the title, as the players' API lists it. */
export interface Player {
  /** "Player 3": the numbers people know from the page with all the players. */
  number: number
  url: string
  /** Only where a translation can be opened by its address (Player 3); empty otherwise. */
  translations: PlayerTranslation[]
}

/** What the person picked last, kept on the device. */
export interface PlayerChoice {
  number: number
  translation: string | null
}

export interface EpisodeRef {
  season: number
  episode: number
}
