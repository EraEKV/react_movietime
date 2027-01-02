import { Navigate, useLocation } from 'react-router'

/** Everyone is on the People page. */
export default function UsersPage() {
  const { search } = useLocation()
  return <Navigate to={`/friends${search}`} replace />
}
