import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLibrary, useLibraryEntry } from '../../hooks/useLibrary'
import { useMediaQuery } from '../../shared/hooks/useMediaQuery'
import { useTimedState } from '../../shared/hooks/useTimedState'
import { formatNumber } from '../../shared/lib/format'
import Button from '../../shared/ui/Button/Button'
import BottomSheet from '../../shared/ui/Dialog/BottomSheet'
import Toast from '../../shared/ui/Toast/Toast'
import type { LibraryMedia } from '../../types/library'
import { mediaKey } from '../../utils/media'
import ScorePicker from '../ScorePicker/ScorePicker'
import styles from './RateButton.module.css'

const UNDO_MS = 6000

/**
 * "Rate": the stars open over the page, so nothing on it moves; a sheet on phones. A score means
 * it was watched: a title that isn't in the library is added as completed, and a planned movie
 * becomes completed. Both can be undone.
 */
export default function RateButton({ media }: { media: LibraryMedia }) {
  const { t } = useTranslation(['catalog', 'common'])
  const key = mediaKey(media.mediaType, media.tmdbId)
  const entry = useLibraryEntry(key)
  const { status, add, update, remove } = useLibrary()
  const [toast, showToast, hideToast] = useTimedState<{ text: string; undo: () => void }>(UNDO_MS)
  const [open, setOpen] = useState(false)
  const phone = useMediaQuery('(max-width: 767px)')
  const wrap = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open || phone) return
    wrap.current?.querySelector<HTMLElement>('[role="slider"]')?.focus()
    const handlePointer = (event: PointerEvent) => {
      if (!wrap.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', handlePointer)
    return () => document.removeEventListener('pointerdown', handlePointer)
  }, [open, phone])

  function handleChange(score: number | null) {
    setOpen(false)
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

  const picker = <ScorePicker value={entry?.score ?? null} onChange={handleChange} />
  return (
    <div
      ref={wrap}
      className={styles.rate}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open || phone) return
        event.preventDefault()
        setOpen(false)
        button.current?.querySelector('button')?.focus()
      }}
    >
      <div ref={button} className={styles.button}>
        <Button
          variant="ghost"
          icon="star"
          aria-expanded={open}
          // Until the account library arrives we can't tell an existing entry from a new one.
          disabled={status === 'loading'}
          onClick={() => setOpen(!open)}
        >
          {entry?.score
            ? t('page.yourScore', { score: formatNumber(entry.score) })
            : t('page.rate')}
        </Button>
      </div>
      {phone ? (
        <BottomSheet open={open} onClose={() => setOpen(false)} title={t('page.rate')}>
          {picker}
        </BottomSheet>
      ) : (
        open && (
          <div role="dialog" aria-label={t('page.rate')} className={styles.panel}>
            {picker}
          </div>
        )
      )}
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
