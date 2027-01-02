import { Outlet, useLocation } from 'react-router'
import { useNewDesign } from '../../shared/hooks/useNewDesign'
import styles from './ProfileLayout.module.css'
import ProfileNav from './ProfileNav'

/** In the new design people are one page, and the profile shows the links under its cover. */
const WITHOUT_NAV = ['/friends', '/users', '/profile']

/** Nested layout for /profile/*: a sub-navigation above the child page. */
export default function ProfileLayout() {
  const newDesign = useNewDesign()
  const { pathname } = useLocation()
  return (
    <div className={styles.layout}>
      {!(newDesign && WITHOUT_NAV.includes(pathname.replace(/\/$/, ''))) && <ProfileNav />}
      <Outlet />
    </div>
  )
}
