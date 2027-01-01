import { useTranslation } from 'react-i18next'
import { createSearchParams, useNavigate } from 'react-router'
import Section from '../../shared/ui/Section/Section'
import SectionLink from '../../shared/ui/SectionHeader/SectionLink'
import MoodExamples from '../Mood/MoodExamples'
import MoodField from '../Mood/MoodField'
import styles from './Home.module.css'

/** Search by mood on Home, for those who turned the experiment on. The answer opens on /mood. */
export default function MoodBlock() {
  const { t } = useTranslation('mood')
  const navigate = useNavigate()
  const search = (q: string) =>
    void navigate({ pathname: '/mood', search: `?${createSearchParams({ q })}` })
  return (
    <Section title={t('title')} aside={<SectionLink to="/mood">{t('open')}</SectionLink>}>
      <div className={styles.mood}>
        <MoodField query="" loading={false} onSearch={search} />
        <MoodExamples count={3} onPick={search} />
      </div>
    </Section>
  )
}
