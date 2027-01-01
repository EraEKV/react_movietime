import { useTranslation } from 'react-i18next'
import styles from './Mood.module.css'

const EXAMPLES = ['romance', 'interstellar', 'dinner', 'thriller', 'cozy'] as const

interface MoodExamplesProps {
  /** Only the first few, for the block on Home. */
  count?: number
  onPick: (query: string) => void
}

/** Ready wishes: they show what can be asked better than any explanation. */
export default function MoodExamples({ count, onPick }: MoodExamplesProps) {
  const { t } = useTranslation('mood')
  return (
    <ul className={styles.examples}>
      {EXAMPLES.slice(0, count).map((name) => (
        <li key={name}>
          <button type="button" onClick={() => onPick(t(`example.${name}`))}>
            {t(`example.${name}`)}
          </button>
        </li>
      ))}
    </ul>
  )
}
