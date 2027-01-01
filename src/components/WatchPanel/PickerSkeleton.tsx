import Skeleton from '../../shared/ui/Skeleton/Skeleton'
import rowStyles from '../EpisodePicker/EpisodeRow.module.css'
import tipStyles from '../EpisodePicker/PlayerTip.module.css'
import styles from './TitlePlayer.module.css'
import own from './PickerSkeleton.module.css'

/** The same boxes as the picker, so nothing moves when it arrives. */
export default function PickerSkeleton({ film }: { film: boolean }) {
  return (
    <div className={styles.picker} aria-busy="true">
      {!film && (
        <div className={styles.episodes}>
          <div className={own.tabs}>
            {[1, 2, 3, 4].map((n) => (
              <Skeleton key={n} width={92} height={44} radius="pill" />
            ))}
          </div>
          <div className={rowStyles.row}>
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className={own.card}>
                <Skeleton ratio="16 / 9" radius="md" />
                <div className={own.text} />
              </div>
            ))}
          </div>
        </div>
      )}
      <ControlsSkeleton />
      <Skeleton width={200} height={52} radius="sm" />
    </div>
  )
}

/** The tip and the choice of a player, whose list takes longer than the episodes. */
export function ControlsSkeleton() {
  return (
    <>
      <div className={tipStyles.place}>
        <Skeleton height="auto" radius="md" />
      </div>
      <div className={own.controls}>
        <Skeleton width={220} height={46} radius="pill" />
        <Skeleton width={260} height={44} radius="sm" />
      </div>
    </>
  )
}
