import {
  BindingUtil,
  type TLBaseBinding,
  type TLShapeId,
  type TLShapePartial,
  type TLUnknownShape,
} from 'tldraw'
import type { IndexKey } from '@tldraw/utils'
import type { PinBindingProps, PinShapeProps } from '@/types'
import { adjustChunkZOrder, setPinToFront } from '../tools/pinZOrder'

export type PinBinding = TLBaseBinding<'pin', PinBindingProps>

/** Must match BINDABLE_TYPES in PinTool.ts */
const BINDABLE_TYPES = new Set(['quadrangle'])

/**
 * A PinBinding links a PinShape (fromId) to a target shape (toId).
 *
 * Behavior:
 * - Moving any shape co-moves the entire connected component.
 * - Binding created → whole chunk clusters at the topmost shape's z-level;
 *   original index of each shape is saved.
 * - Binding deleted → shape restores its original z-order if it has no more
 *   bindings; detached pin floats to front.
 *
 * Re-entrancy guards:
 * _propagating — prevents programmatic moves from re-triggering propagation.
 * _skipPin     — suppresses redundant onAfterChangeFromShape firings.
 */
export class PinBindingUtil extends BindingUtil<PinBinding> {
  static override type = 'pin' as const

  private _propagating = new Map<string, number>()
  private _skipPin = new Map<string, number>()

  /** Original z-indices of shapes before they joined any chunk. */
  private _originalIndices = new Map<string, IndexKey>()

  override getDefaultProps(): PinBindingProps {
    return { offsetX: 0, offsetY: 0 }
  }

  // ── Binding created → save original index, cluster chunk ─────────────────

  override onAfterCreate({ binding }: { binding: PinBinding }): void {
    const shapeId = binding.toId as TLShapeId
    const shape = this.editor.getShape(shapeId)
    if (!shape) return

    // Save original index only once (before the shape joined any chunk).
    if (!this._originalIndices.has(shapeId)) {
      this._originalIndices.set(shapeId, shape.index as IndexKey)
    }

    // Cluster the whole connected component at the topmost shape's z-level.
    queueMicrotask(() => {
      adjustChunkZOrder(this.editor, shapeId)
    })
  }

  // ── Binding deleted → restore z-order if shape/pin is now free ───────────

  override onAfterDelete({ binding }: { binding: PinBinding }): void {
    const shapeId = binding.toId as TLShapeId
    const pinId = binding.fromId as TLShapeId

    queueMicrotask(() => {
      // Restore shape's original z-order when it has no more bindings.
      const remainingToShape = this.editor.getBindingsToShape(shapeId, 'pin')
      if (remainingToShape.length === 0) {
        const originalIndex = this._originalIndices.get(shapeId)
        if (originalIndex) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const shape = this.editor.getShape(shapeId)
          if (shape) {
            this.editor.updateShape({ id: shapeId, type: shape.type, index: originalIndex } as any)
          }
          this._originalIndices.delete(shapeId)
        }
      }

      // Pin z-order: bring to front if detached, else re-cluster its chunk.
      const remainingFromPin = this.editor.getBindingsFromShape(pinId, 'pin')
      if (remainingFromPin.length === 0) {
        // Pin still exists (it may have been moved, not deleted)
        if (this.editor.getShape(pinId)) {
          setPinToFront(this.editor, pinId)
        }
      } else {
        // Pin is still attached — re-cluster its remaining chunk.
        adjustChunkZOrder(this.editor, remainingFromPin[0].toId as TLShapeId)
      }
    })
  }

  // ── BFS to find the full connected component ──────────────────────────────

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

      const bindingsToShape = this.editor.getBindingsToShape(shapeId as TLShapeId, 'pin')
      for (const binding of bindingsToShape) {
        const pinId = binding.fromId
        if (pinIds.has(pinId)) continue
        pinIds.add(pinId)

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
    if ((this._propagating.get(binding.toId) ?? 0) > 0) return

    const dx = (shapeAfter as { x: number }).x - (shapeBefore as { x: number }).x
    const dy = (shapeAfter as { y: number }).y - (shapeBefore as { y: number }).y
    if (dx === 0 && dy === 0) return

    this._propagating.set(binding.toId, (this._propagating.get(binding.toId) ?? 0) + 1)

    const { shapeIds, pinIds } = this.findConnectedComponent(binding.toId)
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
      queueMicrotask(() => {
        const n = (this._propagating.get(binding.toId) ?? 1) - 1
        if (n <= 0) this._propagating.delete(binding.toId)
        else this._propagating.set(binding.toId, n)
      })
      return
    }

    for (const shapeId of shapeIds) {
      this._propagating.set(shapeId, (this._propagating.get(shapeId) ?? 0) + 1)
    }

    for (const pinId of pinIds) {
      const bindings = this.editor.getBindingsFromShape(pinId, 'pin')
      this._skipPin.set(pinId, (this._skipPin.get(pinId) ?? 0) + bindings.length)
    }

    queueMicrotask(() => {
      try {
        this.editor.updateShapes(updates)
      } finally {
        for (const shapeId of [binding.toId, ...shapeIds]) {
          const n = (this._propagating.get(shapeId) ?? 1) - 1
          if (n <= 0) this._propagating.delete(shapeId)
          else this._propagating.set(shapeId, n)
        }
      }
    })
  }

  // ── The pin moved → update bindings based on new position ────────────────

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

    // Check position change FIRST — before consuming skipCount.
    // Non-position changes (index from bringToFront, isLocked from syncPinLocked)
    // must not consume the skip budget or trigger binding re-evaluation.
    const dx = (shapeAfter as { x: number }).x - (shapeBefore as { x: number }).x
    const dy = (shapeAfter as { y: number }).y - (shapeBefore as { y: number }).y
    if (dx === 0 && dy === 0) return

    const skipCount = this._skipPin.get(pinId) ?? 0
    if (skipCount > 0) {
      if (skipCount === 1) this._skipPin.delete(pinId)
      else this._skipPin.set(pinId, skipCount - 1)
      return
    }

    // Handle only the first firing per move; suppress the rest.
    const allCurrentBindings = this.editor.getBindingsFromShape(pinId, 'pin')
    if (allCurrentBindings.length > 1) {
      this._skipPin.set(pinId, allCurrentBindings.length - 1)
    }

    const pin = shapeAfter as unknown as { x: number; y: number; props: PinShapeProps }
    const cx = pin.x + pin.props.w / 2
    const cy = pin.y + pin.props.h / 2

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
    })
  }
}
