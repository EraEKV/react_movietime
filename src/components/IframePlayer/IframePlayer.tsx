import styles from './IframePlayer.module.css'

interface IframePlayerProps {
  kpId: number
  title?: string
}

/**
 * What the player page may do. The list leaves out `allow-popups` and
 * `allow-top-navigation*` on purpose: an ad can neither open a tab nor take this page away.
 * The frames inside the player inherit the same limits.
 */
const SANDBOX = [
  'allow-scripts',
  'allow-same-origin',
  'allow-forms',
  'allow-presentation',
  'allow-orientation-lock',
].join(' ')

/**
 * iframe.cloud has two players: /iframe plays the video itself, /see embeds other sites'
 * players with their ads. /iframe is used on every device; it goes to /see on its own when
 * it has no video for the title.
 */
export default function IframePlayer({ kpId, title = 'Player' }: IframePlayerProps) {
  return (
    <div className={styles.wrapper}>
      <iframe
        src={`https://iframe.cloud/iframe/${kpId}`}
        title={title}
        className={styles.iframe}
        sandbox={SANDBOX}
        allowFullScreen
        allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
        referrerPolicy="no-referrer"
        loading="lazy"
      />
    </div>
  )
}
