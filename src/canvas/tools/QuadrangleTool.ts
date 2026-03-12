import { createShapeId, StateNode, type TLPointerEventInfo, Vec } from 'tldraw'
import { useAppStore } from '@/store/appStore'
import type { QuadrangleShape } from '../shapes/QuadrangleShapeUtil'
import { bringPinsToFront } from './bringPinsToFront'

const { setActiveTool } = useAppStore.getState()

const MIN_SIZE = 10

/**
 * QuadrangleTool — drag to draw a quadrangle.
 *
 * State machine:
 *   Idle → (pointerDown) → Dragging → (pointerUp) → Idle
 *
 * After each draw the tool stays active so the user can immediately
 * draw another shape without re-selecting the tool.
 * A plain click (no drag) discards the stub and switches to select.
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
    if (info.key === 'Escape') {
      this.editor.setCurrentTool('select')
      setActiveTool('select')
    }
  }
}

class QuadrangleDragging extends StateNode {
  static override id = 'dragging'

  private shapeId = createShapeId()
  private origin = new Vec(0, 0)
  private hasDragged = false

  override onEnter() {
    const { x, y } = this.editor.inputs.currentPagePoint
    this.origin = new Vec(x, y)
    this.shapeId = createShapeId()
    this.hasDragged = false

    this.editor.createShape<QuadrangleShape>({
      id: this.shapeId,
      type: 'quadrangle',
      x,
      y,
      props: { w: MIN_SIZE, h: MIN_SIZE },
    })
    // Ensure this shape sits on top of all previously drawn shapes,
    // then re-elevate any existing pins above it.
    this.editor.bringToFront([this.shapeId])
    bringPinsToFront(this.editor)
  }

  override onPointerMove() {
    const { x, y } = this.editor.inputs.currentPagePoint
    const { x: ox, y: oy } = this.origin

    const w = Math.abs(x - ox)
    const h = Math.abs(y - oy)

    if (w > MIN_SIZE || h > MIN_SIZE) this.hasDragged = true

    this.editor.updateShape<QuadrangleShape>({
      id: this.shapeId,
      type: 'quadrangle',
      x: Math.min(x, ox),
      y: Math.min(y, oy),
      props: { w: Math.max(w, MIN_SIZE), h: Math.max(h, MIN_SIZE) },
    })
  }

  override onPointerUp() {
    if (!this.hasDragged) {
      // Plain click with no drag — discard stub and switch to select
      this.editor.deleteShape(this.shapeId)
      this.editor.setCurrentTool('select')
      setActiveTool('select')
      this.parent.transition('idle')
      return
    }

    const shape = this.editor.getShape(this.shapeId) as QuadrangleShape | undefined
    if (!shape || shape.props.w < MIN_SIZE || shape.props.h < MIN_SIZE) {
      this.editor.deleteShape(this.shapeId)
    } else {
      bringPinsToFront(this.editor)
    }

    // Stay in quadrangle tool — user can draw the next shape immediately
    this.parent.transition('idle')
  }

  override onKeyDown(info: { key: string }) {
    if (info.key === 'Escape') {
      this.editor.deleteShape(this.shapeId)
      this.editor.setCurrentTool('select')
      setActiveTool('select')
      this.parent.transition('idle')
    }
  }
}
