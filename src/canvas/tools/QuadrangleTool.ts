import { createShapeId, StateNode, type TLPointerEventInfo, Vec } from 'tldraw'
import type { QuadrangleShape } from '../shapes/QuadrangleShapeUtil'

const MIN_SIZE = 10

/**
 * QuadrangleTool — drag to draw a quadrangle (axis-aligned).
 *
 * State machine:
 *   Idle → (pointerDown) → Dragging → (pointerUp) → Idle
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
      props: {
        p1: { x: 0, y: 0 },
        p2: { x: 1, y: 0 },
        p3: { x: 1, y: 1 },
        p4: { x: 0, y: 1 },
      },
    })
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
      props: {
        p1: { x: 0, y: 0 },
        p2: { x: w, y: 0 },
        p3: { x: w, y: h },
        p4: { x: 0, y: h },
      },
    })
  }

  override onPointerUp() {
    const shape = this.editor.getShape(this.shapeId) as QuadrangleShape | undefined

    if (!shape) {
      this.parent.transition('idle')
      return
    }

    const { p1, p3 } = shape.props
    const w = p3.x - p1.x
    const h = p3.y - p1.y

    if (w < MIN_SIZE || h < MIN_SIZE) {
      this.editor.deleteShape(this.shapeId)
    } else {
      this.editor.select(this.shapeId)
    }

    this.editor.setCurrentTool('select')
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
