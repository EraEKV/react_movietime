import { useTranslation } from 'react-i18next'
import type { ClosedReason, RefusedReason } from '../../../api/_lib/room'
import Button from '../../shared/ui/Button/Button'
import { useNewDesign } from '../../shared/hooks/useNewDesign'
import StateTicket from '../../shared/ui/StateTicket/StateTicket'
import ButtonLink from '../../shared/ui/ButtonLink/ButtonLink'
import EmptyState from '../../shared/ui/EmptyState/EmptyState'

const TEXT = {
  gone: 'gone',
  closed: 'gone',
  full: 'full',
  removed: 'removed',
  elsewhere: 'elsewhere',
} as const

/** What the ticket looks like for each. */
const MODE = { gone: 'used', full: 'whole', removed: 'torn', elsewhere: 'dim' } as const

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
  const newDesign = useNewDesign()
  const actions = (
    <>
      {(text === 'elsewhere' || text === 'full') && (
        <Button variant="primary" onClick={onComeBack}>
          {t(text === 'elsewhere' ? 'gate.here' : 'gate.again')}
        </Button>
      )}
      <ButtonLink to={to ?? '/'}>{t(to ? 'gate.toTitle' : 'gate.home')}</ButtonLink>
    </>
  )
  if (newDesign) {
    return (
      <StateTicket
        mode={MODE[text]}
        top={t('closed.top')}
        word={t(`closed.${text}`)}
        bottom={t('closed.bottom')}
        stub={t('closed.stub')}
        number={text === 'full' ? '5/5' : '—'}
        title={t(`gate.${text}Title`)}
        text={t(`gate.${text}Body`)}
        actions={actions}
      />
    )
  }
  return (
    <EmptyState
      icon={text === 'elsewhere' ? 'copy' : 'film'}
      title={t(`gate.${text}Title`)}
      body={t(`gate.${text}Body`)}
      actions={actions}
    />
  )
}
