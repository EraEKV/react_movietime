import { useTranslation } from 'react-i18next'
import SystemTicket from '../components/Layout/SystemTicket'
import ButtonLink from '../shared/ui/ButtonLink/ButtonLink'
import type { IconName } from '../shared/ui/Icon/icons'

interface NotFoundPageProps {
  /** Detail pages reuse it for "this list doesn't exist" with their own words. */
  title?: string
  text?: string
  secondary?: { to: string; label: string; icon: IconName }
}

export default function NotFoundPage({ title: customTitle, text, secondary }: NotFoundPageProps) {
  const { t } = useTranslation()
  const title = customTitle ?? t('notFound.title')
  const link = secondary ?? { to: '/library', label: t('notFound.library'), icon: 'bookmark' }
  const actions = (
    <>
      <ButtonLink to="/" variant="primary" icon="home">
        {t('notFound.home')}
      </ButtonLink>
      <ButtonLink to={link.to} icon={link.icon}>
        {link.label}
      </ButtonLink>
    </>
  )

  return (
    <>
      <title>{t('notFound.pageTitle', { title })}</title>
      <SystemTicket
        kind="notFound"
        title={title}
        text={text ?? t('notFound.text')}
        actions={actions}
      />
    </>
  )
}
