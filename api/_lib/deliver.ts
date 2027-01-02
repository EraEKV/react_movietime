import type { Snapshot } from './admin.js'
import { isLocale, type Locale } from './layout.js'
import { sendNotification, type PushSubscription, type Vapid } from './webPush.js'

/** The keys that sign every push, or null while push is not set up. */
export function readVapid(): Vapid | null {
  const { VAPID_PRIVATE_KEY, VITE_VAPID_PUBLIC_KEY, VAPID_SUBJECT } = process.env
  if (!VAPID_PRIVATE_KEY || !VITE_VAPID_PUBLIC_KEY || !VAPID_SUBJECT) return null
  return {
    subject: VAPID_SUBJECT,
    publicKey: VITE_VAPID_PUBLIC_KEY,
    privateKey: VAPID_PRIVATE_KEY,
  }
}

/**
 * Sends one message per subscribed browser, in the language it subscribed with. Answers how many
 * have got it.
 */
export async function deliver(
  docs: Snapshot[],
  vapid: Vapid,
  build: (locale: Locale) => object,
  /** How long the push service keeps it for a device that is off. */
  ttl = 24 * 60 * 60,
): Promise<number> {
  let sent = 0
  await Promise.all(
    docs.map(async (doc) => {
      const stored = doc.get('subscription') as PushSubscription
      const storedLocale: unknown = doc.get('locale')
      const message = build(isLocale(storedLocale) ? storedLocale : 'en')
      try {
        const status = await sendNotification(stored, JSON.stringify(message), vapid, {
          ttl,
          timeout: 8000,
        })
        if (status >= 200 && status < 300) sent += 1
        // 404 / 410: the browser unsubscribed or the subscription expired. Forget it.
        else if (status === 404 || status === 410) await doc.ref.delete()
      } catch {
        // The push service did not answer in time; the next message tries again.
      }
    }),
  )
  return sent
}
