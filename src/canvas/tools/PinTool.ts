import { createShapeId, StateNode } from 'tldraw'
import type { PinShape } from '../shapes/PinShapeUtil'

const PIN_SIZE = 32

/**
 * PinTool — click anywhere to drop a pin.
 *
 * On placement:
 *   1. Create a PinShape centred on the click point.
 *   2. Find all shapes whose bounds contain the click point.
 *   3. For each such shape, create a PinBinding (pin → shape).
 *
 * This makes those shapes "attached": moving one moves the others
 * via PinBindingUtil.onAfterChangeToShape.
 */
export class PinTool extends StateNode {
  static override id = 'pin'

  override onEnter() {
    this.editor.setCursor({ type: 'crosshair', rotation: 0 })
  }

  override onExit() {
    this.editor.setCursor({ type: 'default', rotation: 0 })
  }

  override onPointerDown() {
    const { x, y } = this.editor.inputs.currentPagePoint

    const pinId = createShapeId()

    // Place pin centred on click point
    this.editor.createShape<PinShape>({
      id: pinId,
      type: 'pin',
      x: x - PIN_SIZE / 2,
      y: y - PIN_SIZE / 2,
      props: { w: PIN_SIZE, h: PIN_SIZE },
    })

    // Detect shapes under the click (excluding the pin itself)
    const shapesAtPoint = this.editor
      .getShapesAtPoint({ x, y }, { hitInside: true, margin: 0 })
      .filter((s) => s.id !== pinId && s.type !== 'pin')

    // Create bindings for each hit shape
    for (const shape of shapesAtPoint) {
      this.editor.createBinding({
        type: 'pin',
        fromId: pinId,
        toId: shape.id,
        props: {
          offsetX: (shape as { x: number }).x - x,
          offsetY: (shape as { y: number }).y - y,
        },
      })
    }

    // Switch back to select after placing
    this.editor.setCurrentTool('select')

    // Select the new pin so the user can see it was created
    this.editor.select(pinId)
  }

  override onKeyDown(info: { key: string }) {
    if (info.key === 'Escape') {
      this.editor.setCurrentTool('select')
    }
  }
}
