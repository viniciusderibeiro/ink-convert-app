import { describe, expect, it } from 'vitest'
import { defaultOptions } from '../stores/settings'
import { profile } from '../test/helpers'
import type { DeviceProfile } from '../types/api'
import { optionsForDevice, recommendedOptions } from './deviceOptions'

const kindle: DeviceProfile = { ...profile, id: 'kindle', options: { depth: 'gray8', text: { fontSize: 11 } } }
const kobo: DeviceProfile = { ...profile, id: 'kobo', options: { text: { marginMm: 5 } } }

describe('recommended options per device', () => {
  it('starts from the defaults and never changes the device', () => {
    const o = recommendedOptions(defaultOptions(), kindle)
    expect([o.depth, o.text.fontSize, o.text.marginMm]).toEqual(['gray8', 11, 3])
    o.text.fontSize = 20
    expect(kindle.options?.text?.fontSize).toBe(11)
    expect(recommendedOptions(defaultOptions(), profile)).toEqual(defaultOptions())
  })

  it('switching replaces only what either device recommends', () => {
    const mine = recommendedOptions(defaultOptions(), kindle)
    mine.text.hyphenate = false
    mine.image.contrast = 10
    const o = optionsForDevice(mine, defaultOptions(), kindle, kobo)
    expect(o.depth).toBe('gray4')
    expect(o.text).toMatchObject({ fontSize: 9, marginMm: 5, hyphenate: false })
    expect(o.image.contrast).toBe(10)
  })

  it('changes nothing between devices without recommendations', () => {
    const mine = { ...defaultOptions(), depth: 'mono' as const }
    expect(optionsForDevice(mine, defaultOptions(), profile, profile)).toEqual(mine)
  })
})
