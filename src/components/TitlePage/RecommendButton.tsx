import { useTranslation } from 'react-i18next'
import { useLibrary, useLibraryEntry } from '../../hooks/useLibrary'
import { useTimedState } from '../../shared/hooks/useTimedState'
import Button from '../../shared/ui/Button/Button'
import Toast from '../../shared/ui/Toast/Toast'
import type { LibraryMedia } from '../../types/library'
import { mediaKey } from '../../utils/media'
import styles from './TitlePage.module.css'

const SHOWN_MS = 6000

/**
 * "Recommend": close friends see it on my page and on the title's. A title that isn't in the
 * library yet is added as watched, and taking the advice back removes only the mark.
 */
export default function RecommendButton({ media }: { media: LibraryMedia }) {
  const { t } = useTranslation(['catalog', 'common'])
  const key = mediaKey(media.mediaType, media.tmdbId)
  const entry = useLibraryEntry(key)
  const { status, add, update, remove } = useLibrary()
  const [toast, showToast, hideToast] = useTimedState<{ undo: () => void }>(SHOWN_MS)
  const on = Boolean(entry?.recommendedAt)

  function toggle() {
    if (on) {
      void update(key, { recommendedAt: null })
      return hideToast()
    }
    const recommendedAt = new Date().toISOString()
    if (entry) void update(key, { recommendedAt })
    else void add(media, 'completed', { recommendedAt })
    showToast({
      undo: () => void (entry ? update(key, { recommendedAt: null }) : remove(key)),
    })
  }

  return (
    <>
      <Button
        variant="ghost"
        icon="heart"
        className={on ? styles.recommended : undefined}
        aria-pressed={on}
        disabled={status === 'loading'}
        onClick={toggle}
      >
        {t(on ? 'page.recommended' : 'page.recommend')}
      </Button>
      {toast && (
        <Toast
          icon="heart"
          actionLabel={t('common:actions.undo')}
          actionIcon="undo"
          onAction={() => {
            toast.undo()
            hideToast()
          }}
        >
          {t('page.recommendNote')}
        </Toast>
      )}
    </>
  )
}
