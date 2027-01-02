/** The only countries the site is open to: Kazakhstan and Belgium. */
const OPEN_COUNTRIES = ['KZ', 'BE']

export const isOpenCountry = (country: unknown): boolean =>
  typeof country === 'string' && OPEN_COUNTRIES.includes(country)
