import type { MoodLanguage, MoodResult, Refinement } from '../../api/_lib/mood'
import type { LibraryEntry } from '../types/library'
import { track } from './analytics'
import { moodKey, titlesToSkip, withoutWatched } from '../utils/mood'
import { loadAuthService } from './loadAuthService'

export interface MoodWish {
  query: string
  language: MoodLanguage
  without: string[]
  refine: Refinement[]
  exclude: string[]
}

/** The daily limit of new searches is used up; `resetsAt` is when it starts again. */
export class MoodLimitError extends Error {
  readonly resetsAt: string
  constructor(resetsAt: string) {
    super('daily-limit')
    this.resetsAt = resetsAt
  }
}

/** Answers of this visit: going back from a title shows the same list at once. */
const answers = new Map<string, MoodResult>()

/** Asks the server (api/mood.ts). The token is optional: guests have a smaller daily limit. */
export async function findByMood(wish: MoodWish, signal?: AbortSignal): Promise<MoodResult> {
  const body = JSON.stringify(wish)
  const known = answers.get(body)
  if (known) return known
  const token = await (await loadAuthService()).currentUser()?.getIdToken()
  const response = await fetch('/api/mood', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(token && { authorization: `Bearer ${token}` }),
    },
    body,
    signal,
  })
  const data = (await response.json().catch(() => null)) as Record<string, unknown> | null
  if (response.status === 429 && typeof data?.resetsAt === 'string') {
    throw new MoodLimitError(data.resetsAt)
  }
  if (!response.ok || !data) throw new Error(`mood-${response.status}`)
  const result = data as unknown as MoodResult
  answers.set(body, result)
  track('mood_search')
  return result
}

/** With fewer left than this after the watched ones, it is worth asking once more. */
const ENOUGH = 5
/** Complete answers of this visit, so a title marked as watched doesn't start a new search. */
const complete = new Map<string, MoodResult>()

/**
 * The first answer to a wish. It is the same for everybody (and so often comes from the cache);
 * someone who has seen most of it gets a second helping with those titles left out.
 */
export async function findUnseen(
  wish: MoodWish,
  entries: LibraryEntry[],
  signal?: AbortSignal,
): Promise<MoodResult> {
  const key = JSON.stringify(wish)
  const known = complete.get(key)
  if (known) return known
  let result = await findByMood(wish, signal)
  const left = withoutWatched(result.items, entries)
  if (left.length < ENOUGH && left.length < result.items.length) {
    try {
      const exclude = titlesToSkip(result.items, entries)
      const more = await findByMood({ ...wish, exclude }, signal)
      const shown = new Set(result.items.map(moodKey))
      const fresh = more.items.filter((item) => !shown.has(moodKey(item)))
      result = { ...result, items: [...result.items, ...fresh] }
    } catch (error) {
      if (signal?.aborted) throw error
      // The limit or a failure: what there is, is still an answer.
    }
  }
  complete.set(key, result)
  return result
}
