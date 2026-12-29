// The code a TV shows and a phone enters (or scans). It is the id of the TV's document, so it
// has to be hard to guess: 8 of 32 characters, about 10^12 codes. No 0/O or 1/I to mix up.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const LENGTH = 8
const CODE = new RegExp(`^[${ALPHABET}]{${LENGTH}}$`)

export function newTvCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(LENGTH))
  return Array.from(bytes, (byte) => ALPHABET[byte % ALPHABET.length]).join('')
}

/** "abcd-2345" as typed → "ABCD2345", or null when it can't be a code. */
export function parseTvCode(input: string): string | null {
  const code = input.toUpperCase().replace(/[\s-]/g, '')
  return CODE.test(code) ? code : null
}

export const formatTvCode = (code: string) => `${code.slice(0, 4)}-${code.slice(4)}`

/** What the QR code opens on the phone. */
export const tvLinkUrl = (origin: string, code: string) => `${origin}/tv/link?code=${code}`

/** A title sent earlier than this is last night's: the TV waits for a new one instead. */
const FRESH_MS = 6 * 60 * 60 * 1000
export const isFresh = (sentAt: number, now: number) => now - sentAt < FRESH_MS
