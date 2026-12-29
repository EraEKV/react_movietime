import { useEffect, useEffectEvent } from 'react'
import { useLocation } from 'react-router'
import { trackPage } from '../../services/analytics'

/** Counts a page view per route. Filters live in the query, and changing one isn't a new page. */
export default function PageViews() {
  const { pathname, search } = useLocation()
  const report = useEffectEvent((path: string) => trackPage(path, search))
  useEffect(() => report(pathname), [pathname])
  return null
}
