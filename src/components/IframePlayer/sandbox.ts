/**
 * What the player page may do. The list leaves out `allow-popups` and
 * `allow-top-navigation*` on purpose: an ad can neither open a tab nor take this page away.
 * The frames inside the player inherit the same limits.
 */
export const PLAYER_SANDBOX = [
  'allow-scripts',
  'allow-same-origin',
  'allow-forms',
  'allow-presentation',
  'allow-orientation-lock',
].join(' ')

export const PLAYER_ALLOW = 'autoplay; fullscreen; encrypted-media; picture-in-picture'
