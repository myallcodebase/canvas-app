import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist'
import type { LoadedPdf, PdfPage } from '@/types'
import { LruCache } from './lruCache'
import { pdfjsLib } from './worker'

// Per tldraw-page document map
const docMap = new Map<string, PDFDocumentProxy>()

// Single bitmap cache keyed by `tlPageId@pageIndex@scale`
const bitmapCache = new LruCache<string, ImageBitmap>(60, (bmp) => bmp.close())

function cacheKey(tlPageId: string, pageIndex: number, scale: number): string {
  return `${tlPageId}@${pageIndex}@${scale.toFixed(3)}`
}

/**
 * Load a PDF for a specific tldraw page.
 * Destroys any previous PDF document that was loaded on that page.
 */
export async function loadPdf(url: string, tlPageId: string): Promise<LoadedPdf> {
  const existing = docMap.get(tlPageId)
  if (existing) {
    await existing.destroy()
    // Evict cached bitmaps for this tldraw page
    for (const key of [...bitmapCache.keys()]) {
      if (key.startsWith(`${tlPageId}@`)) bitmapCache.delete(key)
    }
    docMap.delete(tlPageId)
  }

  const doc = await pdfjsLib.getDocument({ url }).promise
  docMap.set(tlPageId, doc)

  const pages: PdfPage[] = []
  for (let i = 0; i < doc.numPages; i++) {
    const page = await doc.getPage(i + 1) // PDF.js is 1-indexed
    const viewport = page.getViewport({ scale: 1 })
    pages.push({ index: i, width: viewport.width, height: viewport.height })
    page.cleanup()
  }

  return { url, pageCount: doc.numPages, pages }
}

/**
 * Render a PDF page for a specific tldraw page at `scale`.
 * Results are cached; cache is keyed by tlPageId + pageIndex + scale.
 */
export async function renderPage(
  pageIndex: number,
  scale: number,
  tlPageId: string,
): Promise<ImageBitmap> {
  const key = cacheKey(tlPageId, pageIndex, scale)
  const cached = bitmapCache.get(key)
  if (cached) return cached

  const doc = docMap.get(tlPageId)
  if (!doc) throw new Error(`No PDF loaded for page ${tlPageId}`)

  const page: PDFPageProxy = await doc.getPage(pageIndex + 1)
  const viewport = page.getViewport({ scale })

  const canvas = document.createElement('canvas')
  canvas.width = Math.floor(viewport.width)
  canvas.height = Math.floor(viewport.height)

  // biome-ignore lint/style/noNonNullAssertion: 2d context always available on a new canvas element
  const ctx = canvas.getContext('2d')!
  await page.render({ canvasContext: ctx, viewport }).promise
  page.cleanup()

  const bitmap = await createImageBitmap(canvas)
  bitmapCache.set(key, bitmap)
  return bitmap
}

export function getPdfDocument(tlPageId: string): PDFDocumentProxy | null {
  return docMap.get(tlPageId) ?? null
}
