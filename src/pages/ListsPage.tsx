import { Navigate, useLocation } from 'react-router'

/** The lists are shelves of the library. */
export default function ListsPage() {
  const { state } = useLocation()
  return <Navigate to="/library" replace state={state} />
}
