import { describe, expect, it } from 'vitest'
import { pickTint, tintColor } from './posterTint'

const picture = (...points: [number, number, number][]) =>
  points.flatMap(([r, g, b]) => [r, g, b, 255])

describe('the colour of a poster', () => {
  it('is the most noticeable hue, not the most common dark one', () => {
    const tint = pickTint(
      picture([5, 5, 8], [3, 3, 3], [250, 250, 250], [230, 120, 30], [220, 110, 20], [40, 60, 200]),
    )
    expect(tint?.hue).toBeGreaterThan(20)
    expect(tint?.hue).toBeLessThan(35)
  })

  it('is missing for a black and white poster', () => {
    expect(pickTint(picture([0, 0, 0], [128, 128, 128], [200, 201, 200]))).toBeNull()
    expect(pickTint([])).toBeNull()
  })

  it('is a very dark or a very light background', () => {
    expect(tintColor({ hue: 200, saturation: 0.9 }, 'dark')).toBe('hsl(200 65% 11%)')
    expect(tintColor({ hue: 190, saturation: 0.1 }, 'light')).toBe('hsl(190 30% 94%)')
  })

  it('is deeper and redder in place of brown, but only in the dark theme', () => {
    expect(tintColor({ hue: 41, saturation: 0.9 }, 'dark')).toBe('hsl(21 50% 8%)')
    expect(tintColor({ hue: 41, saturation: 0.9 }, 'light')).toBe('hsl(41 65% 94%)')
  })
})
