import { createShapeId, SelectTool, StateNode, type TLPointerEventInfo, Vec } from 'tldraw'
import { useAppStore } from '@/store/appStore'
import type { QuadrangleShape } from '../shapes/QuadrangleShapeUtil'
import { bringPinsToFront } from './bringPinsToFront'

const { setActiveTool } = useAppStore.getState()

const MIN_SIZE = 10

/**
 * Replaces the built-in PointingCanvas child state of SelectTool.
 *
 * Normal click on empty canvas → deselect all (same as before).
 * Drag on empty canvas → draw a quadrangle instead of a selection brush.
 */
class SelectPointingCanvas extends StateNode {
  static override id = 'pointing_canvas'

  private shapeId = createShapeId()
  private origin = new Vec(0, 0)
  private hasDragged = false
  private isDrawingQuad = false

  override onEnter(info: TLPointerEventInfo & { target: 'canvas' }) {
    const additiveSelectionKey = info.shiftKey || info.accelKey
    if (!additiveSelectionKey) {
      if (this.editor.getSelectedShapeIds().length > 0) {
        this.editor.markHistoryStoppingPoint('selecting none')
        this.editor.selectNone()
      }
    }

    const { x, y } = this.editor.inputs.currentPagePoint
    this.origin = new Vec(x, y)
    this.shapeId = createShapeId()
    this.hasDragged = false
    this.isDrawingQuad = false
  }

  override onPointerMove() {
    if (!this.editor.inputs.getIsDragging()) return

    if (!this.isDrawingQuad) {
      this.isDrawingQuad = true
      this.editor.setCursor({ type: 'cross', rotation: 0 })
      setActiveTool('quadrangle')
      const { x, y } = this.origin
      this.editor.createShape<QuadrangleShape>({
        id: this.shapeId,
        type: 'quadrangle',
        x,
        y,
        props: { w: MIN_SIZE, h: MIN_SIZE },
      })
      this.editor.bringToFront([this.shapeId])
      bringPinsToFront(this.editor)
    }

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

  override onPointerUp(info: TLPointerEventInfo) {
    if (this.isDrawingQuad) {
      this.editor.setCursor({ type: 'default', rotation: 0 })
      setActiveTool('select')
      if (!this.hasDragged) {
        this.editor.deleteShape(this.shapeId)
      } else {
        bringPinsToFront(this.editor)
      }
      this.parent.transition('idle')
      return
    }

    // Plain click: try to select a shape at the release point (handles
    // quick clicks where cursor drifted over a shape)
    const hitShape = this.editor.getShapeAtPoint(this.editor.inputs.currentPagePoint, {
      hitInside: false,
      margin: this.editor.options.hitTestMargin / this.editor.getZoomLevel(),
      hitLabels: true,
      renderingOnly: true,
      filter: (shape) => !shape.isLocked,
    })

    if (hitShape) {
      const additiveSelectionKey = info.shiftKey || info.accelKey
      if (additiveSelectionKey) {
        const selectedIds = this.editor.getSelectedShapeIds()
        if (selectedIds.includes(hitShape.id)) {
          this.editor.markHistoryStoppingPoint('deselecting shape')
          this.editor.deselect(hitShape)
        } else {
          this.editor.markHistoryStoppingPoint('shift selecting shape')
          this.editor.setSelectedShapes([...selectedIds, hitShape.id])
        }
      } else {
        this.editor.markHistoryStoppingPoint('selecting shape')
        this.editor.select(hitShape.id)
      }
    }

    this.parent.transition('idle')
  }

  override onInterrupt() {
    if (this.isDrawingQuad) {
      this.editor.setCursor({ type: 'default', rotation: 0 })
      setActiveTool('select')
      this.editor.deleteShape(this.shapeId)
    }
    this.parent.transition('idle')
  }
}

/**
 * Extends the built-in SelectTool, replacing only the PointingCanvas child
 * so background drags draw quadrangles instead of a selection brush.
 */
export class CustomSelectTool extends SelectTool {
  static override id = 'select'

  static override children() {
    return SelectTool.children().map((Child) =>
      Child.id === 'pointing_canvas' ? SelectPointingCanvas : Child,
    )
  }
}
