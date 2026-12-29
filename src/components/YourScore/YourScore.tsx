import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useLibrary, useLibraryEntry } from '../../hooks/useLibrary'
import { useTimedState } from '../../shared/hooks/useTimedState'
import type { LibraryMedia } from '../../types/library'
import { mediaKey } from '../../utils/media'
import Icon from '../../shared/ui/Icon/Icon'
import Toast from '../../shared/ui/Toast/Toast'
import ScorePicker from '../ScorePicker/ScorePicker'
import styles from './YourScore.module.css'

const UNDO_MS = 6000

/**
 * The user's own score on the title page, saved on their library entry (Firestore when signed
 * in, this device for guests). A score means it was watched: a title that isn't in the library
 * is added as completed, and a planned movie becomes completed. Both can be undone.
 */
export default function YourScore({ media }: { media: LibraryMedia }) {
  const { t } = useTranslation(['catalog', 'common'])
  const key = mediaKey(media.mediaType, media.tmdbId)
  const entry = useLibraryEntry(key)
  const { status, add, update, remove } = useLibrary()
  const [toast, showToast, hideToast] = useTimedState<{ text: string; undo: () => void }>(UNDO_MS)

  // Until the account library arrives we can't tell an existing entry from a new one.
  if (status === 'loading') return null

  function handleChange(score: number | null) {
    if (!entry) {
      if (score === null) return
      void add(media, 'completed', { score })
      showToast({ text: t('rate.added'), undo: () => void remove(key) })
      return
    }
    const before = { score: entry.score, status: entry.status }
    if (score === null) {
      void update(key, { score })
      showToast({ text: t('rate.cleared'), undo: () => void update(key, { score: before.score }) })
    } else if (entry.status === 'plan' && entry.mediaType === 'movie') {
      void update(key, { score, status: 'completed' })
      showToast({ text: t('rate.moved'), undo: () => void update(key, before) })
    } else {
      void update(key, { score })
    }
  }

  return (
    <div className={styles.score}>
      <ScorePicker value={entry?.score ?? null} onChange={handleChange} />
      {entry?.score ? (
        <Link className={styles.note} to={`/library/${key}/edit`}>
          <Icon name="edit" size={16} />
          {t(entry.notes ? 'rate.editNote' : 'rate.addNote')}
        </Link>
      ) : null}
      {toast && (
        <Toast
          icon="check"
          actionLabel={t('common:actions.undo')}
          actionIcon="undo"
          onAction={() => {
            toast.undo()
            hideToast()
          }}
        >
          {toast.text}
        </Toast>
      )}
    </div>
  )
}
