import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useFriendActions, useMe } from '../../hooks/useFriends'
import { useTimedState } from '../../shared/hooks/useTimedState'
import Button from '../../shared/ui/Button/Button'
import TextField from '../../shared/ui/TextField/TextField'
import { friendInviteUrl } from '../../utils/friends'
import styles from './Friends.module.css'

/** My invite link: copy it, or hand it to the phone's share sheet. */
export default function InviteByLink() {
  const { t } = useTranslation('friends')
  const me = useMe()
  const { inviteCode } = useFriendActions()
  const [url, setUrl] = useState('')
  const [failed, setFailed] = useState(false)
  const [copied, showCopied] = useTimedState<'copied' | 'manual'>(2500)
  const fieldRef = useRef<HTMLInputElement>(null)
  const load = useEffectEvent(() => inviteCode())

  useEffect(() => {
    let cancelled = false
    load().then(
      (code) => !cancelled && setUrl(friendInviteUrl(window.location.origin, code)),
      () => !cancelled && setFailed(true),
    )
    return () => {
      cancelled = true
    }
  }, [])

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(url)
      showCopied('copied')
    } catch {
      fieldRef.current?.select()
      showCopied('manual')
    }
  }

  async function handleShare() {
    try {
      await navigator.share({ text: t('link.shareText', { name: me?.name ?? '' }), url })
    } catch {
      // Closing the share sheet rejects with AbortError: nothing to report.
    }
  }

  return (
    <section className={styles.block} aria-labelledby="invite-link-title">
      <h3 id="invite-link-title" className={styles.blockTitle}>
        {t('link.title')}
      </h3>
      <p className={styles.note}>{t('link.hint')}</p>
      <div className={styles.inline}>
        <TextField
          ref={fieldRef}
          label={t('link.title')}
          hideLabel
          icon="link"
          value={url}
          onChange={() => {}}
          readOnly
          placeholder={failed ? '' : t('link.making')}
          error={failed ? t('failed') : null}
          onFocus={(e) => e.currentTarget.select()}
          hint={copied === 'manual' ? t('link.manual') : undefined}
        />
        <Button
          icon={copied === 'copied' ? 'check' : 'copy'}
          disabled={!url}
          onClick={() => void handleCopy()}
        >
          {copied === 'copied' ? t('link.copied') : t('link.copy')}
        </Button>
        {typeof navigator.share === 'function' && (
          <Button icon="share" disabled={!url} onClick={() => void handleShare()}>
            {t('link.share')}
          </Button>
        )}
      </div>
      <span className="sr-only" aria-live="polite">
        {copied === 'copied' ? t('link.copied') : ''}
      </span>
    </section>
  )
}
