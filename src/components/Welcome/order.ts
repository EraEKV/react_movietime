import { Invitation, Mood, Together, Tv, Week } from './Scenes'

/** In the order of the texts. `tint` is the colour of the page while the scene is on. */
export const SCENES = [
  { id: 'together', tint: '#2b1708', Scene: Together },
  { id: 'ticket', tint: '#0e1c31', Scene: Invitation },
  { id: 'mood', tint: '#07262c', Scene: Mood },
  { id: 'plans', tint: '#201240', Scene: Week },
  { id: 'tv', tint: '#1a1030', Scene: Tv },
] as const
