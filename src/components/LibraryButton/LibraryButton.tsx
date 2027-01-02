import { useTranslation } from 'react-i18next'
import { useLibraryMenu } from '../../hooks/useLibraryMenu'
import type { LibraryMedia } from '../../types/library'
import { statusLabel } from '../../utils/library'
import Button from '../../shared/ui/Button/Button'
import { buttonClass } from '../../shared/ui/Button/variants'
import Icon from '../../shared/ui/Icon/Icon'
import Menu from '../../shared/ui/Menu/Menu'
import { STATUS_ICON } from '../StatusMarker/statusIcons'
import Toast from '../../shared/ui/Toast/Toast'

/**
 * Title page action: "Add to library" for a new title, otherwise a status menu
 * with Edit and Remove. Every change offers Undo in a toast.
 */
export default function LibraryButton({ media }: { media: LibraryMedia }) {
  const { t } = useTranslation(['library', 'common'])
  const { status, entry, items, add, toast } = useLibraryMenu(media)

  let control
  if (status === 'loading') {
    // Until the account library arrives we can't know if the title is in it,
    // and "Add" would overwrite an existing entry's score and notes.
    control = (
      <Button icon="bookmark" loading disabled>
        {t('button.loading')}
      </Button>
    )
  } else if (!entry) {
    control = (
      <Button variant="primary" icon="plus" onClick={add}>
        {t('button.add')}
      </Button>
    )
  } else {
    control = (
      <Menu
        label={t('button.status', { status: statusLabel(entry.status) })}
        triggerClassName={buttonClass('secondary', 'md')}
        trigger={
          <>
            <Icon name={STATUS_ICON[entry.status]} size={18} />
            {statusLabel(entry.status)}
            <Icon name="chevron-down" size={16} />
          </>
        }
        items={items}
      />
    )
  }

  return (
    <>
      {control}
      {toast && (
        <Toast
          icon="check"
          actionLabel={t('common:actions.undo')}
          actionIcon="undo"
          onAction={toast.undo}
        >
          {toast.text}
        </Toast>
      )}
    </>
  )
}
