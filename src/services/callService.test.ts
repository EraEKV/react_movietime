import { expect, it } from 'vitest'
import { speechOnly } from './callService'

const sdp = (fmtp: string) =>
  [
    'v=0',
    'm=audio 9 UDP/TLS/RTP/SAVPF 111 0',
    'a=rtpmap:111 opus/48000/2',
    fmtp,
    'a=rtpmap:0 PCMU/8000',
    '',
  ]
    .filter((line, i, all) => line || i === all.length - 1)
    .join('\r\n')
const WISHES = 'stereo=0;useinbandfec=1;usedtx=1;maxaveragebitrate=32000'

it('asks for cheap clear speech and keeps the other settings', () => {
  const before = sdp('a=fmtp:111 minptime=10;useinbandfec=1')
  expect(speechOnly(before)).toBe(sdp(`a=fmtp:111 minptime=10;${WISHES}`))
  // Again: nothing is doubled.
  expect(speechOnly(speechOnly(before))).toBe(speechOnly(before))
})

it('adds the line when the browser has none, and leaves a session without Opus alone', () => {
  expect(speechOnly(sdp(''))).toBe(sdp(`a=fmtp:111 ${WISHES}`))
  expect(speechOnly('v=0\r\na=rtpmap:0 PCMU/8000\r\n')).toBe('v=0\r\na=rtpmap:0 PCMU/8000\r\n')
})
