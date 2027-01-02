import { useEffect } from 'react'
import { imageUrl } from '../shared/api/tmdb'
import { useLook } from '../shared/hooks/useLook'
import { pickTint, tintColor, type Tint } from '../shared/lib/posterTint'
import { savedTint, saveTint } from '../storage/tintStorage'

const WIDTH = 24
const HEIGHT = 36
const loading = new Map<string, Promise<Tint | null>>()

async function readPoster(path: string): Promise<Tint | null> {
  // `reload`: the browser may hold the same file from an <img>, without the permission to read it.
  const response = await fetch(imageUrl(path, 'w92') ?? '', { mode: 'cors', cache: 'reload' })
  if (!response.ok) throw new Error(`Poster ${response.status}`)
  const bitmap = await createImageBitmap(await response.blob())
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) return null
  context.drawImage(bitmap, 0, 0, WIDTH, HEIGHT)
  bitmap.close()
  return pickTint(context.getImageData(0, 0, WIDTH, HEIGHT).data)
}

/** The tint of a poster: remembered, or read from it. A failure is not remembered. */
function tintOf(path: string): Promise<Tint | null> {
  const known = savedTint(path)
  if (known !== undefined) return Promise.resolve(known)
  const running = loading.get(path)
  if (running) return running
  const work = readPoster(path)
    .then((tint) => {
      saveTint(path, tint)
      return tint
    })
    .catch(() => null)
    .finally(() => loading.delete(path))
  loading.set(path, work)
  return work
}

/** Colours the whole page, header included: every neutral is mixed from --bg (tokens.css). */
function paint(color: string | null) {
  const root = document.documentElement
  if (color) {
    root.style.setProperty('--tint', color)
    root.dataset.tint = ''
  } else {
    root.style.removeProperty('--tint')
    delete root.dataset.tint
  }
  // The browser's own bar follows. Read from the property: --bg is still on its way there.
  const bar = color ?? getComputedStyle(root).getPropertyValue('--bg').trim()
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bar)
}

/**
 * The background of the page follows a poster (undefined: there is none on screen yet). Until
 * the colour of the next one is known the previous stays, and leaving the page brings the usual
 * background back. `next` are the posters that may come after it: theirs are worked out ahead.
 */
export function usePosterTint(
  path: string | null | undefined,
  next: (string | null | undefined)[],
  theme: 'light' | 'dark',
) {
  const on = useLook('tint')
  useEffect(() => {
    if (path === undefined) return
    let ignore = false
    void (path && on ? tintOf(path) : Promise.resolve(null)).then((tint) => {
      if (!ignore) paint(tint && tintColor(tint, theme))
    })
    return () => {
      ignore = true
    }
  }, [path, theme, on])

  const ahead = next.filter(Boolean).join(' ')
  useEffect(() => {
    for (const one of ahead.split(' ')) if (one) void tintOf(one)
  }, [ahead])

  useEffect(() => () => paint(null), [])
}
