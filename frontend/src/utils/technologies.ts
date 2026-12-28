import type { AppInfo } from '../types/api'

/** Programa de terceiros que o InkConvert usa. Licenças e origens completas em docs/licencas.md. */
export interface Technology {
  id: 'pdfium' | 'tesseract' | 'typst' | 'epubcheck'
  name: string
  license: string
  url: string
  /** Presença informada pelo servidor; sem ela, a tecnologia faz parte do programa ou só dos testes. */
  installed?: (info: AppInfo) => boolean
}

export const TECHNOLOGIES: Technology[] = [
  { id: 'pdfium', name: 'PDFium', license: 'BSD-3-Clause, Apache-2.0', url: 'https://github.com/bblanchon/pdfium-binaries/releases', installed: (i) => i.pdfium },
  { id: 'tesseract', name: 'Tesseract', license: 'Apache-2.0', url: 'https://tesseract-ocr.github.io/tessdoc/Installation.html', installed: (i) => i.ocr },
  { id: 'typst', name: 'Typst', license: 'Apache-2.0', url: 'https://typst.app/open-source/' },
  { id: 'epubcheck', name: 'EPUBCheck', license: 'BSD-3-Clause', url: 'https://www.w3.org/publishing/epubcheck/' },
]
