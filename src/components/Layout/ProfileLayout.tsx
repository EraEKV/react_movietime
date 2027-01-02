import { Outlet, useLocation } from 'react-router'
import styles from './ProfileLayout.module.css'
import ProfileNav from './ProfileNav'

/** People are one page, and the profile shows the links under its cover. */
const WITHOUT_NAV = ['/friends', '/users', '/profile']

/** Nested layout for /profile/*: a sub-navigation above the child page. */
export default function ProfileLayout() {
  const { pathname } = useLocation()
  return (
    <div className={styles.layout}>
      {!WITHOUT_NAV.includes(pathname.replace(/\/$/, '')) && <ProfileNav />}
      <Outlet />
    </div>
  )
}
