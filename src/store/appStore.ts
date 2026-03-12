import { create } from 'zustand'
import type { ActiveTool, AppState, LoadedPdf } from '@/types'

export const useAppStore = create<AppState>((set) => ({
  pdfs: {},
  pageConstraintHeights: {},
  drawPageForPdfPage: {},
  pdfPageForDrawPage: {},
  isLoadingPdf: false,
  activeTool: 'hand',

  setPdf: (tlPageId: string, pdf: LoadedPdf | null) =>
    set((state) => {
      if (pdf === null) {
        const { [tlPageId]: _, ...rest } = state.pdfs
        return { pdfs: rest }
      }
      return { pdfs: { ...state.pdfs, [tlPageId]: pdf } }
    }),

  setPageConstraintHeight: (tlPageId: string, totalH: number) =>
    set((state) => ({
      pageConstraintHeights: { ...state.pageConstraintHeights, [tlPageId]: totalH },
    })),

  setDrawPagePair: (pdfPageId: string, drawPageId: string) =>
    set((state) => ({
      drawPageForPdfPage: { ...state.drawPageForPdfPage, [pdfPageId]: drawPageId },
      pdfPageForDrawPage: { ...state.pdfPageForDrawPage, [drawPageId]: pdfPageId },
    })),

  setLoadingPdf: (isLoadingPdf: boolean) => set({ isLoadingPdf }),
  setActiveTool: (activeTool: ActiveTool) => set({ activeTool }),
}))
