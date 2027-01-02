import { useTranslation } from 'react-i18next'
import type { ClosedReason, RefusedReason } from '../../../api/_lib/room'
import Button from '../../shared/ui/Button/Button'
import ButtonLink from '../../shared/ui/ButtonLink/ButtonLink'
import EmptyState from '../../shared/ui/EmptyState/EmptyState'

const TEXT = {
  gone: 'gone',
  closed: 'gone',
  full: 'full',
  removed: 'removed',
  elsewhere: 'elsewhere',
} as const

/** Instead of the room: why it can't be entered, or that it is over. */
export default function RoomClosed({
  reason,
  to,
  onComeBack,
}: {
  reason: RefusedReason | ClosedReason
  /** The page of the title, when it is known. */
  to?: string
  onComeBack: () => void
}) {
  const { t } = useTranslation('room')
  const text = TEXT[reason]
  return (
    <EmptyState
      icon={text === 'elsewhere' ? 'copy' : 'film'}
      title={t(`gate.${text}Title`)}
      body={t(`gate.${text}Body`)}
      actions={
        <>
          {(text === 'elsewhere' || text === 'full') && (
            <Button variant="primary" onClick={onComeBack}>
              {t(text === 'elsewhere' ? 'gate.here' : 'gate.again')}
            </Button>
          )}
          <ButtonLink to={to ?? '/'}>{t(to ? 'gate.toTitle' : 'gate.home')}</ButtonLink>
        </>
      }
    />
  )
}
