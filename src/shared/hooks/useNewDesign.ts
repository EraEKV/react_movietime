import { useSyncExternalStore } from 'react'
import { isNewDesign, watchDesign } from '../lib/design'

/** For the few places where the new look needs other markup or text; the rest is CSS. */
export const useNewDesign = (): boolean => useSyncExternalStore(watchDesign, isNewDesign)
