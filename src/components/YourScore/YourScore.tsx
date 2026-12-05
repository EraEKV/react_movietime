import { useTranslation } from 'react-i18next'
import { useLibrary, useLibraryEntry } from '../../hooks/useLibrary'
import type { LibraryMedia } from '../../types/library'
import { mediaKey } from '../../utils/media'
import Section from '../../shared/ui/Section/Section'
import ScorePicker from '../ScorePicker/ScorePicker'
import styles from './YourScore.module.css'

/**
 * The user's own 1–10 score on the title page, saved on their library entry (Firestore
 * when signed in, this device for guests). Scoring a title that isn't in the library yet
 * adds it as completed: a score means it was watched.
 */
export default function YourScore({ media }: { media: LibraryMedia }) {
  const { t } = useTranslation(['common', 'catalog'])
  const key = mediaKey(media.mediaType, media.tmdbId)
  const entry = useLibraryEntry(key)
  const { status, add, update } = useLibrary()

  // Until the account library arrives we can't tell an existing entry from a new one.
  if (status === 'loading') return null

  function handleChange(score: number | null) {
    if (entry) void update(key, { score })
    else if (score !== null) void add(media, 'completed', { score })
  }

  return (
    <Section title={t('score.legend')}>
      <ScorePicker value={entry?.score ?? null} onChange={handleChange} hideLegend />
      {!entry && <p className={styles.note}>{t('catalog:rate.notInLibrary')}</p>}
    </Section>
  )
}
