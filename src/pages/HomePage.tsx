import { lazy, Suspense, useEffect, useState } from 'react'
import { Navigate } from 'react-router'
import { useAuth } from '../hooks/useAuth'
import { isIntroDue, markIntroSeen } from '../storage/introStorage'
import styles from '../components/Home/Home.module.css'

// Its own chunk: other pages and the introduction don't need it.
const TonightPage = lazy(() => import('./TonightPage'))

export default function HomePage() {
  const { status } = useAuth()
  // Read once: finishing the introduction leads back here.
  const [introDue] = useState(isIntroDue)
  useEffect(() => {
    if (status === 'authenticated') markIntroSeen()
  }, [status])
  if (introDue && status !== 'authenticated') return <Navigate to="/welcome" replace />
  return (
    <Suspense fallback={<div className={styles.tonightRoom} />}>
      <TonightPage />
    </Suspense>
  )
}
