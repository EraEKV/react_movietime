import { useTranslation } from 'react-i18next'
import SegmentedControl from '../../shared/ui/SegmentedControl/SegmentedControl'
import SelectField from '../../shared/ui/SelectField/SelectField'
import type { Player, PlayerChoice } from '../../types/player'
import { BEST_PLAYER, pickTranslation } from '../../utils/players'
import styles from './PlayerPicker.module.css'

interface PlayerPickerProps {
  players: Player[]
  player: Player
  translation: string | null
  onChange: (choice: PlayerChoice) => void
}

/** Which player opens the video and, where it can be told in advance, with which voice-over. */
export default function PlayerPicker({
  players,
  player,
  translation,
  onChange,
}: PlayerPickerProps) {
  const { t } = useTranslation('catalog', { keyPrefix: 'pick' })
  return (
    <div className={styles.picker}>
      <div className={styles.field}>
        <span className={styles.label} aria-hidden="true">
          {t('player')}
        </span>
        <SegmentedControl
          label={t('player')}
          value={String(player.number)}
          // The voice-over stays chosen: it comes back together with its player.
          onChange={(value) => onChange({ number: Number(value), translation })}
          options={players.map(({ number }) => ({
            value: String(number),
            label: String(number),
            name: t('playerNumber', { number }),
            note: number === BEST_PLAYER ? t('recommended') : undefined,
          }))}
        />
      </div>
      <div className={styles.voice}>
        {player.translations.length > 0 ? (
          <SelectField
            label={t('voice')}
            value={pickTranslation(player, translation)?.name ?? ''}
            options={[
              { value: '', label: t('voiceAuto') },
              ...player.translations.map(({ name }) => ({ value: name, label: name })),
            ]}
            onChange={(name) => onChange({ number: player.number, translation: name || null })}
          />
        ) : (
          <>
            <span className={styles.label}>{t('voice')}</span>
            <p className={styles.inside}>{t('voiceInside')}</p>
          </>
        )}
      </div>
    </div>
  )
}
