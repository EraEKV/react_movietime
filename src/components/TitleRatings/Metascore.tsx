import { useTranslation } from 'react-i18next'
import { cx } from '../../shared/lib/cx'
import { metascoreBand, metascoreWord } from './metascoreScale'
import styles from './TitleRatings.module.css'

const COLOR = { 1: styles.bad, 2: styles.bad, 3: styles.mixed, 4: styles.good, 5: styles.good }

/** The Metascore square as on metacritic.com: green from 61, yellow from 40, red below. */
export default function Metascore({ value }: { value: number }) {
  const { t } = useTranslation()
  return (
    <span
      className={cx(styles.metascore, COLOR[metascoreBand(value)])}
      role="img"
      aria-label={t('metascore.label', { value, word: metascoreWord(value) })}
    >
      {value}
    </span>
  )
}
