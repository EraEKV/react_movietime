import { useSyncExternalStore } from 'react'
import { live, type LivePeople } from '../services/liveService'

/** Friends' online status from the live connection; null while there is none. */
export const useLivePeople = (): LivePeople => useSyncExternalStore(live.subscribe, live.getPeople)
