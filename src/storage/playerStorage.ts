// The player and the translation picked last, on this device only: a TV and a phone differ.
import type { PlayerChoice } from '../types/player'

export const PLAYER_KEY = 'movietime.player.v1'

export function loadPlayerChoice(): PlayerChoice | null {
  try {
    const saved = JSON.parse(localStorage.getItem(PLAYER_KEY) ?? 'null') as Partial<PlayerChoice>
    if (!Number.isInteger(saved?.number)) return null
    return {
      number: Number(saved.number),
      translation: typeof saved.translation === 'string' ? saved.translation : null,
    }
  } catch {
    return null
  }
}

export function savePlayerChoice(choice: PlayerChoice): void {
  try {
    localStorage.setItem(PLAYER_KEY, JSON.stringify(choice))
  } catch {
    // Storage disabled: the choice still applies to the open page.
  }
}
