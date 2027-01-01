import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { MoodItem, MoodResult } from '../../../api/_lib/mood'
import { useLibrary } from '../../hooks/useLibrary'
import { findByMood, type MoodWish } from '../../services/moodService'
import { useTimedState } from '../../shared/hooks/useTimedState'
import Button from '../../shared/ui/Button/Button'
import Toast from '../../shared/ui/Toast/Toast'
import { moodKey, moodMedia, titlesToSkip, withoutWatched } from '../../utils/mood'
import MoodCard from './MoodCard'
import MoodNote from './MoodNote'
import styles from './Mood.module.css'

/** The rest of an answer waits to replace what is refused or was seen. */
const SHOWN = 8
const FEW = 3
const UNDO_MS = 6000

interface MoodResultsProps {
  wish: MoodWish
  result: MoodResult
}

/** The list for one wish. Mounted anew for every wish (key), so its state starts over. */
export default function MoodResults({ wish, result }: MoodResultsProps) {
  const { t } = useTranslation(['mood', 'common'])
  const { entries, add, update, remove } = useLibrary()
  const [more, setMore] = useState<MoodItem[]>([])
  const [refused, setRefused] = useState<ReadonlySet<string>>(new Set())
  const [limit, setLimit] = useState(SHOWN)
  const [state, setState] = useState<'idle' | 'loading' | 'failed' | 'end'>('idle')
  const [toast, showToast, hideToast] = useTimedState<{ text: string; undo: () => void }>(UNDO_MS)

  const all = [...result.items, ...more]
  const fitting = withoutWatched(all, entries).filter((item) => !refused.has(moodKey(item)))
  const shown = fitting.slice(0, limit)

  async function showMore() {
    if (fitting.length > limit) return setLimit(limit + SHOWN)
    setState('loading')
    try {
      const next = await findByMood({ ...wish, exclude: titlesToSkip(all, entries) })
      const known = new Set(all.map(moodKey))
      const fresh = next.items.filter((item) => !known.has(moodKey(item)))
      setMore([...more, ...fresh])
      setLimit(limit + SHOWN)
      setState(withoutWatched(fresh, entries).length > 0 ? 'idle' : 'end')
    } catch {
      setState('failed')
    }
  }

  /** Into the library as watched; the card leaves the list because of that. */
  function markSeen(item: MoodItem) {
    const key = moodKey(item)
    const before = entries.find((entry) => entry.key === key)
    if (before) void update(key, { status: 'completed' })
    else void add(moodMedia(item), 'completed')
    showToast({
      text: t('seenDone', { title: item.title }),
      undo: () => void (before ? update(key, { status: before.status }) : remove(key)),
    })
  }

  return (
    <>
      {shown.length > 0 && (
        <h2 className={styles.count} role="status">
          {t('count', { count: shown.length })}
        </h2>
      )}
      {shown.length <= FEW && shown.length > 0 && (
        <MoodNote title={t('fewTitle')} body={t('fewBody')} />
      )}
      <ul className={styles.list}>
        {shown.map((item) => (
          <li key={moodKey(item)}>
            <MoodCard
              item={item}
              onSeen={() => markSeen(item)}
              onRefuse={() => setRefused(new Set([...refused, moodKey(item)]))}
            />
          </li>
        ))}
      </ul>
      {state === 'end' ? (
        <p className={styles.end}>{t('noMore')}</p>
      ) : (
        <Button
          className={styles.more}
          loading={state === 'loading'}
          onClick={() => void showMore()}
        >
          {t('more')}
        </Button>
      )}
      {state === 'failed' && (
        <p className={styles.end} role="alert">
          {t('moreFailed')}
        </p>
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
    </>
  )
}
