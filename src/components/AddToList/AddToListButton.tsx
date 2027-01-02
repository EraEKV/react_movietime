import { useTranslation } from 'react-i18next'
import { useState } from 'react'
import { useLocation } from 'react-router'
import { useAuth } from '../../hooks/useAuth'
import type { ListMedia } from '../../types/list'
import { loginPath } from '../../shared/lib/redirect'
import Button from '../../shared/ui/Button/Button'
import type { ButtonVariant } from '../../shared/ui/Button/variants'
import ButtonLink from '../../shared/ui/ButtonLink/ButtonLink'
import type { IconName } from '../../shared/ui/Icon/icons'
import AddToListDialog from './AddToListDialog'

/** Title page action. Lists need an account, so guests are sent to sign in and back. */
export default function AddToListButton({
  media,
  label,
  icon = 'list',
  variant,
}: {
  media: ListMedia
  label?: string
  icon?: IconName
  variant?: ButtonVariant
}) {
  const { t } = useTranslation('sharing')
  const { isAuthenticated } = useAuth()
  const location = useLocation()
  const [open, setOpen] = useState(false)

  if (!isAuthenticated) {
    return (
      <ButtonLink to={loginPath(location.pathname + location.search)} icon={icon} variant={variant}>
        {label ?? t('addTo.button')}
      </ButtonLink>
    )
  }

  return (
    <>
      <Button icon={icon} variant={variant} onClick={() => setOpen(true)}>
        {label ?? t('addTo.button')}
      </Button>
      {open && <AddToListDialog media={media} onClose={() => setOpen(false)} />}
    </>
  )
}
