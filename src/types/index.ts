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

// ─── Bindings ──────────────────────────────────────────────────────────────

export interface PinBindingProps {
  // Offset from pin origin to the bound shape's origin at time of binding.
  // Used to maintain relative position on co-movement.
  offsetX: number
  offsetY: number
}

// ─── App ───────────────────────────────────────────────────────────────────

export type ActiveTool = 'hand' | 'select' | 'pin' | 'camera'

export interface AppState {
  pdf: LoadedPdf | null
  isLoadingPdf: boolean
  activeTool: ActiveTool
  setPdf: (pdf: LoadedPdf | null) => void
  setLoadingPdf: (loading: boolean) => void
  setActiveTool: (tool: ActiveTool) => void
}

export type { TLShapeId }
