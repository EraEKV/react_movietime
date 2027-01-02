/** Episodes of a season as a row to leaf through or as a grid. */
export type EpisodesLayout = 'row' | 'grid'

const KEY = 'movietime.episodesLayout.v1'

export function loadEpisodesLayout(): EpisodesLayout {
  try {
    return localStorage.getItem(KEY) === 'grid' ? 'grid' : 'row'
  } catch {
    return 'row'
  }
}

export function saveEpisodesLayout(layout: EpisodesLayout): void {
  try {
    localStorage.setItem(KEY, layout)
  } catch {
    // Storage disabled: the choice still applies until the page is closed.
  }
}
