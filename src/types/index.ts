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
  p1: { x: number; y: number }
  p2: { x: number; y: number }
  p3: { x: number; y: number }
  p4: { x: number; y: number }
}

// ─── Bindings ──────────────────────────────────────────────────────────────

export interface PinBindingProps {
  offsetX: number
  offsetY: number
}

// ─── App ───────────────────────────────────────────────────────────────────

export type ActiveTool = 'hand' | 'select' | 'pin' | 'camera' | 'quadrangle'

export interface AppState {
  /** PDF loaded per tldraw page, keyed by tldraw page ID */
  pdfs: Record<string, LoadedPdf>
  /** Total canvas height of all PDF pages per tldraw page, for camera constraints */
  pageConstraintHeights: Record<string, number>
  isLoadingPdf: boolean
  activeTool: ActiveTool
  setPdf: (tlPageId: string, pdf: LoadedPdf | null) => void
  setPageConstraintHeight: (tlPageId: string, totalH: number) => void
  setLoadingPdf: (loading: boolean) => void
  setActiveTool: (tool: ActiveTool) => void
}

export type { TLShapeId }
