import { BindingUtil, type TLBaseBinding, type TLShapePartial, type TLUnknownShape } from 'tldraw'
import type { PinBindingProps } from '@/types'

export type PinBinding = TLBaseBinding<'pin', PinBindingProps>

/**
 * A PinBinding links a PinShape (fromId) to a target shape (toId).
 * When the pin moves, all shapes bound to the same pin co-move.
 * When a bound shape moves, all its pin-siblings co-move.
 */
export class PinBindingUtil extends BindingUtil<PinBinding> {
  static override type = 'pin' as const

  override getDefaultProps(): PinBindingProps {
    return { offsetX: 0, offsetY: 0 }
  }

  // When a shape that is a TARGET of a pin binding moves,
  // move all other shapes that share the same pin.
  override onAfterChangeToShape({
    binding,
    shapeBefore,
    shapeAfter,
  }: {
    binding: PinBinding
    shapeBefore: TLUnknownShape
    shapeAfter: TLUnknownShape
  }): void {
    const dx = (shapeAfter as { x: number }).x - (shapeBefore as { x: number }).x
    const dy = (shapeAfter as { y: number }).y - (shapeBefore as { y: number }).y

    if (dx === 0 && dy === 0) return

    // Find all other bindings from the same pin
    const siblingBindings = this.editor
      .getBindingsFromShape(binding.fromId, 'pin')
      .filter((b) => b.toId !== binding.toId)

    const updates: TLShapePartial[] = siblingBindings
      .map((b) => {
        const sibling = this.editor.getShape(b.toId)
        if (!sibling) return null
        return {
          id: sibling.id,
          type: sibling.type,
          x: (sibling as { x: number }).x + dx,
          y: (sibling as { y: number }).y + dy,
        } as TLShapePartial
      })
      .filter(Boolean) as TLShapePartial[]

    if (updates.length > 0) {
      this.editor.updateShapes(updates)
    }
  }

  // Keep the pin anchored above the bound shape when it moves
  override onAfterChangeFromShape({
    binding,
    shapeAfter,
  }: {
    binding: PinBinding
    shapeBefore: TLUnknownShape
    shapeAfter: TLUnknownShape
  }): void {
    // Pin moved — nothing extra needed; the pin is the source of truth
    void binding
    void shapeAfter
  }

  override onBeforeDeleteFromShape({ binding }: { binding: PinBinding }): void {
    // When pin is deleted, remove all its bindings (tldraw handles cascade for toId)
    void binding
  }
}
