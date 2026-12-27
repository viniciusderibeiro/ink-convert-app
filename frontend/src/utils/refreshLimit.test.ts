import { expect, it } from 'vitest'
import { claimRefresh, MIN_INTERVAL_MS } from './refreshLimit'

it('never flashes twice within the minimum interval', () => {
  expect(claimRefresh(1000)).toBe(true)
  expect(claimRefresh(1000 + MIN_INTERVAL_MS - 1)).toBe(false)
  expect(claimRefresh(1000 + MIN_INTERVAL_MS)).toBe(true)
  expect(1000 / MIN_INTERVAL_MS).toBeLessThan(3)
})
