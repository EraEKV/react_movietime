import { json } from './_lib/firebase.js'
import { kpToken, parseKpRequest } from './_lib/kinopoisk.js'

export async function GET(request: Request): Promise<Response> {
  const token = kpToken()
  if (!token) return json({ error: 'KP_TOKEN is not configured.' }, 503)

  const url = new URL(request.url)
  const target = parseKpRequest(url.pathname, url.search)
  if (!target) return json({ error: 'Bad request.' }, 400)

  let upstream: Response
  try {
    upstream = await fetch(target.upstream, {
      headers: { 'X-API-KEY': token, 'Content-Type': 'application/json' },
    })
  } catch {
    return json({ error: 'Kinopoisk API is not reachable.' }, 502)
  }

  if (!upstream.ok) {
    return json({ error: `Kinopoisk API returned ${upstream.status}.` }, upstream.status)
  }

  const data = await upstream.json()
  const kpId: number | null = data?.items?.[0]?.kinopoiskId ?? null

  return new Response(JSON.stringify({ kpId }), {
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=86400, stale-while-revalidate=86400',
    },
  })
}
