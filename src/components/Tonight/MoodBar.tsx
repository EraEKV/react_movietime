import { useId, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { Refinement } from '../../../api/_lib/mood'
import { cx } from '../../shared/lib/cx'
import Button from '../../shared/ui/Button/Button'
import Chip from '../../shared/ui/Chip/Chip'
import FilterChip from '../../shared/ui/Chip/FilterChip'
import IconButton from '../../shared/ui/IconButton/IconButton'
import { REFINE } from '../../hooks/useMoodSearch'
import styles from './Tonight.module.css'

/** As the server accepts (api/_lib/mood.ts). */
const MAX_LENGTH = 300
const MIN_LENGTH = 3
const EXAMPLES = ['cozy', 'thriller', 'dinner'] as const

interface MoodBarProps {
  /** The wish the deck answers; '' without one. Another one remounts the bar (key). */
  query: string
  loading: boolean
  onSearch: (query: string) => void
  /** How the wish was understood; null while it is not. */
  labels: string[] | null
  onRemoveLabel: (label: string) => void
  chosen: Refinement[]
  onRefine: (name: Refinement) => void
  /** Phones hide the filters behind a button in the field. */
  filtersOpen: boolean
  onToggleFilters: () => void
  filtersId: string
}

/** One line for a wish in free words; under it how it was understood, or a few examples. */
export default function MoodBar(props: MoodBarProps) {
  const { query, loading, onSearch, labels, chosen } = props
  const { t } = useTranslation(['home', 'mood'])
  const id = useId()
  const [value, setValue] = useState(query)
  const text = value.trim()

  function submit(event: FormEvent) {
    event.preventDefault()
    // An empty field takes the wish back.
    if (text.length >= MIN_LENGTH || (text === '' && query)) onSearch(text)
  }

  return (
    <>
      <form role="search" className={styles.search} onSubmit={submit}>
        <label htmlFor={id} className="sr-only">
          {t('tonight.search')}
        </label>
        <input
          id={id}
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          maxLength={MAX_LENGTH}
          value={value}
          placeholder={t('tonight.placeholder')}
          onChange={(event) => setValue(event.target.value)}
        />
        <span className={styles.filterButton}>
          <IconButton
            icon="filter"
            label={t('tonight.filters')}
            aria-expanded={props.filtersOpen}
            aria-controls={props.filtersId}
            onClick={props.onToggleFilters}
          />
        </span>
        <Button type="submit" variant="primary" loading={loading}>
          {t('tonight.find')}
        </Button>
      </form>
      {query ? (
        labels && (
          <ul className={styles.chips} aria-label={t('mood:understood')}>
            {labels.map((label) => (
              <li key={label}>
                <FilterChip label={label} onRemove={() => props.onRemoveLabel(label)} />
              </li>
            ))}
            {REFINE.map((name) => (
              <li key={name}>
                <Chip selected={chosen.includes(name)} onClick={() => props.onRefine(name)}>
                  {t(`mood:${name}`)}
                </Chip>
              </li>
            ))}
          </ul>
        )
      ) : (
        <ul className={cx(styles.chips, styles.examples)} aria-label={t('mood:examples')}>
          {EXAMPLES.map((name) => (
            <li key={name}>
              <Chip onClick={() => onSearch(t(`mood:example.${name}`))}>
                {t(`mood:example.${name}`)}
              </Chip>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
