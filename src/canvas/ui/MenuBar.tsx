import { useCallback, useRef } from 'react'
import { useEditor, useValue, type TLPageId } from 'tldraw'
import { loadPdf } from '@/pdf/PdfManager'
import { useAppStore } from '@/store/appStore'
import type { ActiveTool, PageMode } from '@/types'
import { PAGE_GAP, PAGE_WIDTH } from '../constants'
import type { PdfPageShape } from '../shapes/PdfPageShapeUtil'

// ── Shared PDF loading hook ───────────────────────────────────────────────────

function usePdfLoader(pdfPageId: string) {
  const editor = useEditor()
  const { setPdf, setPageConstraintHeight, setLoadingPdf } = useAppStore()

  return useCallback(
    async (file: File) => {
      if (!file || file.type !== 'application/pdf') return
      setLoadingPdf(true)
      try {
        const url = URL.createObjectURL(file)
        const loaded = await loadPdf(url, pdfPageId)
        setPdf(pdfPageId, loaded)

        const oldShapeIds = editor
          .getCurrentPageShapes()
          .filter((s) => (s.type as string) === 'pdf-page')
          .map((s) => s.id)
        if (oldShapeIds.length > 0) editor.deleteShapes(oldShapeIds)

        let offsetY = 0
        const shapes: Parameters<typeof editor.createShapes>[0] = []
        for (const page of loaded.pages) {
          const w = PAGE_WIDTH
          const h = Math.round((page.height / page.width) * PAGE_WIDTH)
          shapes.push({
            type: 'pdf-page' as const,
            x: 0,
            y: offsetY,
            isLocked: true,
            props: { pageIndex: page.index, w, h },
          } as Omit<
            PdfPageShape,
            'id' | 'parentId' | 'index' | 'typeName' | 'opacity' | 'meta' | 'rotation'
          >)
          offsetY += h + PAGE_GAP
        }
        editor.createShapes(shapes)

        const pdfIds = editor
          .getCurrentPageShapes()
          .filter((s) => (s.type as string) === 'pdf-page')
          .map((s) => s.id)
        editor.sendToBack(pdfIds)

        const totalH = offsetY - PAGE_GAP
        setPageConstraintHeight(pdfPageId, totalH)

        editor.setCameraOptions({
          wheelBehavior: 'pan',
          constraints: {
            bounds: { x: 0, y: 0, w: PAGE_WIDTH, h: totalH },
            behavior: 'contain',
            padding: { x: 48, y: 48 },
            origin: { x: 0.5, y: 0.5 },
            initialZoom: 'default',
            baseZoom: 'default',
          },
        })
        editor.setCamera({ x: 0, y: 0, z: 1 }, { animation: { duration: 400 } })
      } catch (err) {
        console.error('PDF load error:', err)
      } finally {
        setLoadingPdf(false)
      }
    },
    [editor, pdfPageId, setPdf, setPageConstraintHeight, setLoadingPdf],
  )
}

// ── PDF section (MenuBar — only shown when a PDF is already loaded) ───────────

function PdfSection({ pdfPageId }: { pdfPageId: string }) {
  const { pdfs, isLoadingPdf } = useAppStore()
  const pdf = pdfs[pdfPageId]
  const inputRef = useRef<HTMLInputElement>(null)
  const handleFile = usePdfLoader(pdfPageId)

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) handleFile(file)
    e.target.value = ''
  }

  if (!pdf) return null

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <span style={{ fontSize: 13, color: '#374151' }}>
        {pdf.pageCount} page{pdf.pageCount !== 1 ? 's' : ''}
      </span>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={isLoadingPdf}
        style={secondaryBtn}
      >
        Change
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf"
        onChange={handleChange}
        style={{ display: 'none' }}
      />
    </div>
  )
}

// ── Mode toggle ───────────────────────────────────────────────────────────────

const MODES: { id: PageMode; label: string }[] = [
  { id: 'pdf', label: 'PDF' },
  { id: 'draw', label: 'Draw' },
]

function ModeToggle({ mode, onChange }: { mode: PageMode; onChange: (m: PageMode) => void }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        background: '#f3f4f6',
        borderRadius: 8,
        padding: 2,
        gap: 2,
      }}
    >
      {MODES.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          onClick={() => onChange(id)}
          style={{
            padding: '3px 12px',
            borderRadius: 6,
            border: 'none',
            cursor: 'pointer',
            fontSize: 12,
            fontWeight: 600,
            background: mode === id ? '#fff' : 'transparent',
            color: mode === id ? '#111827' : '#6b7280',
            boxShadow: mode === id ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
            transition: 'background 0.15s, color 0.15s',
          }}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

// ── Drawing section ──────────────────────────────────────────────────────────

const TOOLS: { id: ActiveTool; label: string; icon: React.ReactNode }[] = [
  {
    id: 'hand',
    label: 'Pan',
    icon: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-label="Pan" role="img">
        <path d="M18 11V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v0" />
        <path d="M14 10V4a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v2" />
        <path d="M10 10.5V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v8" />
        <path d="M18 11a2 2 0 1 1 4 0v3a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
      </svg>
    ),
  },
  {
    id: 'select',
    label: 'Select',
    icon: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-label="Select" role="img">
        <path d="m3 3 7.07 16.97 2.51-7.39 7.39-2.51L3 3z" />
      </svg>
    ),
  },
  {
    id: 'pin',
    label: 'Pin',
    icon: (
      <svg width="14" height="14" viewBox="0 0 32 32" fill="none" aria-label="Pin" role="img">
        <circle cx="16" cy="11" r="8" fill="currentColor" />
        <line x1="16" y1="19" x2="16" y2="30" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'camera',
    label: 'Capture',
    icon: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-label="Capture" role="img">
        <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
        <circle cx="12" cy="13" r="4" />
      </svg>
    ),
  },
  {
    id: 'quadrangle',
    label: 'Quad',
    icon: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-label="Quadrangle" role="img">
        <polygon points="3,18 7,4 21,6 17,21" />
      </svg>
    ),
  },
]

