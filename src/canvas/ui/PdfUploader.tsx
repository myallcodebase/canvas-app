import { useCallback, useRef } from 'react'
import { useEditor } from 'tldraw'
import { loadPdf } from '@/pdf/PdfManager'
import { useAppStore } from '@/store/appStore'
import type { PdfPageShape } from '../shapes/PdfPageShapeUtil'

const PAGE_GAP = 24 // px gap between pages

export function PdfUploader() {
  const editor = useEditor()
  const { pdf, isLoadingPdf, setPdf, setLoadingPdf } = useAppStore()
  const inputRef = useRef<HTMLInputElement>(null)

  const handleFile = useCallback(
    async (file: File) => {
      if (!file || file.type !== 'application/pdf') return

      setLoadingPdf(true)

      try {
        const url = URL.createObjectURL(file)
        const loaded = await loadPdf(url)
        setPdf(loaded)

        // Create one PdfPageShape per page, stacked vertically
        let offsetY = 0
        const shapes: Parameters<typeof editor.createShapes>[0] = []

        for (const page of loaded.pages) {
          shapes.push({
            type: 'pdf-page' as const,
            x: 0,
            y: offsetY,
            props: {
              pageIndex: page.index,
              w: page.width,
              h: page.height,
            },
          } as Omit<
            PdfPageShape,
            'id' | 'parentId' | 'index' | 'typeName' | 'isLocked' | 'opacity' | 'meta' | 'rotation'
          >)

          offsetY += page.height + PAGE_GAP
        }

        editor.createShapes(shapes)

        // Fit all PDF pages into view
        editor.zoomToFit({ animation: { duration: 400 } })
      } catch (err) {
        console.error('PDF load error:', err)
      } finally {
        setLoadingPdf(false)
      }
    },
    [editor, setPdf, setLoadingPdf],
  )

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) handleFile(file)
    // Reset so same file can be re-selected
    e.target.value = ''
  }

  if (pdf) {
    return (
      <div
        style={{
          position: 'absolute',
          top: 16,
          left: 16,
          zIndex: 300,
          background: '#fff',
          borderRadius: 8,
          padding: '6px 10px',
          boxShadow: '0 2px 8px rgba(0,0,0,0.12)',
          fontSize: 12,
          color: '#374151',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
        }}
      >
        <span>
          📄 {pdf.pageCount} page{pdf.pageCount !== 1 ? 's' : ''}
        </span>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          style={{
            background: 'none',
            border: '1px solid #d1d5db',
            borderRadius: 4,
            cursor: 'pointer',
            padding: '2px 6px',
            fontSize: 11,
            color: '#6b7280',
          }}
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

  return (
    <div
      style={{
        position: 'absolute',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        zIndex: 300,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 16,
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          background: '#fff',
          borderRadius: 16,
          padding: 40,
          boxShadow: '0 8px 40px rgba(0,0,0,0.12)',
          textAlign: 'center',
          pointerEvents: 'all',
        }}
      >
        <div style={{ fontSize: 48, marginBottom: 12 }}>📄</div>
        <p style={{ margin: '0 0 8px', fontSize: 18, fontWeight: 600, color: '#111827' }}>
          Open a PDF
        </p>
        <p style={{ margin: '0 0 20px', fontSize: 14, color: '#6b7280' }}>
          Drop a file or click to browse
        </p>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={isLoadingPdf}
          style={{
            padding: '10px 24px',
            background: '#3b82f6',
            color: '#fff',
            border: 'none',
            borderRadius: 8,
            cursor: isLoadingPdf ? 'wait' : 'pointer',
            fontSize: 14,
            fontWeight: 600,
          }}
        >
          {isLoadingPdf ? 'Loading…' : 'Choose PDF'}
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf"
          onChange={handleChange}
          style={{ display: 'none' }}
        />
      </div>
    </div>
  )
}
