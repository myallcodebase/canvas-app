import {
  BaseBoxShapeUtil,
  HTMLContainer,
  resizeBox,
  type TLBaseShape,
  type TLResizeInfo,
} from 'tldraw'
import type { QuadrangleShapeProps } from '@/types'

export type QuadrangleShape = TLBaseShape<'quadrangle', QuadrangleShapeProps>

export class QuadrangleShapeUtil extends BaseBoxShapeUtil<QuadrangleShape> {
  static override type = 'quadrangle' as const

  override getDefaultProps(): QuadrangleShapeProps {
    return { w: 100, h: 100 }
  }

  override canBind({ bindingType }: { bindingType: string }) { return bindingType === 'pin' }
  override canEdit() { return false }

  override component(shape: QuadrangleShape) {
    return (
      <HTMLContainer
        style={{
          width: shape.props.w,
          height: shape.props.h,
          border: '2px solid #000',
          borderRadius: 6,
          background: '#fff',
          boxSizing: 'border-box',
          pointerEvents: 'all',
        }}
      />
    )
  }

  override indicator(shape: QuadrangleShape) {
    return <rect width={shape.props.w} height={shape.props.h} rx={6} ry={6} />
  }

  override onResize(shape: QuadrangleShape, info: TLResizeInfo<QuadrangleShape>) {
    return resizeBox(shape, info)
  }
}
