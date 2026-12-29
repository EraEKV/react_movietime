/** Seasons as columns (long shows with short seasons) or as rows (long seasons). */
export type HeatmapLayout = 'columns' | 'rows'

const KEY = 'movietime.heatmapLayout.v1'
/** The oldest choices are dropped, so the record can't grow forever. */
const MAX_SERIES = 100

function read(): [string, HeatmapLayout][] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    if (!Array.isArray(saved)) return []
    return saved.filter(
      (item): item is [string, HeatmapLayout] =>
        Array.isArray(item) &&
        typeof item[0] === 'string' &&
        (item[1] === 'columns' || item[1] === 'rows'),
    )
  } catch {
    return []
  }
}

/** What the user chose for this series; null when they never switched it. */
export function loadHeatmapLayout(seriesId: string): HeatmapLayout | null {
  return read().find(([id]) => id === seriesId)?.[1] ?? null
}

export function saveHeatmapLayout(seriesId: string, layout: HeatmapLayout): void {
  const others = read().filter(([id]) => id !== seriesId)
  try {
    localStorage.setItem(KEY, JSON.stringify([...others, [seriesId, layout]].slice(-MAX_SERIES)))
  } catch {
    // Storage disabled: the choice still applies until the page is closed.
  }
}