function DrawingSection() {
  const editor = useEditor()
  const { activeTool, setActiveTool } = useAppStore()

  function selectTool(tool: ActiveTool) {
    setActiveTool(tool)
    editor.setCurrentTool(tool)
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
      {TOOLS.map(({ id, label, icon }) => {
        const isActive = activeTool === id
        return (
          <button
            key={id}
            type="button"
            onClick={() => selectTool(id)}
            title={label}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 32,
              height: 32,
              borderRadius: 6,
              border: 'none',
              cursor: 'pointer',
              background: isActive ? '#3b82f6' : 'transparent',
              color: isActive ? '#fff' : '#374151',
              transition: 'background 0.15s, color 0.15s',
            }}
          >
            {icon}
          </button>
        )
      })}
    </div>
  )
}

// ── MenuBar ──────────────────────────────────────────────────────────────────

export function MenuBar() {
  const editor = useEditor()
  const currentPageId = useValue('currentPageId', () => editor.getCurrentPageId(), [editor])
  const { drawPageForPdfPage, pdfPageForDrawPage, setDrawPagePair, setActiveTool } = useAppStore()

  const linkedPdfPageId = pdfPageForDrawPage[currentPageId]
  const mode: PageMode = linkedPdfPageId ? 'draw' : 'pdf'
  const pdfPageId = linkedPdfPageId ?? currentPageId

  function handleModeChange(newMode: PageMode) {
    if (newMode === mode) return

    if (newMode === 'draw') {
      let drawPageId = drawPageForPdfPage[currentPageId]
      if (!drawPageId) {
        drawPageId = `page:draw-${currentPageId}` as TLPageId
        editor.createPage({ id: drawPageId as TLPageId, name: 'Draw' })
        setDrawPagePair(currentPageId, drawPageId)
      }
      editor.setCurrentPage(drawPageId as TLPageId)
      editor.setCurrentTool('select')
      setActiveTool('select')
    } else {
      editor.setCurrentPage(pdfPageId as TLPageId)
      editor.setCurrentTool('hand')
      setActiveTool('hand')
    }
  }

  return (
    <div
      style={{
        position: 'absolute',
        top: 16,
        left: '50%',
        transform: 'translateX(-50%)',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '8px 14px',
        background: '#fff',
        borderRadius: 12,
        boxShadow: '0 4px 24px rgba(0,0,0,0.13)',
        zIndex: 300,
        userSelect: 'none',
        whiteSpace: 'nowrap',
      }}
    >
      <ModeToggle mode={mode} onChange={handleModeChange} />
      {mode === 'pdf' && (
        <>
          <div style={{ width: 1, height: 20, background: '#e5e7eb' }} />
          <PdfSection pdfPageId={pdfPageId} />
        </>
      )}
      {mode === 'draw' && (
        <>
          <div style={{ width: 1, height: 20, background: '#e5e7eb' }} />
          <DrawingSection />
        </>
      )}
    </div>
  )
}

// ── Empty state overlay ──────────────────────────────────────────────────────
// Shown centered on the PDF page when no PDF is loaded yet.

export function EmptyState() {
  const editor = useEditor()
  const currentPageId = useValue('currentPageId', () => editor.getCurrentPageId(), [editor])
  const { pdfs, pdfPageForDrawPage, isLoadingPdf } = useAppStore()
  const inputRef = useRef<HTMLInputElement>(null)
  const handleFile = usePdfLoader(currentPageId)

  // Only show on PDF pages with no PDF loaded
  if (pdfPageForDrawPage[currentPageId]) return null
  if (pdfs[currentPageId]) return null

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) handleFile(file)
    e.target.value = ''
  }

  return (
    <div
      style={{
        position: 'absolute',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        zIndex: 200,
        textAlign: 'center',
        color: '#9ca3af',
      }}
    >
      <div style={{ fontSize: 40, marginBottom: 12 }}>📄</div>
      <p style={{ margin: '0 0 16px', fontSize: 15, fontWeight: 500, color: '#6b7280' }}>
        No PDF loaded
      </p>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={isLoadingPdf}
        style={{ ...primaryBtn, opacity: isLoadingPdf ? 0.6 : 1 }}
      >
        {isLoadingPdf ? 'Loading…' : 'Open PDF'}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf"
        onChange={handleChange}
        style={{ display: 'none' }}
      />
    </div>
  )
}

// ── Shared styles ────────────────────────────────────────────────────────────

const primaryBtn: React.CSSProperties = {
  padding: '8px 20px',
  background: '#3b82f6',
  color: '#fff',
  border: 'none',
  borderRadius: 8,
  cursor: 'pointer',
  fontSize: 14,
  fontWeight: 600,
}

const secondaryBtn: React.CSSProperties = {
  padding: '4px 8px',
  background: 'none',
  border: '1px solid #d1d5db',
  borderRadius: 5,
  cursor: 'pointer',
  fontSize: 12,
  color: '#6b7280',
}
