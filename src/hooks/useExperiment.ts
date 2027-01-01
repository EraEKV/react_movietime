import { useSyncExternalStore } from 'react'
import { isExperimentOn, watchExperiments, type Experiment } from '../storage/experimentsStorage'

/** Whether the person has turned this experimental feature on in Settings. */
export const useExperiment = (name: Experiment): boolean =>
  useSyncExternalStore(watchExperiments, () => isExperimentOn(name))
