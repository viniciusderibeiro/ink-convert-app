import { expect, it } from 'vitest'
import { pluralIndex } from './plural'

it('chooses the plural form of each language', () => {
  const ru = pluralIndex('ru')
  expect([1, 2, 5, 11, 21, 24].map((n) => ru(n, 3))).toEqual([0, 1, 2, 2, 0, 1])
  const en = pluralIndex('en')
  expect([0, 1, 2].map((n) => en(n, 2))).toEqual([1, 0, 1])
  expect(pluralIndex('ja')(5, 1)).toBe(0)
})
