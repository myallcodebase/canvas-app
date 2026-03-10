import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist'
import type { LoadedPdf, PdfPage } from '@/types'
import { LruCache } from './lruCache'
import { pdfjsLib } from './worker'

// Cache up to 30 rendered bitmaps (page + scale keyed).
// When evicted, close() frees GPU memory immediately.
const bitmapCache = new LruCache<string, ImageBitmap>(30, (bmp) => bmp.close())

let currentDoc: PDFDocumentProxy | null = null

function cacheKey(pageIndex: number, scale: number): string {
  return `${pageIndex}@${scale.toFixed(3)}`
}

/**
 * Load a PDF from a URL or object URL.
 * Returns metadata needed to create PdfPageShapes.
 */
export async function loadPdf(url: string): Promise<LoadedPdf> {
  // Destroy previous document to free memory
  if (currentDoc) {
    await currentDoc.destroy()
    bitmapCache.clear()
    currentDoc = null
  }

  const doc = await pdfjsLib.getDocument({ url }).promise
  currentDoc = doc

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
 * Render a PDF page at `scale` and return a cached ImageBitmap.
 * Rendering happens on the main thread but is async; PDF.js uses its worker
 * internally so the main thread is not blocked for decoding.
 */
export async function renderPage(pageIndex: number, scale: number): Promise<ImageBitmap> {
  const key = cacheKey(pageIndex, scale)
  const cached = bitmapCache.get(key)
  if (cached) return cached

  if (!currentDoc) throw new Error('No PDF loaded')

  const page: PDFPageProxy = await currentDoc.getPage(pageIndex + 1)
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

export function getPdfDocument(): PDFDocumentProxy | null {
  return currentDoc
}
