import styles from './LocalAddress.module.css'

/**
 * Only while developing. Player 3 answers "content not found" to an address without a dot, such
 * as localhost; the same server under movietime.localhost is fine.
 */
export default function LocalAddress() {
  const { protocol, hostname, port, pathname } = window.location
  if (!import.meta.env.DEV || hostname !== 'localhost') return null
  const address = `movietime.localhost:${port}`
  return (
    <p className={styles.local}>
      Player 3 doesn’t work on localhost. Open{' '}
      <a href={`${protocol}//${address}${pathname}`}>{address}</a> instead.
    </p>
  )
}
