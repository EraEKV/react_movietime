import { useState } from 'react'
import type * as DirectoryService from '../services/directoryService'
import type { DirectoryPage } from '../services/directoryService'
import { useSubscription } from '../shared/hooks/useSubscription'
import type { DirectoryPerson } from '../types/friends'
import { offlineMessage } from '../utils/listErrors'

const loadDirectoryService = (): Promise<typeof DirectoryService> =>
  import('../services/directoryService')

/** People on the Users page by name, page after page. `null` search = don't load. */
export function useDirectory(search: string | null) {
  const first = useSubscription<DirectoryPage>(
    search === null ? null : `directory-search:${search}`,
    async (onData) => {
      onData(await (await loadDirectoryService()).loadDirectory(search ?? '', null))
      return () => {}
    },
  )
  // Everything loaded after `first`; a new search brings a new first page and drops it.
  const [rest, setRest] = useState<(DirectoryPage & { first: DirectoryPage }) | null>(null)
  const [busy, setBusy] = useState(false)
  const more = rest && rest.first === first.data ? rest : null
  const next = (more ?? first.data)?.next ?? null

  /** Rejects when the next page can't be loaded; what is on screen stays. */
  async function loadMore() {
    if (!first.data || !next) return
    setBusy(true)
    try {
      const page = await (await loadDirectoryService()).loadDirectory(search ?? '', next)
      setRest({
        first: first.data,
        people: [...(more?.people ?? []), ...page.people],
        next: page.next,
      })
    } finally {
      setBusy(false)
    }
  }

  return {
    status: first.status,
    people: [...(first.data?.people ?? []), ...(more?.people ?? [])],
    hasMore: next !== null,
    busy,
    loadMore,
    retry: first.retry,
  }
}

/** One person's entry on the Users page, live; `data: null` with "success" = not on it. */
export function useDirectoryEntry(uid: string | null) {
  return useSubscription<DirectoryPerson | null>(
    uid && `directory:${uid}`,
    async (onData, onError) =>
      (await loadDirectoryService()).watchEntry(uid ?? '', onData, onError),
  )
}

/** Puts me on the Users page or takes me off it. */
export async function setListed(uid: string, listed: boolean): Promise<void> {
  if (!navigator.onLine) throw new Error(offlineMessage())
  const service = await loadDirectoryService()
  await (listed ? service.showMe(uid) : service.hideMe(uid))
}
