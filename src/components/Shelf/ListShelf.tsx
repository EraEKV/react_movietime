import { useTranslation } from 'react-i18next'
import Avatar from '../../shared/ui/Avatar/Avatar'
import type { TitleList } from '../../types/list'
import { membersOf } from '../../utils/sharing'
import ShelfCard from './ShelfCard'

/** A list as a shelf. `foreign`: it belongs to somebody else. */
export default function ListShelf({
  list,
  foreign = false,
}: {
  list: TitleList
  foreign?: boolean
}) {
  const { t } = useTranslation('library')
  const mate = membersOf(list)[0]
  let note
  if (foreign) {
    note = (
      <>
        <Avatar name={list.ownerName} size={24} />
        {t('shelf.by', { name: list.ownerName })}
      </>
    )
  } else if (mate) {
    note = (
      <>
        <Avatar name={mate.name} size={24} />
        {t('shelf.shared')}
      </>
    )
  } else if (list.pinned) note = t('shelf.pinnedNote')
  else note = t(list.visibility === 'link' ? 'shelf.byLink' : 'shelf.personal')
  return (
    <ShelfCard
      to={`/lists/${list.id}`}
      title={list.name}
      count={list.itemCount}
      covers={list.covers}
      note={note}
      wide={list.pinned}
      pinned={list.pinned}
    />
  )
}
