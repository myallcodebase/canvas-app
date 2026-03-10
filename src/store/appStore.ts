import { create } from 'zustand'
import type { ActiveTool, AppState, LoadedPdf } from '@/types'

export const useAppStore = create<AppState>((set) => ({
  pdf: null,
  isLoadingPdf: false,
  activeTool: 'select',

  setPdf: (pdf: LoadedPdf | null) => set({ pdf }),
  setLoadingPdf: (isLoadingPdf: boolean) => set({ isLoadingPdf }),
  setActiveTool: (activeTool: ActiveTool) => set({ activeTool }),
}))
