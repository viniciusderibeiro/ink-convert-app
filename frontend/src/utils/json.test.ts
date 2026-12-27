import { describe, expect, it } from 'vitest'
import { plain, sameJson } from './json'

describe('json', () => {
  it('makes plain copies', () => {
    const source = { a: [1] }
    const copy = plain(source)
    copy.a.push(2)
    expect(source.a).toEqual([1])
  })

  it('compares ignoring key order', () => {
    expect(sameJson({ a: 1, b: [2] }, { b: [2], a: 1 })).toBe(true)
    expect(sameJson({ a: [1, 2] }, { a: [2, 1] })).toBe(false)
  })
})
