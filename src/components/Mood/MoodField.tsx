import { useId, useState, type FormEvent, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import Button from '../../shared/ui/Button/Button'
import styles from './Mood.module.css'

/** As long as the server accepts (api/_lib/mood.ts). */
const MAX_LENGTH = 300
const MIN_LENGTH = 3

interface MoodFieldProps {
  /** The wish on screen; '' on the start screen. Another one remounts the field (key). */
  query: string
  loading: boolean
  onSearch: (query: string) => void
}

/** The wish in free words. Enter searches, Shift+Enter makes a new line. */
export default function MoodField({ query, loading, onSearch }: MoodFieldProps) {
  const { t } = useTranslation('mood')
  const id = useId()
  const [value, setValue] = useState(query)
  const ready = value.trim().length >= MIN_LENGTH

  function submit(event?: FormEvent) {
    event?.preventDefault()
    if (ready) onSearch(value.trim())
  }

  function handleKeyDown(event: KeyboardEvent) {
    // isComposing: Enter that only confirms a word of an input method.
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
    event.preventDefault()
    submit()
  }

  return (
    <form className={styles.field} onSubmit={submit}>
      <label htmlFor={id} className="sr-only">
        {t('title')}
      </label>
      <textarea
        id={id}
        className={styles.input}
        rows={query ? 2 : 3}
        value={value}
        maxLength={MAX_LENGTH}
        placeholder={t('placeholder')}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={handleKeyDown}
      />
      <div className={styles.fieldFoot}>
        <span className={styles.hint}>{t('hint')}</span>
        <Button type="submit" variant="primary" disabled={!ready} loading={loading}>
          {t(query ? 'again' : 'find')}
        </Button>
      </div>
    </form>
  )
}
