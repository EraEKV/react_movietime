/** The colour a poster gives the page: a hue (0–360) and how strong it is (0–1). */
export interface Tint {
  hue: number
  saturation: number
}

const BIN = 30
/** Fewer coloured points than this, and the poster counts as black and white. */
const MIN_COLOURED = 0.06

function toHsl(red: number, green: number, blue: number): [number, number, number] {
  const r = red / 255
  const g = green / 255
  const b = blue / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const lightness = (max + min) / 2
  const range = max - min
  if (range === 0) return [0, 0, lightness]
  const saturation = range / (1 - Math.abs(2 * lightness - 1))
  const sector =
    max === r ? ((g - b) / range + 6) % 6 : max === g ? (b - r) / range + 2 : (r - g) / range + 4
  return [sector * 60, saturation, lightness]
}

/**
 * The most noticeable hue of a picture (RGBA points): nearly black, white and grey points are
 * left out, the rest is grouped by hue and the heaviest group wins. Null for a grey picture.
 */
export function pickTint(pixels: ArrayLike<number>): Tint | null {
  const bins = Array.from({ length: 360 / BIN }, () => ({ weight: 0, hue: 0, saturation: 0 }))
  let coloured = 0
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    const [hue, saturation, lightness] = toHsl(
      pixels[i] ?? 0,
      pixels[i + 1] ?? 0,
      pixels[i + 2] ?? 0,
    )
    if (lightness < 0.1 || lightness > 0.92 || saturation < 0.18) continue
    coloured++
    const bin = bins[Math.floor(hue / BIN) % bins.length]
    if (!bin) continue
    const weight = saturation * (1 - Math.abs(2 * lightness - 1))
    bin.weight += weight
    bin.hue += hue * weight
    bin.saturation += saturation * weight
  }
  if (coloured < (pixels.length / 4) * MIN_COLOURED) return null
  const best = bins.reduce((a, b) => (b.weight > a.weight ? b : a))
  if (best.weight === 0) return null
  return {
    hue: Math.round(best.hue / best.weight) % 360,
    saturation: Math.round((best.saturation / best.weight) * 100) / 100,
  }
}

const WARM = { from: 16, to: 70 }

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/** The page background for a tint: nearly black in the dark theme, nearly white in the light. */
export function tintColor({ hue, saturation }: Tint, theme: 'light' | 'dark'): string {
  const strength = Math.round(clamp(saturation * 100, 30, 65))
  // Dark orange and yellow are brown and khaki. Redder and deeper they look like embers.
  if (theme === 'dark' && hue >= WARM.from && hue <= WARM.to) {
    const ember = Math.round(WARM.from + (hue - WARM.from) * 0.2)
    return `hsl(${ember} ${Math.min(strength, 50)}% 8%)`
  }
  return theme === 'dark' ? `hsl(${hue} ${strength}% 11%)` : `hsl(${hue} ${strength}% 94%)`
}
