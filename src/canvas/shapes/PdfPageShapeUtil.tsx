import { useEffect, useRef, useState } from 'react'
import {
  BaseBoxShapeUtil,
  type Editor,
  HTMLContainer,
  resizeBox,
  type TLBaseShape,
  type TLResizeInfo,
} from 'tldraw'
import { renderPage } from '@/pdf/PdfManager'
import type { PdfPageShapeProps } from '@/types'

export type PdfPageShape = TLBaseShape<'pdf-page', PdfPageShapeProps>

function PdfPageComponent({ shape, editor }: { shape: PdfPageShape; editor: Editor }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [bitmap, setBitmap] = useState<ImageBitmap | null>(null)

  // Derive render scale from tldraw's camera zoom + device pixel ratio
  const zoom = editor.getZoomLevel()
  const dpr = window.devicePixelRatio || 1
  const scale = zoom * dpr

  useEffect(() => {
    let cancelled = false

    renderPage(shape.props.pageIndex, scale).then((bmp) => {
      if (!cancelled) setBitmap(bmp)
    })

    return () => {
      cancelled = true
    }
  }, [shape.props.pageIndex, scale])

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

  override canBind() {
    return false
  }

  override canResize() {
    return false
  }

  override canEdit() {
    return false
  }

  override component(shape: PdfPageShape) {
    return <PdfPageComponent shape={shape} editor={this.editor} />
  }

  override indicator(shape: PdfPageShape) {
    return <rect width={shape.props.w} height={shape.props.h} />
  }

  override onResize(shape: PdfPageShape, info: TLResizeInfo<PdfPageShape>) {
    return resizeBox(shape, info)
  }
}
