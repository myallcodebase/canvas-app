import { BindingUtil, type TLBaseBinding, type TLShapeId, type TLShapePartial, type TLUnknownShape } from 'tldraw'
import type { PinBindingProps, PinShapeProps } from '@/types'
import { setPinAboveBoundShapes, setPinToFront } from '../tools/pinZOrder'

export type PinBinding = TLBaseBinding<'pin', PinBindingProps>

/** Must match BINDABLE_TYPES in PinTool.ts */
const BINDABLE_TYPES = new Set(['quadrangle'])

/**
 * A PinBinding links a PinShape (fromId) to a target shape (toId).
 *
 * Behavior:
 * - Moving any shape co-moves the entire connected component: all shapes and
 *   pins reachable through any chain of pin bindings move together.
 * - Moving a pin updates its bindings: shapes no longer under the pin are
 *   released; shapes newly under the pin become attached.
 *
 * Re-entrancy guards:
 * _propagating — Set of shape IDs currently being co-moved. Prevents the
 *   programmatic moves from triggering further propagation.
 *
 * _skipPin — Map<pinId, N>: when we programmatically move a pin, suppress
 *   the N resulting onAfterChangeFromShape firings (one per binding).
 */
export class PinBindingUtil extends BindingUtil<PinBinding> {
  static override type = 'pin' as const

  private _propagating = new Map<string, number>()
  private _skipPin = new Map<string, number>()

  override getDefaultProps(): PinBindingProps {
    return { offsetX: 0, offsetY: 0 }
  }

  /**
   * BFS over the pin binding graph starting from startShapeId.
   * Returns every shape and pin reachable through any chain of pins.
   */
  private findConnectedComponent(startShapeId: string): {
    shapeIds: Set<string>
    pinIds: Set<string>
  } {
    const shapeIds = new Set<string>()
    const pinIds = new Set<string>()
    const queue = [startShapeId]

    while (queue.length > 0) {
      const shapeId = queue.shift()!
      if (shapeIds.has(shapeId)) continue
      shapeIds.add(shapeId)

      // All pins attached to this shape (shape is the toId)
      const bindingsToShape = this.editor.getBindingsToShape(shapeId as TLShapeId, 'pin')
      for (const binding of bindingsToShape) {
        const pinId = binding.fromId
        if (pinIds.has(pinId)) continue
        pinIds.add(pinId)

        // All shapes attached to this pin (siblings)
        const bindingsFromPin = this.editor.getBindingsFromShape(pinId as TLShapeId, 'pin')
        for (const b of bindingsFromPin) {
          if (!shapeIds.has(b.toId)) queue.push(b.toId)
        }
      }
    }

    return { shapeIds, pinIds }
  }

  // ── A bound shape moved → move the entire connected component ────────────

  override onAfterChangeToShape({
    binding,
    shapeBefore,
    shapeAfter,
  }: {
    binding: PinBinding
    shapeBefore: TLUnknownShape
    shapeAfter: TLUnknownShape
  }): void {
    // Guard: this shape is already being co-moved by us.
    if ((this._propagating.get(binding.toId) ?? 0) > 0) return

    const dx = (shapeAfter as { x: number }).x - (shapeBefore as { x: number }).x
    const dy = (shapeAfter as { y: number }).y - (shapeBefore as { y: number }).y
    if (dx === 0 && dy === 0) return

    // Immediately mark the moved shape so that sibling pin bindings to the
    // same shape (e.g. shape bound to 2 pins) don't trigger a second round.
    this._propagating.set(binding.toId, (this._propagating.get(binding.toId) ?? 0) + 1)

    // Find every shape and pin reachable from the moved shape.
    const { shapeIds, pinIds } = this.findConnectedComponent(binding.toId)

    // The shape that already moved — skip it in the update list.
    shapeIds.delete(binding.toId)

    const updates: TLShapePartial[] = []

    for (const shapeId of shapeIds) {
      const shape = this.editor.getShape(shapeId as TLShapeId)
      if (!shape) continue
      updates.push({
        id: shape.id,
        type: shape.type,
        x: (shape as { x: number }).x + dx,
        y: (shape as { y: number }).y + dy,
      } as TLShapePartial)
    }

    for (const pinId of pinIds) {
      const pin = this.editor.getShape(pinId as TLShapeId)
      if (!pin) continue
      updates.push({
        id: pin.id,
        type: pin.type,
        x: (pin as { x: number }).x + dx,
        y: (pin as { y: number }).y + dy,
      } as TLShapePartial)
    }

    if (updates.length === 0) {
      // Nothing else to move — still need to clean up the guard we set above.
      queueMicrotask(() => {
        const n = (this._propagating.get(binding.toId) ?? 1) - 1
        if (n <= 0) this._propagating.delete(binding.toId)
        else this._propagating.set(binding.toId, n)
      })
      return
    }

    // Guard all shapes we're about to move to suppress their callbacks.
    for (const shapeId of shapeIds) {
      this._propagating.set(shapeId, (this._propagating.get(shapeId) ?? 0) + 1)
    }

    // Suppress onAfterChangeFromShape for every pin we're moving
    // (fires once per binding from that pin).
    for (const pinId of pinIds) {
      const bindings = this.editor.getBindingsFromShape(pinId, 'pin')
      this._skipPin.set(pinId, (this._skipPin.get(pinId) ?? 0) + bindings.length)
    }

    queueMicrotask(() => {
      try {
        this.editor.updateShapes(updates)
      } finally {
        // Clean up guards for the moved shape and all co-moved shapes.
        for (const shapeId of [binding.toId, ...shapeIds]) {
          const n = (this._propagating.get(shapeId) ?? 1) - 1
          if (n <= 0) this._propagating.delete(shapeId)
          else this._propagating.set(shapeId, n)
        }
      }
    })
  }

