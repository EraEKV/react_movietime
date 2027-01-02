import StatsPage from '../components/Stats/StatsPage'

/**
 * Statistics from the user's own data: the library (Redux, guests included) and plans
 * (Firestore, accounts only). The period lives in the URL (?period=30d), so a reload or
 * a shared link keeps it; an unknown value means all time.
 */
export default function DashboardPage() {
  return <StatsPage />
}
