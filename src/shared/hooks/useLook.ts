import { useSyncExternalStore } from 'react'
import { isLookOn, watchLook, type Look } from '../lib/look'

/** Whether this part of the look is on (Settings → Look). */
export const useLook = (look: Look): boolean =>
  useSyncExternalStore(watchLook, () => isLookOn(look))
