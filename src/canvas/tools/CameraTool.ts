import { createShapeId, StateNode, type TLPointerEventInfo, Vec } from 'tldraw'
import type { CameraShape } from '../shapes/CameraShapeUtil'

const MIN_SIZE = 20

/**
 * CameraTool — drag to draw a crop rectangle.
 *
 * State machine:
 *   Idle → (pointerDown) → Dragging → (pointerUp) → Idle
 *
 * On release: creates a CameraShape with the dragged bounds.
 */
export class CameraTool extends StateNode {
  static override id = 'camera'

  // ── Child states ──────────────────────────────────────────────────────────

  static override initial = 'idle'

  static override children = () => [CameraIdle, CameraDragging]

  override onEnter() {
    this.editor.setCursor({ type: 'crosshair', rotation: 0 })
  }

  override onExit() {
    this.editor.setCursor({ type: 'default', rotation: 0 })
  }
}

class CameraIdle extends StateNode {
  static override id = 'idle'

  override onPointerDown(_info: TLPointerEventInfo) {
    this.parent.transition('dragging')
  }

  override onKeyDown(info: { key: string }) {
    if (info.key === 'Escape') {
      this.editor.setCurrentTool('select')
    }
  }
}

class CameraDragging extends StateNode {
  static override id = 'dragging'

  private shapeId = createShapeId()
  private origin = new Vec(0, 0)

  override onEnter() {
    const { x, y } = this.editor.inputs.currentPagePoint
    this.origin = new Vec(x, y)
    this.shapeId = createShapeId()

    this.editor.createShape<CameraShape>({
      id: this.shapeId,
      type: 'camera',
      x,
      y,
      props: { w: 1, h: 1 },
    })
  }

  override onPointerMove() {
    const { x, y } = this.editor.inputs.currentPagePoint
    const { x: ox, y: oy } = this.origin

    const left = Math.min(x, ox)
    const top = Math.min(y, oy)
    const w = Math.max(Math.abs(x - ox), MIN_SIZE)
    const h = Math.max(Math.abs(y - oy), MIN_SIZE)

    this.editor.updateShape<CameraShape>({
      id: this.shapeId,
      type: 'camera',
      x: left,
      y: top,
      props: { w, h },
    })
  }

  override onPointerUp() {
    const shape = this.editor.getShape(this.shapeId)

    if (!shape) {
      this.parent.transition('idle')
      return
    }

    const { w, h } = (shape as CameraShape).props
    if (w < MIN_SIZE || h < MIN_SIZE) {
      // Too small — delete and abort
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
