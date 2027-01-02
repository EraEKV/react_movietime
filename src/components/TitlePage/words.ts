import { currentLocale } from '../../shared/i18n'
import { regionNameWith } from '../../shared/i18n/intl'

/** The facts in one sentence, then who made it in another. Empty ones are left out. */
export const factLine = (
  facts: (string | null | false | undefined)[],
  by: string | null | false | undefined,
): string => [facts.filter(Boolean).join(', '), by].filter(Boolean).join('. ')

/** In the language of the interface: TMDB has them only in English. */
export const countryNames = (countries: { iso_3166_1: string }[] = []): string =>
  countries.map((country) => regionNameWith(country.iso_3166_1, currentLocale())).join(', ')
