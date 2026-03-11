import { BindingUtil, type TLBaseBinding, type TLShapePartial, type TLUnknownShape } from 'tldraw'
import type { PinBindingProps } from '@/types'

export type PinBinding = TLBaseBinding<'pin', PinBindingProps>

/**
 * A PinBinding links a PinShape (fromId) to a target shape (toId).
 * The pin and all its bound shapes form a "chunk" that moves together.
 *
 * Re-entrancy strategy
 * ────────────────────
 * tldraw's flushAtomicCallbacks runs a while-loop: each call to updateShapes
 * inside a callback queues new pendingAfterEvents for the NEXT iteration.
 * Guards must therefore be set BEFORE calling updateShapes (not cleared after).
 *
 * _propagating   — set of toIds (shape IDs) we are about to move; each entry
 *                  is cleared when that shape's own callback fires.
 *
 * _skipPin       — Map<pinId, N>; when we programmatically move the pin,
 *                  onAfterChangeFromShape fires once per binding (N times total).
 *                  We handle the first firing and suppress the remaining N-1
 *                  (or all N when the pin was moved as a sibling of a shape).
 */
export class PinBindingUtil extends BindingUtil<PinBinding> {
  static override type = 'pin' as const

  private _propagating = new Set<string>()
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
    // Shape was moved by our own propagation — clear the mark and stop.
    if (this._propagating.has(binding.toId)) {
      this._propagating.delete(binding.toId)
      return
    }

    const dx = (shapeAfter as { x: number }).x - (shapeBefore as { x: number }).x
    const dy = (shapeAfter as { y: number }).y - (shapeBefore as { y: number }).y
    if (dx === 0 && dy === 0) return

    const allBindings = this.editor.getBindingsFromShape(binding.fromId, 'pin')
    const siblingBindings = allBindings.filter((b) => b.toId !== binding.toId)

    const updates: TLShapePartial[] = []

    // Move the pin itself
    const pin = this.editor.getShape(binding.fromId)
    if (pin) {
      updates.push({
        id: pin.id,
        type: pin.type,
        x: (pin as { x: number }).x + dx,
        y: (pin as { y: number }).y + dy,
      } as TLShapePartial)
    }

    // Move sibling shapes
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

    // Mark sibling shapes so their onAfterChangeToShape skips.
    for (const b of siblingBindings) this._propagating.add(b.toId)

    // Moving the pin triggers onAfterChangeFromShape once per binding (N times).
    // Suppress all N firings since WE caused this pin movement.
    if (pin) this._skipPin.set(pin.id, allBindings.length)

    this.editor.updateShapes(updates)
  }

  // ── The pin moved → move all bound shapes ────────────────────────────────

  override onAfterChangeFromShape({
    binding,
    shapeBefore,
    shapeAfter,
  }: {
    binding: PinBinding
    shapeBefore: TLUnknownShape
    shapeAfter: TLUnknownShape
  }): void {
    const pinId = binding.fromId

    // Skip if this firing was triggered by our own code.
    const skipCount = this._skipPin.get(pinId) ?? 0
    if (skipCount > 0) {
      if (skipCount === 1) this._skipPin.delete(pinId)
      else this._skipPin.set(pinId, skipCount - 1)
      return
    }

    const dx = (shapeAfter as { x: number }).x - (shapeBefore as { x: number }).x
    const dy = (shapeAfter as { y: number }).y - (shapeBefore as { y: number }).y
    if (dx === 0 && dy === 0) return

    const allBindings = this.editor.getBindingsFromShape(pinId, 'pin')

    const updates: TLShapePartial[] = allBindings
      .map((b) => {
        const shape = this.editor.getShape(b.toId)
        if (!shape) return null
        return {
          id: shape.id,
          type: shape.type,
          x: (shape as { x: number }).x + dx,
          y: (shape as { y: number }).y + dy,
        } as TLShapePartial
      })
      .filter(Boolean) as TLShapePartial[]

    if (updates.length === 0) return

    // Mark all bound shapes so their onAfterChangeToShape skips.
    for (const b of allBindings) this._propagating.add(b.toId)

    // onAfterChangeFromShape fires N times total (once per binding).
    // We handled the first; suppress the remaining N-1.
    if (allBindings.length > 1) this._skipPin.set(pinId, allBindings.length - 1)

    this.editor.updateShapes(updates)
  }

  override onBeforeDeleteFromShape({ binding }: { binding: PinBinding }): void {
    void binding
  }
}
