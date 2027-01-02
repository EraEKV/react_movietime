import { expect, it, vi } from 'vitest'
import { emptyIfRefused } from './refused'

it('takes a refusal for "nothing", and passes any other error on', () => {
  const onData = vi.fn()
  const onError = vi.fn()
  const handle = emptyIfRefused(onData, onError)
  handle(Object.assign(new Error('no'), { code: 'permission-denied' }))
  expect(onData).toHaveBeenCalledWith([])
  expect(onError).not.toHaveBeenCalled()
  const offline = Object.assign(new Error('gone'), { code: 'unavailable' })
  handle(offline)
  expect(onError).toHaveBeenCalledWith(offline)
})
