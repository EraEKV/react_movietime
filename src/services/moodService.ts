import type { MoodLanguage, MoodResult, Refinement } from '../../api/_lib/mood'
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
  return result
}
