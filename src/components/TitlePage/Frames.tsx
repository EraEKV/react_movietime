import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { imageUrl } from '../../shared/api/tmdb'
import IconButton from '../../shared/ui/IconButton/IconButton'
import type { TitleImage } from '../../types/tmdb'
import styles from './Frames.module.css'

const SHOWN = 12

/** Frames of the film in a row; a press opens one over the whole window, arrows go on. */
export default function Frames({ images, title }: { images: TitleImage[]; title: string }) {
  const { t } = useTranslation(['catalog', 'common'])
  const [at, setAt] = useState<number | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const frames = images.slice(0, SHOWN)
  const open = at === null ? undefined : frames[at]
  const go = (by: number) =>
    setAt((now) => (now === null ? null : (now + by + frames.length) % frames.length))

  useEffect(() => {
    const element = dialog.current
    if (open && !element?.open) element?.showModal()
    if (!open && element?.open) element.close()
  }, [open])

  return (
    <>
      <ul className={styles.row}>
        {frames.map((image, i) => (
          <li key={image.file_path}>
            <button
              type="button"
              aria-label={t('page.frame', { number: i + 1, title })}
              onClick={() => setAt(i)}
            >
              <img src={imageUrl(image.file_path, 'w500') ?? ''} alt="" loading="lazy" />
            </button>
          </li>
        ))}
      </ul>
      <dialog
        ref={dialog}
        className={styles.viewer}
        aria-label={t('page.frames')}
        onCancel={(event) => {
          event.preventDefault()
          setAt(null)
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowRight') go(1)
          if (event.key === 'ArrowLeft') go(-1)
        }}
        onClick={(event) => event.target === event.currentTarget && setAt(null)}
      >
        {open && (
          <>
            <img src={imageUrl(open.file_path, 'w1280') ?? ''} alt="" />
            <span className={styles.close}>
              <IconButton icon="x" label={t('common:actions.close')} onClick={() => setAt(null)} />
            </span>
            {frames.length > 1 && (
              <>
                <span className={styles.previous}>
                  <IconButton
                    icon="chevron-left"
                    label={t('page.previous')}
                    onClick={() => go(-1)}
                  />
                </span>
                <span className={styles.next}>
                  <IconButton
                    icon="chevron-right"
                    label={t('page.nextOne')}
                    onClick={() => go(1)}
                  />
                </span>
              </>
            )}
          </>
        )}
      </dialog>
    </>
  )
}
