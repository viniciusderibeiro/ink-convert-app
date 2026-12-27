import { describe, expect, it } from 'vitest'
import { formatFromName, naturalCompare } from './fileNames'

describe('fileNames', () => {
  it('detects supported extensions only', () => {
    expect(formatFromName('x.XTCH')).toBe('xtch')
    expect(formatFromName('x.docx')).toBeNull()
    expect(formatFromName('sem-extensao')).toBeNull()
    expect(formatFromName('pdf')).toBeNull()
  })

  it('sorts naturally', () => {
    expect(['p10.bmp', 'p2.bmp', 'P1.bmp'].sort(naturalCompare)).toEqual(['P1.bmp', 'p2.bmp', 'p10.bmp'])
  })
})
