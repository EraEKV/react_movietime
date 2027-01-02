import { useTranslation } from 'react-i18next'
import { useLibrary } from '../../hooks/useLibrary'
import { imageUrl } from '../../shared/api/tmdb'
import Icon from '../../shared/ui/Icon/Icon'
import Switch from '../../shared/ui/Switch/Switch'
import type { MediaKey } from '../../types/media'
import styles from './ShelfExtras.module.css'

const OFFERED = 12

export interface ShelfStart {
  /** The first titles, from the library. */
  titles: MediaKey[]
  pinned: boolean
  byLink: boolean
}

/** What a new shelf may start with: a few titles, a place on top, a link. All can wait. */
export default function ShelfExtras({
  value,
  onChange,
}: {
  value: ShelfStart
  onChange: (value: ShelfStart) => void
}) {
  const { t } = useTranslation('library')
  const { entries } = useLibrary()
  const offered = entries
    .filter((entry) => entry.posterPath)
    .toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, OFFERED)
  const toggle = (key: MediaKey) =>
    onChange({
      ...value,
      titles: value.titles.includes(key)
        ? value.titles.filter((one) => one !== key)
        : [...value.titles, key],
    })

  return (
    <>
      {offered.length > 0 && (
        <fieldset className={styles.titles}>
          <legend>
            {t('newShelf.first')} <span>{t('newShelf.later')}</span>
          </legend>
          <div className={styles.row}>
            {offered.map((entry) => (
              <label key={entry.key} className={styles.title} title={entry.title}>
                <input
                  type="checkbox"
                  aria-label={entry.title}
                  checked={value.titles.includes(entry.key)}
                  onChange={() => toggle(entry.key)}
                />
                <img src={imageUrl(entry.posterPath, 'w185') ?? ''} alt="" loading="lazy" />
                <span className={styles.check}>
                  <Icon name="check" size={16} />
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <Switch
        label={t('shelf.pin')}
        description={t('newShelf.pinNote')}
        checked={value.pinned}
        onChange={(pinned) => onChange({ ...value, pinned })}
      />
      <Switch
        label={t('newShelf.link')}
        description={t('newShelf.linkNote')}
        checked={value.byLink}
        onChange={(byLink) => onChange({ ...value, byLink })}
      />
    </>
  )
}
