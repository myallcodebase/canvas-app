import { BindingUtil, type TLBaseBinding, type TLShapePartial, type TLUnknownShape } from 'tldraw'
import type { PinBindingProps, PinShapeProps } from '@/types'

export type PinBinding = TLBaseBinding<'pin', PinBindingProps>

/** Must match BINDABLE_TYPES in PinTool.ts */
const BINDABLE_TYPES = new Set(['quadrangle'])

/**
 * A PinBinding links a PinShape (fromId) to a target shape (toId).
 *
 * Behavior:
 * - Moving a bound shape co-moves the pin and all sibling shapes.
 * - Moving the pin updates its bindings: shapes no longer under the pin are
 *   released; shapes newly under the pin become attached.
 *
 * Re-entrancy:
 * _propagating — Map<toId, refCount> of shapes currently being co-moved.
 *   Reference-counted so that multiple pins sharing a sibling shape can each
 *   guard independently: the guard stays active until ALL in-flight microtasks
 *   for that shape have finished.
 *
 * _skipPin — Map<pinId, N>: when we programmatically move a pin inside
 *   onAfterChangeToShape, onAfterChangeFromShape fires once per binding
 *   (N times). We suppress all N firings.
 *
 * Both guards are set synchronously when a callback fires, then cleaned up
 * inside the deferred queueMicrotask. The updateShapes call itself is deferred
 * to avoid calling store mutations inside flushAtomicCallbacks, which triggers
 * "Maximum store update depth exceeded".
 */
export class PinBindingUtil extends BindingUtil<PinBinding> {
  static override type = 'pin' as const

  private _propagating = new Map<string, number>()
  private _skipPin = new Map<string, number>()

  override getDefaultProps(): PinBindingProps {
    return { offsetX: 0, offsetY: 0 }
  }

  // ── A bound shape moved → move the pin + all sibling shapes ──────────────

  override onAfterChangeToShape({
    binding,
    shapeBefore,
    shapeAfter,
  }: {
    binding: PinBinding
    shapeBefore: TLUnknownShape
    shapeAfter: TLUnknownShape
  }): void {
    // Shape is being co-moved by us — suppress re-entry.
    if ((this._propagating.get(binding.toId) ?? 0) > 0) return

    const dx = (shapeAfter as { x: number }).x - (shapeBefore as { x: number }).x
    const dy = (shapeAfter as { y: number }).y - (shapeBefore as { y: number }).y
    if (dx === 0 && dy === 0) return

    const allBindings = this.editor.getBindingsFromShape(binding.fromId, 'pin')
    const siblingBindings = allBindings.filter((b) => b.toId !== binding.toId)

    const updates: TLShapePartial[] = []

    const pin = this.editor.getShape(binding.fromId)
    if (pin) {
      updates.push({
        id: pin.id,
        type: pin.type,
        x: (pin as { x: number }).x + dx,
        y: (pin as { y: number }).y + dy,
      } as TLShapePartial)
    }

    for (const b of siblingBindings) {
      const sibling = this.editor.getShape(b.toId)
      if (!sibling) continue
      updates.push({
        id: sibling.id,
        type: sibling.type,
        x: (sibling as { x: number }).x + dx,
        y: (sibling as { y: number }).y + dy,
      } as TLShapePartial)
    }

    if (updates.length === 0) return

    // Set up guards synchronously before queuing the microtask so they are
    // already in place when tldraw fires any remaining synchronous callbacks
    // for the current shape move. Reference-counted so that multiple pins
    // sharing a sibling don't clear each other's guard prematurely.
    for (const b of siblingBindings) {
      this._propagating.set(b.toId, (this._propagating.get(b.toId) ?? 0) + 1)
    }
    if (pin) this._skipPin.set(pin.id, allBindings.length)

    // Defer the store mutation outside of flushAtomicCallbacks to avoid
    // "Maximum store update depth exceeded".
    queueMicrotask(() => {
      try {
        this.editor.updateShapes(updates)
      } finally {
        for (const b of siblingBindings) {
          const n = (this._propagating.get(b.toId) ?? 1) - 1
          if (n <= 0) this._propagating.delete(b.toId)
          else this._propagating.set(b.toId, n)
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

    // Defer mutations to avoid calling createBinding/deleteBinding inside
    // flushAtomicCallbacks, which causes "Maximum store update depth exceeded".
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
    })
  }

  override onBeforeDeleteFromShape({ binding }: { binding: PinBinding }): void {
    void binding
  }
}
