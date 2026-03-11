import { useEffect, useRef, useState } from 'react'
import {
  BaseBoxShapeUtil,
  HTMLContainer,
  type TLBaseShape,
} from 'tldraw'
import { renderPage } from '@/pdf/PdfManager'
import type { PdfPageShapeProps } from '@/types'

export type PdfPageShape = TLBaseShape<'pdf-page', PdfPageShapeProps>

// Fixed high-res render scale for crisp text at all zoom levels.
// PDF pages render once at 2× the base resolution and are scaled via CSS.
const RENDER_SCALE = 2

function PdfPageComponent({ shape }: { shape: PdfPageShape }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [bitmap, setBitmap] = useState<ImageBitmap | null>(null)

  // shape.parentId is the tldraw page ID for top-level shapes
  const tlPageId = shape.parentId as string

  useEffect(() => {
    let cancelled = false

    renderPage(shape.props.pageIndex, RENDER_SCALE, tlPageId).then((bmp) => {
      if (!cancelled) setBitmap(bmp)
    })

    return () => {
      cancelled = true
    }
  }, [shape.props.pageIndex, tlPageId])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !bitmap) return

    canvas.width = bitmap.width
    canvas.height = bitmap.height

    // biome-ignore lint/style/noNonNullAssertion: 2d context always available on a new canvas element
    const ctx = canvas.getContext('2d')!
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(bitmap, 0, 0)
  }, [bitmap])

  return (
    <HTMLContainer
      style={{
        width: shape.props.w,
        height: shape.props.h,
        overflow: 'hidden',
        pointerEvents: 'none',
      }}
    >
      <canvas
        ref={canvasRef}
        style={{
          width: '100%',
          height: '100%',
          display: 'block',
        }}
      />
    </HTMLContainer>
  )
}

export class PdfPageShapeUtil extends BaseBoxShapeUtil<PdfPageShape> {
  static override type = 'pdf-page' as const

  override getDefaultProps(): PdfPageShapeProps {
    return { pageIndex: 0, w: 595, h: 842 }
  }

  override canBind() { return false }
  override canResize() { return false }
  override canEdit() { return false }
  override hideSelectionBoundsFg() { return true }
  override hideSelectionBoundsBg() { return true }

  override component(shape: PdfPageShape) {
    return <PdfPageComponent shape={shape} />
  }

  // No indicator — PDF pages should have no selection ring
  override indicator() { return null }
}
