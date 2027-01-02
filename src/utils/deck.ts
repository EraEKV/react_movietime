// The deck on Home: what is in it and where each card stands. Pure functions.
import type { MediaKey, MediaSummary } from '../types/media'
import { mediaKey } from './media'

export const KINDS = ['all', 'movie', 'tv'] as const
export type Kind = (typeof KINDS)[number]
export const LENGTHS = ['any', 'short', 'mid', 'long'] as const
export type Length = (typeof LENGTHS)[number]

/** Minutes, both ends included. */
export const LENGTH_RANGE: Record<Length, { min?: number; max?: number }> = {
  any: {},
  short: { max: 90 },
  mid: { min: 90, max: 150 },
  long: { min: 150 },
}

export interface DeckTitle extends MediaSummary {
  key: MediaKey
  /** Why it fits the wish; only for a search by mood. */
  why: string | null
}

export const toDeckTitle = (item: MediaSummary, why: string | null = null): DeckTitle => ({
  ...item,
  key: mediaKey(item.mediaType, item.id),
  why,
})

/** One from each list in turn: a mixed row doesn't start with twenty films. */
export function interleave<T>(a: T[], b: T[]): T[] {
  const mixed: T[] = []
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    for (const item of [a[i], b[i]]) if (item !== undefined) mixed.push(item)
  }
  return mixed
}

/** An unknown length passes: it is no reason to hide a title. */
export function fitsLength(minutes: number | null, length: Length): boolean {
  const { min = 0, max = Infinity } = LENGTH_RANGE[length]
  return minutes === null || (minutes >= min && minutes <= max)
}

/** Cards further than this from the front are not drawn; the last one is there but unseen. */
export const FAR = 3

/**
 * Where card `index` of a closed ring stands relative to the front one: 0 in front, -1 and 1
 * beside it… Null when it is too far to be drawn.
 */
export function placeInRing(index: number, front: number, count: number): number | null {
  const ahead = (((index - front) % count) + count) % count
  const place = ahead > count / 2 ? ahead - count : ahead
  return Math.abs(place) <= FAR ? place : null
}

/** "22:19": when something that starts now ends, in the time of this device. */
export function endsAt(now: number, minutes: number): string {
  const end = new Date(now + minutes * 60_000)
  const two = (value: number) => String(value).padStart(2, '0')
  return `${two(end.getHours())}:${two(end.getMinutes())}`
}

/** The first sentence, when it is short enough to be one line of explanation. */
export function firstSentence(text: string, max = 160): string | null {
  const clean = text.trim()
  const sentence = /^.+?[.!?…](?=\s|$)/s.exec(clean)?.[0] ?? clean
  if (!sentence) return null
  if (sentence.length <= max) return sentence
  const cut = sentence.slice(0, max)
  return `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:–—-]+$/, '')}…`
}
