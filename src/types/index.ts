import type { TLShapeId } from 'tldraw'

// ─── PDF ───────────────────────────────────────────────────────────────────

export interface PdfPage {
  index: number // 0-based
  width: number // in PDF units (pt)
  height: number // in PDF units (pt)
}

export interface LoadedPdf {
  url: string
  pageCount: number
  pages: PdfPage[]
}

// ─── Shapes ────────────────────────────────────────────────────────────────

export interface PdfPageShapeProps {
  pageIndex: number
  w: number
  h: number
}

export interface PinShapeProps {
  w: number
  h: number
}

export interface CameraShapeProps {
  w: number
  h: number
}

export interface QuadrangleShapeProps {
  w: number
  h: number
}

// ─── Bindings ──────────────────────────────────────────────────────────────

export interface PinBindingProps {
  offsetX: number
  offsetY: number
}

// ─── App ───────────────────────────────────────────────────────────────────

export type ActiveTool = 'hand' | 'select' | 'pin' | 'camera' | 'quadrangle'

export type PageMode = 'pdf' | 'draw'

export interface AppState {
  /** PDF loaded per tldraw page, keyed by tldraw page ID */
  pdfs: Record<string, LoadedPdf>
  /** Total canvas height of all PDF pages per tldraw page, for camera constraints */
  pageConstraintHeights: Record<string, number>
  /**
   * Maps a PDF tldraw-page ID → its paired Draw tldraw-page ID.
   * The Draw page is created lazily on the first switch to draw mode.
   */
  drawPageForPdfPage: Record<string, string>
  /**
   * Reverse map: Draw tldraw-page ID → PDF tldraw-page ID.
   * Used to know which PDF page to return to when leaving draw mode.
   */
  pdfPageForDrawPage: Record<string, string>
  isLoadingPdf: boolean
  activeTool: ActiveTool
  setPdf: (tlPageId: string, pdf: LoadedPdf | null) => void
  setPageConstraintHeight: (tlPageId: string, totalH: number) => void
  setDrawPagePair: (pdfPageId: string, drawPageId: string) => void
  setLoadingPdf: (loading: boolean) => void
  setActiveTool: (tool: ActiveTool) => void
}

export type { TLShapeId }
