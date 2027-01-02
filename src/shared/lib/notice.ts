/**
 * A one-line notice passed to the next page through history state:
 * `navigate('/lists', { state: { notice: 'List deleted' } })`. The state is untyped
 * (anything can be in history), so it is checked before use.
 */
export const noticeFromState = (state: unknown): string | null => textFromState(state, 'notice')

export function textFromState(state: unknown, name: string): string | null {
  if (typeof state !== 'object' || state === null) return null
  const value = (state as Record<string, unknown>)[name]
  return typeof value === 'string' ? value : null
}
