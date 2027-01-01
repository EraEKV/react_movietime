import type { CreditsStart } from '../../api/_lib/credits'
import type { EpisodeRef } from '../types/player'

/** Second at which the closing credits start (api/credits.ts); null when nobody knows. */
export async function loadCreditsStart(
  tmdbId: number,
  episode: EpisodeRef | null,
  signal?: AbortSignal,
): Promise<number | null> {
  const part = episode ? `&season=${episode.season}&episode=${episode.episode}` : ''
  try {
    const response = await fetch(`/api/credits?id=${tmdbId}${part}`, { signal })
    return response.ok ? ((await response.json()) as CreditsStart).startsAt : null
  } catch (error) {
    if (signal?.aborted) throw error
    return null
  }
}
