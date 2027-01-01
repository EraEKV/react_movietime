import { useSyncExternalStore } from 'react'
import { getWatchSettings, watchWatchSettings } from '../storage/watchSettingsStorage'

export const useWatchSettings = () => useSyncExternalStore(watchWatchSettings, getWatchSettings)
