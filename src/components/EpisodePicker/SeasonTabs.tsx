import { useLayoutEffect, useRef, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { focusItem, nextIndexForKey } from '../../shared/lib/rovingFocus'
import styles from './SeasonTabs.module.css'

interface SeasonTabsProps {
  seasons: number[]
  value: number
  onChange: (season: number) => void
}

/** Seasons as a scrolling row of tabs; series with more than 20 of them exist. */
export default function SeasonTabs({ seasons, value, onChange }: SeasonTabsProps) {
  const { t } = useTranslation('catalog', { keyPrefix: 'pick' })
  const row = useRef<HTMLDivElement>(null)
  const index = seasons.indexOf(value)

  useLayoutEffect(() => {
    const item = row.current?.children[index]
    if (!row.current || !(item instanceof HTMLElement)) return
    row.current.scrollLeft = item.offsetLeft - (row.current.clientWidth - item.clientWidth) / 2
  }, [index])

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const next = nextIndexForKey(event, index, seasons.length)
    const season = next === null ? undefined : seasons[next]
    if (next === null || season === undefined) return
    onChange(season)
    focusItem(event, 'tab', next)
  }

  return (
    <div
      ref={row}
      className={styles.tabs}
      role="tablist"
      aria-label={t('seasons')}
      onKeyDown={handleKeyDown}
    >
      {seasons.map((season) => (
        <button
          key={season}
          type="button"
          role="tab"
          className={styles.tab}
          aria-selected={season === value}
          tabIndex={season === value ? 0 : -1}
          onClick={() => onChange(season)}
        >
          {t('season', { number: season })}
        </button>
      ))}
    </div>
  )
}
