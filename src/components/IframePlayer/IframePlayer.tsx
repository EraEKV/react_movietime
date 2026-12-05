import { useMemo } from 'react'
import styles from './IframePlayer.module.css'

interface IframePlayerProps {
  kpId: number
  title?: string
}

export default function IframePlayer({ kpId, title = 'Player' }: IframePlayerProps) {
  const src = useMemo(() => {
    const path =
      typeof window !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
        ? 'iframe'
        : 'see'
    return `https://iframe.cloud/${path}/${kpId}`
  }, [kpId])

  return (
    <div className={styles.wrapper}>
      <iframe
        src={src}
        title={title}
        className={styles.iframe}
        allowFullScreen
        allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
        referrerPolicy="no-referrer"
        loading="lazy"
      />
    </div>
  )
}
