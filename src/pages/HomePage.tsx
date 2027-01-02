import { useTranslation } from 'react-i18next'
import { lazy, Suspense, useEffect, useState } from 'react'
import { Navigate } from 'react-router'
import { endpoints } from '../shared/api/tmdb'
import ContinueWatching from '../components/Home/ContinueWatching'
import HeatmapTeaser from '../components/Home/HeatmapTeaser'
import HomeHero from '../components/Home/HomeHero'
import TrendingSection from '../components/Home/TrendingSection'
import UpNextSection from '../components/Home/UpNextSection'
import { useAuth } from '../hooks/useAuth'
import { useExperiment } from '../hooks/useExperiment'
import { isIntroDue, markIntroSeen } from '../storage/introStorage'
import { loadHomeShape } from '../storage/homeShapeStorage'
import { useFetch } from '../shared/hooks/useFetch'
import { useNewDesign } from '../shared/hooks/useNewDesign'
import type { Paginated, SeriesListItem } from '../types/tmdb'
import styles from '../components/Home/Home.module.css'

// Lazy: list cards aren't needed for the first paint, and most visitors have no shared
// lists. Its own Suspense with no fallback, so loading it never blanks the page.
const SharedWithYou = lazy(() => import('../components/Home/SharedWithYou'))
// Only for those who turned the experiment on.
const MoodBlock = lazy(() => import('../components/Home/MoodBlock'))
// The new design's Home is another page; its code is loaded only with the new design.
const TonightPage = lazy(() => import('./TonightPage'))

/**
 * Landing page. Guests get the pitch; signed-in users get their evening first.
 * Each section handles its own loading and error state, so one failed request
 * never blanks the whole page.
 */
function ClassicHome() {
  const { t } = useTranslation('home')
  const { user, status } = useAuth()
  // Fetched here, not in TrendingSection: the guest hero needs the same posters,
  // and lifting the request up means one network call for both.
  const trendingSeries = useFetch<Paginated<SeriesListItem>>(endpoints.trending('tv'))

  // While the session is being restored, show the variant this browser had last time, with
  // placeholders in place of the data: the page is laid out once and nothing is pushed down.
  // On the very first visit that is unknown, so the hero's room is kept empty for a moment.
  const [last] = useState(loadHomeShape)
  const mood = useExperiment('mood')
  const signedIn = status === 'loading' ? last.signedIn : Boolean(user)

  return (
    <div className={styles.page}>
      <title>{t('pageTitle')}</title>
      {!signedIn ? (
        <HomeHero series={trendingSeries.data?.results ?? null} hidden={signedIn === null} />
      ) : (
        <>
          {/* The page needs an h1; for users it is visually replaced by the section titles. */}
          <h1 className="sr-only">{t('heading')}</h1>
          <UpNextSection />
          <ContinueWatching />
          {mood && (
            <Suspense fallback={<div className={styles.moodRoom} />}>
              <MoodBlock />
            </Suspense>
          )}
        </>
      )}
      <TrendingSection series={trendingSeries} />
      <HeatmapTeaser />
      {user && (
        <Suspense fallback={null}>
          <SharedWithYou />
        </Suspense>
      )}
    </div>
  )
}

export default function HomePage() {
  const newDesign = useNewDesign()
  const { status } = useAuth()
  // Read once: finishing the introduction leads back here.
  const [introDue] = useState(isIntroDue)
  useEffect(() => {
    if (status === 'authenticated') markIntroSeen()
  }, [status])
  if (!newDesign) return <ClassicHome />
  if (introDue && status !== 'authenticated') return <Navigate to="/welcome" replace />
  return (
    <Suspense fallback={<div className={styles.tonightRoom} />}>
      <TonightPage />
    </Suspense>
  )
}
