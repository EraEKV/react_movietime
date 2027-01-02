import { useState, type ReactNode } from 'react'
import type { PlanSession } from '../../types/plan'
import { parseMediaKey } from '../../utils/media'
import WatchDisclosure from '../WhereToWatch/WatchDisclosure'
import SessionCardRow from './SessionCardRow'

interface SessionRowProps {
  session: PlanSession
  today: string
  /** Owner or editor: the actions are shown. */
  editable: boolean
  /** A skip can't be undone once its copy at the end was watched. */
  canUndo: boolean
  ownUid: string | null
  onComplete: () => Promise<void>
  onSkip: () => Promise<void>
  onUndo: () => Promise<void>
  onReschedule: () => void
  /** Under the film: the marathon's 👍 and suggestions. */
  extra?: ReactNode
  /** Films have a "Where to watch" button; a series shows it once, at the top of the plan. */
  watchHere?: boolean
  /** The nearest evening that isn't watched yet. */
  isNext?: boolean
}

/** One session on the plan page: when, what, status, and what you can do with it. */
export default function SessionRow({
  session,
  today,
  editable,
  canUndo,
  onComplete,
  onSkip,
  onUndo,
  onReschedule,
  extra,
  watchHere = false,
  isNext = false,
}: SessionRowProps) {
  const [busy, setBusy] = useState<'complete' | 'skip' | 'undo' | null>(null)
  const single = session.units.length === 1 ? session.units[0] : undefined
  const film =
    watchHere && single && session.status === 'pending' ? parseMediaKey(single.mediaKey) : null

  // The row stays mounted while the batch runs; the snapshot then changes its status.
  const run = (kind: 'complete' | 'skip' | 'undo', action: () => Promise<void>) => {
    setBusy(kind)
    void action().finally(() => setBusy(null))
  }

  return (
    <SessionCardRow
      session={session}
      today={today}
      isNext={isNext}
      editable={editable}
      canUndo={canUndo}
      busy={busy}
      onComplete={() => run('complete', onComplete)}
      onSkip={() => run('skip', onSkip)}
      onUndo={() => run('undo', onUndo)}
      onReschedule={onReschedule}
    >
      {extra}
      {film && isNext && <WatchDisclosure mediaType={film.mediaType} tmdbId={film.id} />}
    </SessionCardRow>
  )
}
