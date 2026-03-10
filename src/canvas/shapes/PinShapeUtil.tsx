import {
  BaseBoxShapeUtil,
  HTMLContainer,
  resizeBox,
  type TLBaseShape,
  type TLResizeInfo,
} from 'tldraw'
import type { PinShapeProps } from '@/types'

export type PinShape = TLBaseShape<'pin', PinShapeProps>

const PIN_SIZE = 32

// SVG pin drawn inline; no external asset dependency.
function PinIcon({ size }: { size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Pin"
      role="img"
      style={{
        filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.4))',
      }}
    >
      {/* Pin head */}
      <circle cx="16" cy="11" r="8" fill="#e63946" stroke="#c1121f" strokeWidth="1.5" />
      {/* Pin needle */}
      <line
        x1="16"
        y1="19"
        x2="16"
        y2="30"
        stroke="#c1121f"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Shine */}
      <circle cx="13" cy="8.5" r="2.5" fill="white" opacity="0.35" />
    </svg>
  )
}

export class PinShapeUtil extends BaseBoxShapeUtil<PinShape> {
  static override type = 'pin' as const

  override getDefaultProps(): PinShapeProps {
    return { w: PIN_SIZE, h: PIN_SIZE }
  }

  override canResize() {
    return false
  }

  override canBind() {
    return true
  }

  override canEdit() {
    return false
  }

  override component(shape: PinShape) {
    return (
      <HTMLContainer
        style={{
          width: shape.props.w,
          height: shape.props.h,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          pointerEvents: 'none',
          userSelect: 'none',
        }}
      >
        <PinIcon size={PIN_SIZE} />
      </HTMLContainer>
    )
  }

  override indicator(shape: PinShape) {
    return <rect width={shape.props.w} height={shape.props.h} rx={shape.props.w / 2} />
  }

  override onResize(shape: PinShape, info: TLResizeInfo<PinShape>) {
    return resizeBox(shape, info)
  }
}
