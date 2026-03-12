import { createShapeId, StateNode, type TLShapeId } from 'tldraw'
import { useAppStore } from '@/store/appStore'
import type { PinShape } from '../shapes/PinShapeUtil'
import { setPinAboveBoundShapes } from './pinZOrder'

const { setActiveTool } = useAppStore.getState()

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

    // Find bindable shapes under the click point before creating anything
    const targets = this.editor
      .getShapesAtPoint({ x, y }, { hitInside: true, margin: 0 })
      .filter((s) => BINDABLE_TYPES.has(s.type))

    if (targets.length === 0) {
      // Clicked on empty background — exit to select without placing a pin
      this.editor.setCurrentTool('select')
      setActiveTool('select')
      return
    }

    const pinId = createShapeId()

    // Place pin centred on click point
    this.editor.createShape<PinShape>({
      id: pinId,
      type: 'pin',
      x: x - PIN_SIZE / 2,
      y: y - PIN_SIZE / 2,
      props: { w: PIN_SIZE, h: PIN_SIZE },
    })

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

    setPinAboveBoundShapes(
      this.editor,
      pinId,
      targets.map((s) => s.id as TLShapeId),
    )

    // Stay in pin tool; deselect so the cursor stays clean for the next click
    this.editor.selectNone()
  }

  override onKeyDown(info: { key: string }) {
    if (info.key === 'Escape') {
      this.editor.setCurrentTool('select')
      setActiveTool('select')
    }
  }
}
