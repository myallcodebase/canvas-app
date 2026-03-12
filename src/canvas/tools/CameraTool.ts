import { createShapeId, StateNode, type TLPointerEventInfo, Vec } from 'tldraw'
import { useAppStore } from '@/store/appStore'
import type { CameraShape } from '../shapes/CameraShapeUtil'
import { captureRegion } from './captureRegion'

const MIN_SIZE = 20

const { setActiveTool } = useAppStore.getState()

/**
 * CameraTool — drag to select a region, auto-download as PNG on release.
 *
 * State machine:
 *   Idle → (pointerDown) → Dragging → (pointerUp) → capture + switch to select
 */
export class CameraTool extends StateNode {
  static override id = 'camera'
  static override initial = 'idle'
  static override children = () => [CameraIdle, CameraDragging]

  override onEnter() {
    this.editor.setCursor({ type: 'cross', rotation: 0 })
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
      setActiveTool('select')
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

    this.editor.updateShape<CameraShape>({
      id: this.shapeId,
      type: 'camera',
      x: Math.min(x, ox),
      y: Math.min(y, oy),
      props: {
        w: Math.max(Math.abs(x - ox), MIN_SIZE),
        h: Math.max(Math.abs(y - oy), MIN_SIZE),
      },
    })
  }

  override onPointerUp() {
    const shape = this.editor.getShape(this.shapeId) as CameraShape | undefined

    if (shape && shape.props.w >= MIN_SIZE && shape.props.h >= MIN_SIZE) {
      const bounds = this.editor.getShapePageBounds(shape)
      // Delete the camera shape before capturing so it is not in the image.
      this.editor.deleteShape(this.shapeId)
      if (bounds) {
        captureRegion(this.editor, bounds, this.shapeId).catch(console.error)
      }
    } else {
      this.editor.deleteShape(this.shapeId)
    }

    this.editor.setCurrentTool('select')
    setActiveTool('select')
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
