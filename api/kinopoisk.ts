import { json } from './_lib/firebase.js'
import { kpApiKey, kpToken, resolveKpId, validateImdbId } from './_lib/kinopoisk.js'

export async function GET(request: Request): Promise<Response> {
  if (!kpToken() && !kpApiKey()) {
    return json({ error: 'No Kinopoisk API key configured.' }, 503)
  }

  const url = new URL(request.url)
  const imdbId = validateImdbId(url.pathname, url.search)
  if (!imdbId) return json({ error: 'Bad request.' }, 400)

  let kpId: number | null
  try {
    kpId = await resolveKpId(imdbId)
  } catch {
    return json({ error: 'Kinopoisk API is not reachable.' }, 502)
  }

  return new Response(JSON.stringify({ kpId }), {
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=86400, stale-while-revalidate=86400',
    },
  })
}