  // ── The pin moved (by user) → update bindings based on new position ───────

  override onAfterChangeFromShape({
    binding,
    shapeAfter,
  }: {
    binding: PinBinding
    shapeBefore: TLUnknownShape
    shapeAfter: TLUnknownShape
  }): void {
    const pinId = binding.fromId

    // Suppress firings caused by our own programmatic pin movement.
    const skipCount = this._skipPin.get(pinId) ?? 0
    if (skipCount > 0) {
      if (skipCount === 1) this._skipPin.delete(pinId)
      else this._skipPin.set(pinId, skipCount - 1)
      return
    }

    // onAfterChangeFromShape fires once per binding for the same move.
    // Handle only the first firing; suppress the rest.
    const allCurrentBindings = this.editor.getBindingsFromShape(pinId, 'pin')
    if (allCurrentBindings.length > 1) {
      this._skipPin.set(pinId, allCurrentBindings.length - 1)
    }

    // Pin's new centre point
    const pin = shapeAfter as unknown as { x: number; y: number; props: PinShapeProps }
    const cx = pin.x + pin.props.w / 2
    const cy = pin.y + pin.props.h / 2

    // Find bindable shapes currently under the pin's centre
    const shapesAtPoint = this.editor
      .getShapesAtPoint({ x: cx, y: cy }, { hitInside: true, margin: 0 })
      .filter((s) => s.id !== pinId && BINDABLE_TYPES.has(s.type))

    const newIds = new Set(shapesAtPoint.map((s) => s.id))
    const currentIds = new Set(allCurrentBindings.map((b) => b.toId))

    const toDelete = allCurrentBindings.filter((b) => !newIds.has(b.toId))
    const toAdd = shapesAtPoint.filter((s) => !currentIds.has(s.id))

    if (toDelete.length === 0 && toAdd.length === 0) return

    queueMicrotask(() => {
      for (const b of toDelete) {
        this.editor.deleteBinding(b)
      }
      for (const shape of toAdd) {
        this.editor.createBinding({
          type: 'pin',
          fromId: pinId,
          toId: shape.id,
          props: {
            offsetX: (shape as unknown as { x: number }).x - cx,
            offsetY: (shape as unknown as { y: number }).y - cy,
          },
        })
      }

      // Recalculate z-order after bindings settled
      const remainingBindings = this.editor.getBindingsFromShape(pinId, 'pin')
      if (remainingBindings.length === 0) {
        setPinToFront(this.editor, pinId as TLShapeId)
      } else {
        setPinAboveBoundShapes(
          this.editor,
          pinId as TLShapeId,
          remainingBindings.map((b) => b.toId as TLShapeId),
        )
      }
    })
  }

  override onBeforeDeleteFromShape({ binding }: { binding: PinBinding }): void {
    void binding
  }
}
