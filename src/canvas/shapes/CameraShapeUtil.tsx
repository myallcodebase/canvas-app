import { useCallback } from 'react'
import {
  BaseBoxShapeUtil,
  HTMLContainer,
  resizeBox,
  type TLBaseShape,
  type TLResizeInfo,
  useEditor,
} from 'tldraw'
import type { CameraShapeProps } from '@/types'

export type CameraShape = TLBaseShape<'camera', CameraShapeProps>

const MIN_SIZE = 40

function CameraShapeComponent({ shape }: { shape: CameraShape }) {
  const editor = useEditor()

  const handleCapture = useCallback(async () => {
    const bounds = editor.getShapePageBounds(shape)
    if (!bounds) return

    const shapeIds = [...editor.getCurrentPageShapeIds()].filter(
      (id) => id !== shape.id, // exclude the camera shape itself
    )

    try {
      const { blob } = await editor.toImage(shapeIds, {
        format: 'png',
        background: true,
        bounds,
      })

      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `capture-${Date.now()}.png`
      a.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      console.error('Export failed:', err)
    }
  }, [editor, shape])

  return (
    <HTMLContainer
      style={{
        width: shape.props.w,
        height: shape.props.h,
        border: '2px dashed #3b82f6',
        borderRadius: 4,
        boxSizing: 'border-box',
        position: 'relative',
        background: 'rgba(59, 130, 246, 0.05)',
        pointerEvents: 'all',
      }}
    >
      {/* Capture button — top-right corner */}
      <button
        type="button"
        onClick={handleCapture}
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          top: 6,
          right: 6,
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          padding: '4px 8px',
          background: '#3b82f6',
          color: '#fff',
          border: 'none',
          borderRadius: 4,
          cursor: 'pointer',
          fontSize: 12,
          fontWeight: 600,
          lineHeight: 1,
          boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
        }}
        title="Export this region as PNG"
      >
        {/* Camera icon */}
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-label="Camera"
          role="img"
        >
          <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
          <circle cx="12" cy="13" r="4" />
        </svg>
        Capture
      </button>

      {/* Corner markers */}
      {(['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const).map((corner) => (
        <div
          key={corner}
          style={{
            position: 'absolute',
            width: 10,
            height: 10,
            borderColor: '#3b82f6',
            borderStyle: 'solid',
            borderWidth: 0,
            ...(corner === 'top-left' && {
              top: 0,
              left: 0,
              borderTopWidth: 2,
              borderLeftWidth: 2,
            }),
            ...(corner === 'top-right' && {
              top: 0,
              right: 0,
              borderTopWidth: 2,
              borderRightWidth: 2,
            }),
            ...(corner === 'bottom-left' && {
              bottom: 0,
              left: 0,
              borderBottomWidth: 2,
              borderLeftWidth: 2,
            }),
            ...(corner === 'bottom-right' && {
              bottom: 0,
              right: 0,
              borderBottomWidth: 2,
              borderRightWidth: 2,
            }),
          }}
        />
      ))}
    </HTMLContainer>
  )
}

export class CameraShapeUtil extends BaseBoxShapeUtil<CameraShape> {
  static override type = 'camera' as const

  override getDefaultProps(): CameraShapeProps {
    return { w: 400, h: 300 }
  }

  override canBind() {
    return false
  }

  override canEdit() {
    return false
  }

  override component(shape: CameraShape) {
    return <CameraShapeComponent shape={shape} />
  }

  override indicator(shape: CameraShape) {
    return <rect width={shape.props.w} height={shape.props.h} />
  }

  override onResize(shape: CameraShape, info: TLResizeInfo<CameraShape>) {
    return resizeBox(shape, info)
  }
}

export { MIN_SIZE }
