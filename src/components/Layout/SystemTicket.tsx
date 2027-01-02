import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import StateTicket from '../../shared/ui/StateTicket/StateTicket'

/** What happened to the ticket in each case. */
const MODE = { notFound: 'torn', offline: 'dim', error: 'jam', update: 'torn' } as const

interface SystemTicketProps {
  kind: keyof typeof MODE
  title: string
  text: ReactNode
  actions: ReactNode
  alert?: boolean
}

/** A page that isn't there, in the new design: a ticket instead of an icon. */
export default function SystemTicket({ kind, ...page }: SystemTicketProps) {
  const { t } = useTranslation()
  return (
    <StateTicket
      mode={MODE[kind]}
      top={t(`stateTicket.${kind}.top`)}
      word={t(`stateTicket.${kind}.word`)}
      bottom={t(`stateTicket.${kind}.bottom`)}
      stub={t(`stateTicket.${kind}.stub`)}
      number={t(`stateTicket.${kind}.number`)}
      {...page}
    />
  )
}
