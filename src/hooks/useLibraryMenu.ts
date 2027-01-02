import { useTranslation } from 'react-i18next'
import { STATUS_ICON } from '../components/StatusMarker/statusIcons'
import { useTimedState } from '../shared/hooks/useTimedState'
import type { MenuItem } from '../shared/ui/Menu/Menu'
import type { LibraryMedia } from '../types/library'
import { LIBRARY_STATUSES } from '../utils/library'
import { mediaKey } from '../utils/media'
import { useLibrary, useLibraryEntry } from './useLibrary'

const UNDO_MS = 6000

interface UndoToast {
  text: string
  undo: () => void
}

/**
 * What can be done with a title in the library: add it, or the statuses, Edit and Remove as menu
 * items. Every change leaves a message with Undo for a few seconds.
 */
export function useLibraryMenu(media: LibraryMedia) {
  const { t } = useTranslation('library')
  const key = mediaKey(media.mediaType, media.tmdbId)
  const entry = useLibraryEntry(key)
  const { status, add, update, remove, restore } = useLibrary()
  const [toast, showToast, hideToast] = useTimedState<UndoToast>(UNDO_MS)

  const previous = entry?.status
  const items: MenuItem[] = [
    ...LIBRARY_STATUSES.map((option) => ({
      label: option.label,
      icon: STATUS_ICON[option.value],
      checked: option.value === previous,
      onSelect: () => {
        if (option.value === previous) return
        void update(key, { status: option.value })
        showToast({
          text: t('button.movedTo', { status: option.label }),
          undo: () => void update(key, { status: previous }),
        })
      },
    })),
    { kind: 'divider' },
    { label: t('button.edit'), icon: 'edit', to: `/library/${key}/edit` },
    {
      label: t('button.remove'),
      icon: 'trash',
      danger: true,
      onSelect: () => {
        void remove(key).then((removed) => {
          if (removed) {
            showToast({ text: t('button.removed'), undo: () => void restore(removed) })
          }
        })
      },
    },
  ]

  return {
    status,
    entry,
    items,
    add: () => {
      void add(media, 'plan')
      showToast({ text: t('button.added'), undo: () => void remove(key) })
    },
    toast: toast && {
      text: toast.text,
      undo: () => {
        toast.undo()
        hideToast()
      },
    },
  }
}
