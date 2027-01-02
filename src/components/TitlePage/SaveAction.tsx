import { useTranslation } from 'react-i18next'
import { useLibraryMenu } from '../../hooks/useLibraryMenu'
import ActionButton from '../../shared/ui/ActionButton/ActionButton'
import ActionContent from '../../shared/ui/ActionButton/ActionContent'
import { actionClass } from '../../shared/ui/ActionButton/variants'
import Menu from '../../shared/ui/Menu/Menu'
import Toast from '../../shared/ui/Toast/Toast'
import type { LibraryMedia } from '../../types/library'
import { statusLabel } from '../../utils/library'
import { STATUS_ICON } from '../StatusMarker/statusIcons'
import styles from './TitlePage.module.css'

/** "Will watch" for a new title; for a saved one its status, which opens the others. */
export default function SaveAction({ media }: { media: LibraryMedia }) {
  const { t } = useTranslation(['catalog', 'library', 'common'])
  const { status, entry, items, add, toast } = useLibraryMenu(media)
  return (
    <div className={styles.save}>
      {entry ? (
        <Menu
          label={t('library:button.status', { status: statusLabel(entry.status) })}
          triggerClassName={actionClass('save')}
          trigger={
            <ActionContent
              icon={STATUS_ICON[entry.status]}
              title={statusLabel(entry.status)}
              note={t('page.change')}
            />
          }
          items={items}
        />
      ) : (
        <ActionButton
          tone="save"
          icon="bookmark"
          title={t('page.save')}
          note={t('page.saveNote')}
          // Until the library arrives, adding could overwrite an existing entry.
          disabled={status === 'loading'}
          onClick={add}
        />
      )}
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
    </div>
  )
}
