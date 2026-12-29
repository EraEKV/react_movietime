import i18n from '../../shared/i18n'

/** Metacritic's own bands: 81+ acclaim, 61+ favorable, 40+ mixed, 20+ unfavorable. */
export function metascoreBand(value: number): 1 | 2 | 3 | 4 | 5 {
  if (value < 20) return 1
  if (value < 40) return 2
  if (value < 61) return 3
  if (value < 81) return 4
  return 5
}

export const metascoreWord = (value: number): string => i18n.t(`metascore.${metascoreBand(value)}`)
