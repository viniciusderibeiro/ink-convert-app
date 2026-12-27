import { describe, expect, it } from 'vitest'
import { uid, uuid } from './ids'

describe('ids', () => {
  it('creates unique ids', () => {
    expect(uid()).not.toBe(uid())
    expect(uuid()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(uuid()).not.toBe(uuid())
  })
})
