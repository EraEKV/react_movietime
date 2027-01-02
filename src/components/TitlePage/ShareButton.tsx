import { useTranslation } from 'react-i18next'
import { useTimedState } from '../../shared/hooks/useTimedState'
import Button from '../../shared/ui/Button/Button'
import Toast from '../../shared/ui/Toast/Toast'

/** The address of this page: through the system's own sheet on a phone, else copied. */
export default function ShareButton({ title }: { title: string }) {
  const { t } = useTranslation('catalog')
  const [result, showResult] = useTimedState<'copied' | 'copyFailed'>(4000)

  async function share() {
    const url = `${location.origin}${location.pathname}`
    if (typeof navigator.share === 'function') {
      // Closing the sheet rejects as well: there is nothing to tell then.
      return navigator.share({ title, url }).catch(() => {})
    }
    try {
      await navigator.clipboard.writeText(url)
      showResult('copied')
    } catch {
      showResult('copyFailed')
    }
  }

  return (
    <>
      <Button variant="ghost" icon="share" onClick={() => void share()}>
        {t('page.share')}
      </Button>
      {result && (
        <Toast icon={result === 'copied' ? 'check' : 'alert'}>{t(`page.${result}`)}</Toast>
      )}
    </>
  )
}
