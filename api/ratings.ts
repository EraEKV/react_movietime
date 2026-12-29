import { json } from './_lib/firebase.js'
import { omdbKey, parseOmdb, readImdbId } from './_lib/omdb.js'

// GET /api/ratings?imdb=tt0133093: IMDb, Rotten Tomatoes and Metacritic for one title. The free
// OMDb key allows 1000 requests a day, so answers are kept by the browser for a day and by
// Cloudflare for as long as OMDb allows. Without a key or over the limit the page shows TMDB's.

export async function GET(request: Request): Promise<Response> {
  const key = omdbKey()
  if (!key) return json({ error: 'not-configured' }, 503)
  const imdbId = readImdbId(request.url)
  if (!imdbId) return json({ error: 'bad-request' }, 400)

  try {
    const upstream = await fetch(`https://www.omdbapi.com/?i=${imdbId}&apikey=${key}`, {
      // Read by Cloudflare only; other runtimes ignore it.
      cf: { cacheEverything: true },
    } as RequestInit)
    if (!upstream.ok) return json({ error: 'unavailable' }, 502)
    return Response.json(parseOmdb(await upstream.json()), {
      headers: { 'Cache-Control': 'public, max-age=86400' },
    })
  } catch {
    return json({ error: 'unavailable' }, 502)
  }
}
