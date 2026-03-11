import { createShapeId, StateNode, type TLPointerEventInfo, Vec } from 'tldraw'
import type { QuadrangleShape } from '../shapes/QuadrangleShapeUtil'

const MIN_SIZE = 10

/**
 * QuadrangleTool — drag to draw a quadrangle.
 *
 * State machine:
 *   Idle → (pointerDown) → Dragging → (pointerUp) → Idle
 *
 * After each draw the tool stays active so the user can immediately
 * draw another shape without re-selecting the tool.
 */
export class QuadrangleTool extends StateNode {
  static override id = 'quadrangle'
  static override initial = 'idle'
  static override children = () => [QuadrangleIdle, QuadrangleDragging]

  override onEnter() {
    this.editor.setCursor({ type: 'cross', rotation: 0 })
  }

  override onExit() {
    this.editor.setCursor({ type: 'default', rotation: 0 })
  }
}

class QuadrangleIdle extends StateNode {
  static override id = 'idle'

  override onPointerDown(_info: TLPointerEventInfo) {
    this.parent.transition('dragging')
  }

  override onKeyDown(info: { key: string }) {
    if (info.key === 'Escape') this.editor.setCurrentTool('select')
  }
}

class QuadrangleDragging extends StateNode {
  static override id = 'dragging'

  private shapeId = createShapeId()
  private origin = new Vec(0, 0)

  override onEnter() {
    const { x, y } = this.editor.inputs.currentPagePoint
    this.origin = new Vec(x, y)
    this.shapeId = createShapeId()

    this.editor.createShape<QuadrangleShape>({
      id: this.shapeId,
      type: 'quadrangle',
      x,
      y,
      props: { w: MIN_SIZE, h: MIN_SIZE },
    })
    // Ensure this shape sits on top of all previously drawn shapes
    this.editor.bringToFront([this.shapeId])
  }

  override onPointerMove() {
    const { x, y } = this.editor.inputs.currentPagePoint
    const { x: ox, y: oy } = this.origin

    const left = Math.min(x, ox)
    const top = Math.min(y, oy)
    const w = Math.max(Math.abs(x - ox), MIN_SIZE)
    const h = Math.max(Math.abs(y - oy), MIN_SIZE)

    this.editor.updateShape<QuadrangleShape>({
      id: this.shapeId,
      type: 'quadrangle',
      x: left,
      y: top,
      props: { w, h },
    })
  }

  override onPointerUp() {
    const shape = this.editor.getShape(this.shapeId) as QuadrangleShape | undefined

    if (!shape || shape.props.w < MIN_SIZE || shape.props.h < MIN_SIZE) {
      this.editor.deleteShape(this.shapeId)
    }

    // Stay in quadrangle tool — user can draw the next shape immediately
    this.parent.transition('idle')
  }

  override onKeyDown(info: { key: string }) {
    if (info.key === 'Escape') {
      this.editor.deleteShape(this.shapeId)
      this.editor.setCurrentTool('select')
      this.parent.transition('idle')
    }
  }
}
