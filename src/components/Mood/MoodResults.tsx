import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { MoodItem, MoodResult } from '../../../api/_lib/mood'
import { useLibrary } from '../../hooks/useLibrary'
import { findByMood, type MoodWish } from '../../services/moodService'
import Button from '../../shared/ui/Button/Button'
import { mediaKey } from '../../utils/media'
import MoodCard from './MoodCard'
import MoodNote from './MoodNote'
import styles from './Mood.module.css'

/** The rest of an answer waits to replace what is refused. */
const SHOWN = 8
const FEW = 3
/** As many as the server accepts. */
const MAX_EXCLUDED = 40

const keyOf = (item: MoodItem) => mediaKey(item.mediaType, item.id)

interface MoodResultsProps {
  wish: MoodWish
  result: MoodResult
  /** "Haven't seen": leaves out what the library says was watched. */
  unseen: boolean
}

/** The list for one wish. Mounted anew for every wish (key), so its state starts over. */
export default function MoodResults({ wish, result, unseen }: MoodResultsProps) {
  const { t } = useTranslation('mood')
  const { entries } = useLibrary()
  const [more, setMore] = useState<MoodItem[]>([])
  const [refused, setRefused] = useState<ReadonlySet<string>>(new Set())
  const [limit, setLimit] = useState(SHOWN)
  const [state, setState] = useState<'idle' | 'loading' | 'failed' | 'end'>('idle')

  const watched = new Set(entries.filter((e) => e.status === 'completed').map((e) => e.key))
  const all = [...result.items, ...more]
  const fitting = all.filter(
    (item) => !refused.has(keyOf(item)) && !(unseen && watched.has(keyOf(item))),
  )
  const shown = fitting.slice(0, limit)

  async function showMore() {
    if (fitting.length > limit) return setLimit(limit + SHOWN)
    setState('loading')
    try {
      const exclude = all.map((item) => item.title).slice(-MAX_EXCLUDED)
      const next = await findByMood({ ...wish, exclude })
      const known = new Set(all.map(keyOf))
      const fresh = next.items.filter((item) => !known.has(keyOf(item)))
      setMore([...more, ...fresh])
      setLimit(limit + SHOWN)
      setState(fresh.length > 0 ? 'idle' : 'end')
    } catch {
      setState('failed')
    }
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
          <li key={keyOf(item)}>
            <MoodCard item={item} onRefuse={() => setRefused(new Set([...refused, keyOf(item)]))} />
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
    </>
  )
}
