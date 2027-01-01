import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useWatchSettings } from '../../hooks/useWatchSettings'
import { cx } from '../../shared/lib/cx'
import Button from '../../shared/ui/Button/Button'
import Dialog from '../../shared/ui/Dialog/Dialog'
import Icon from '../../shared/ui/Icon/Icon'
import IconButton from '../../shared/ui/IconButton/IconButton'
import { saveWatchSettings } from '../../storage/watchSettingsStorage'
import type { Player } from '../../types/player'
import { BEST_PLAYER, reportsTime } from '../../utils/players'
import styles from './PlayerTip.module.css'

interface PlayerTipProps {
  players: Player[]
  player: Player
  film: boolean
  onUseBest: () => void
}

/**
 * Why Player 3, in a yellow block; with Player 3 chosen, a quiet line about what it does. The
 * place is always as high, so choosing a player moves nothing below it.
 */
export default function PlayerTip({ players, player, film, onUseBest }: PlayerTipProps) {
  const { t } = useTranslation('catalog', { keyPrefix: 'pick' })
  const { tipClosed } = useWatchSettings()
  const [why, setWhy] = useState(false)
  const hasBest = players.some(({ number }) => number === BEST_PLAYER)
  const best = reportsTime(player.number)

  return (
    <div className={styles.place}>
      {best || tipClosed ? (
        <p className={styles.quiet}>
          <Icon name={best ? 'check' : 'info'} size={18} />
          {t(!best ? 'calmManual' : film ? 'calmFilm' : 'calmEpisode')}
        </p>
      ) : (
        <div className={cx(styles.quiet, styles.tip)} role="note">
          <Icon name="info" size={18} />
          <div className={styles.body}>
            <p>{t(hasBest ? 'hintOther' : 'hintNone')}</p>
            {hasBest && (
              <div className={styles.actions}>
                <Button onClick={onUseBest}>{t('hintSwitch')}</Button>
                <Button variant="ghost" onClick={() => setWhy(true)}>
                  {t('hintWhy')}
                </Button>
              </div>
            )}
          </div>
          <IconButton
            icon="x"
            label={t('hintHide')}
            onClick={() => saveWatchSettings({ tipClosed: true })}
          />
        </div>
      )}

      <Dialog
        open={why}
        onClose={() => setWhy(false)}
        title={t('whyTitle')}
        footer={
          <>
            <Button variant="ghost" onClick={() => setWhy(false)}>
              {t('whyOk')}
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setWhy(false)
                onUseBest()
              }}
            >
              {t('hintSwitch')}
            </Button>
          </>
        }
      >
        <ul className={styles.reasons}>
          {(['whyTime', 'whyMarks', 'whyNext', 'whyVoice'] as const).map((key) => (
            <li key={key}>
              <Icon name="check" size={18} />
              {t(key)}
            </li>
          ))}
        </ul>
        <p className={styles.limits}>{t('whyLimits')}</p>
      </Dialog>
    </div>
  )
}
