import {
  BaseBoxShapeUtil,
  HTMLContainer,
  resizeBox,
  type TLBaseShape,
  type TLResizeInfo,
} from 'tldraw'
import type { CameraShapeProps } from '@/types'

export type CameraShape = TLBaseShape<'camera', CameraShapeProps>

const MIN_SIZE = 40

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
    return (
      <HTMLContainer
        style={{
          width: shape.props.w,
          height: shape.props.h,
          border: '2px dashed #3b82f6',
          borderRadius: 4,
          boxSizing: 'border-box',
          background: 'rgba(59, 130, 246, 0.05)',
          pointerEvents: 'none',
        }}
      />
    )
  }

  override indicator(shape: CameraShape) {
    return <rect width={shape.props.w} height={shape.props.h} />
  }

  override onResize(shape: CameraShape, info: TLResizeInfo<CameraShape>) {
    return resizeBox(shape, info)
  }
}

export { MIN_SIZE }
