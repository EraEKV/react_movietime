// A small cache in Upstash Redis, shared by everyone and every Cloudflare location. Commands go
// over HTTP (one fetch each), so no client library is needed. It is only ever an extra: without
// the keys, or when Redis is slow or down, reads find nothing and writes do nothing.
// Env: UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN.

/** A cache that is slower than this is worse than none. */
const TIMEOUT_MS = 1000

async function command(parts: (string | number)[], timeout = TIMEOUT_MS): Promise<unknown> {
  const { UPSTASH_REDIS_REST_URL: url, UPSTASH_REDIS_REST_TOKEN: token } = process.env
  if (!url || !token) return null
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify(parts),
      signal: AbortSignal.timeout(timeout),
    })
    const { result, error } = (await response.json()) as { result?: unknown; error?: string }
    if (error) throw new Error(error)
    return result ?? null
  } catch (error) {
    console.error(`Redis ${parts[0]} failed`, error)
    return null
  }
}

/**
 * The stored JSON value, or null when there is none (or no Redis). `timeout` can be longer where
 * the answer takes long to get otherwise.
 */
export async function cacheGet(key: string, timeout?: number): Promise<unknown> {
  const text = await command(['GET', key], timeout)
  if (typeof text !== 'string') return null
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

/** Keeps a JSON value for `seconds`. */
export async function cacheSet(key: string, value: unknown, seconds: number): Promise<void> {
  await command(['SET', key, JSON.stringify(value), 'EX', seconds])
}

/** Adds one to a counter that disappears after `seconds`; null without Redis. */
export async function countUp(key: string, seconds: number): Promise<number | null> {
  const count = await command(['INCR', key])
  if (typeof count !== 'number') return null
  if (count === 1) await command(['EXPIRE', key, seconds])
  return count
}
