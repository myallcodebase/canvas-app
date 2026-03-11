import { createShapeId, StateNode } from 'tldraw'
import type { PinShape } from '../shapes/PinShapeUtil'

const PIN_SIZE = 32

/** Shape types that can be grouped by a pin and co-moved. */
const BINDABLE_TYPES = new Set(['quadrangle'])

/**
 * PinTool — click on an overlapping area of quadrangles to pin them together.
 *
 * On placement:
 *   1. Create a PinShape centred on the click point.
 *   2. Find all quadrangle shapes whose bounds contain the click point.
 *   3. For each such shape, create a PinBinding (pin → shape).
 *
 * Moving any pinned quadrangle then co-moves all its siblings via
 * PinBindingUtil.onAfterChangeToShape.
 */
export class PinTool extends StateNode {
  static override id = 'pin'

  override onEnter() {
    this.editor.setCursor({ type: 'cross', rotation: 0 })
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

    // Find only bindable shapes (quadrangles) under the click point
    const targets = this.editor
      .getShapesAtPoint({ x, y }, { hitInside: true, margin: 0 })
      .filter((s) => s.id !== pinId && BINDABLE_TYPES.has(s.type))

    // Create a binding from the pin to each hit quadrangle
    for (const shape of targets) {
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

    // Switch back to select and highlight the new pin
    this.editor.setCurrentTool('select')
    this.editor.select(pinId)
  }

  override onKeyDown(info: { key: string }) {
    if (info.key === 'Escape') {
      this.editor.setCurrentTool('select')
    }
  }
}
