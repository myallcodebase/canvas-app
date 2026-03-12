import {
  BaseBoxShapeUtil,
  HTMLContainer,
  resizeBox,
  type TLBaseShape,
  type TLResizeInfo,
  type TLShapeId,
} from 'tldraw'
import type { PinShapeProps } from '@/types'
import { setPinAboveBoundShapes, setPinToFront } from '../tools/pinZOrder'

/** Must match BINDABLE_TYPES in PinTool.ts and PinBindingUtil.ts */
const BINDABLE_TYPES = new Set(['quadrangle'])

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

  /**
   * When a pin with no existing bindings is dragged onto shapes, create bindings.
   * Pins that already have bindings are handled live by PinBindingUtil.onAfterChangeFromShape.
   */
  override onTranslateEnd(_initial: PinShape, shape: PinShape) {
    const existingBindings = this.editor.getBindingsFromShape(shape.id, 'pin')
    if (existingBindings.length > 0) return

    const cx = shape.x + shape.props.w / 2
    const cy = shape.y + shape.props.h / 2

    const targets = this.editor
      .getShapesAtPoint({ x: cx, y: cy }, { hitInside: true, margin: 0 })
      .filter((s) => s.id !== shape.id && BINDABLE_TYPES.has(s.type))

    if (targets.length === 0) {
      setPinToFront(this.editor, shape.id as TLShapeId)
      return
    }

    for (const target of targets) {
      this.editor.createBinding({
        type: 'pin',
        fromId: shape.id,
        toId: target.id,
        props: {
          offsetX: (target as unknown as { x: number }).x - cx,
          offsetY: (target as unknown as { y: number }).y - cy,
        },
      })
    }

    setPinAboveBoundShapes(
      this.editor,
      shape.id as TLShapeId,
      targets.map((s) => s.id as TLShapeId),
    )
  }
}
