import styles from './TitleRatings.module.css'

/** Our own drawing, not the site's logo: a red tomato when fresh, a green splat when rotten. */
export default function TomatoIcon({ fresh }: { fresh: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={styles.tomato} aria-hidden="true">
      {fresh ? (
        <>
          <path
            className={styles.red}
            d="M12 6.5c5.6-1.8 10 1.6 10 7 0 5-4.3 8.5-10 8.5S2 18.5 2 13.5c0-5.4 4.4-8.8 10-7z"
          />
          <path
            className={styles.green}
            d="M12.7 5.4 14 1.5l-2-.5-1.1 4.2C8.7 3.9 6.7 4.2 5 5.7c1.7.1 2.9.6 3.8 1.5-.7.9-1 2-.8 3.3 1.3-1.3 2.6-2 4-2.2 1.4.2 2.7.9 4 2.2.2-1.3-.1-2.4-.8-3.3.9-.9 2.1-1.4 3.8-1.5-1.7-1.5-4-1.8-6.3-.3z"
          />
        </>
      ) : (
        <path
          className={styles.green}
          d="M12 1.5l2.2 5 4.6-2.9-1.3 5.2 5.3.9-4.4 3.1 3.2 4.4-5.3-.5-.5 5.4-3.8-3.8-3.9 3.8-.4-5.4-5.3.5 3.2-4.4-4.4-3.1 5.3-.9-1.3-5.2 4.6 2.9z"
        />
      )}
    </svg>
  )
}
