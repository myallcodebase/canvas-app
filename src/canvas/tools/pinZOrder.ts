import { getIndexBetween, getIndicesBetween } from '@tldraw/utils'
import type { Editor, IndexKey, TLShapeId } from 'tldraw'

/**
 * BFS over the pin binding graph to find the full connected component.
 */
function findComponent(editor: Editor, startId: TLShapeId) {
  const shapeIds = new Set<string>()
  const pinIds = new Set<string>()
  const queue: string[] = [startId]

  while (queue.length > 0) {
    const id = queue.shift()!
    if (shapeIds.has(id)) continue
    shapeIds.add(id)

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    for (const b of (editor as any).getBindingsToShape(id, 'pin')) {
      if (pinIds.has(b.fromId)) continue
      pinIds.add(b.fromId)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      for (const bb of (editor as any).getBindingsFromShape(b.fromId, 'pin')) {
        if (!shapeIds.has(bb.toId)) queue.push(bb.toId)
      }
    }
  }

  return { shapeIds, pinIds }
}

/**
 * Clusters the entire connected component around the topmost shape's z-level:
 * - All non-topmost shapes move to just below the topmost shape.
 * - All pins move to just above the topmost shape.
 */
export function adjustChunkZOrder(editor: Editor, anyChunkShapeId: TLShapeId): void {
  const { shapeIds, pinIds } = findComponent(editor, anyChunkShapeId)

  const sorted = editor
    .getCurrentPageShapes()
    .slice()
    .sort((a, b) => (a.index < b.index ? -1 : a.index > b.index ? 1 : 0))

  // Find the highest-indexed chunk shape
  let topmostPos = -1
  for (let i = sorted.length - 1; i >= 0; i--) {
    if (shapeIds.has(sorted[i].id)) {
      topmostPos = i
      break
    }
  }
  if (topmostPos === -1) return

  const topmost = sorted[topmostPos]

  // Non-chunk index just below the topmost (for shape clustering)
  let belowBound: IndexKey | null = null
  for (let i = topmostPos - 1; i >= 0; i--) {
    if (!shapeIds.has(sorted[i].id) && !pinIds.has(sorted[i].id)) {
      belowBound = sorted[i].index as IndexKey
      break
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const updates: any[] = []

  // Move all non-topmost shapes to just below topmost
  const otherShapeIds = [...shapeIds].filter((id) => id !== topmost.id)
  if (otherShapeIds.length > 0) {
    const indices = getIndicesBetween(belowBound, topmost.index as IndexKey, otherShapeIds.length)
    for (let i = 0; i < otherShapeIds.length; i++) {
      const shape = editor.getShape(otherShapeIds[i] as TLShapeId)
      if (shape) updates.push({ id: shape.id, type: shape.type, index: indices[i] })
    }
  }

  if (updates.length > 0) editor.updateShapes(updates)

  // Pins are always rendered above everything so the ghost is visible even when
  // a higher-z shape from another chunk covers the pin's position.
  const pinArr = [...pinIds]
  if (pinArr.length > 0) editor.bringToFront(pinArr as TLShapeId[])
}

/**
 * Places a single pin just above the topmost of its bound shapes.
 * Used when only the pin's z-order needs adjusting (not the whole chunk).
 */
export function setPinAboveBoundShapes(
  editor: Editor,
  pinId: TLShapeId,
  boundShapeIds: TLShapeId[],
) {
  if (boundShapeIds.length === 0) return

  const sorted = editor
    .getCurrentPageShapes()
    .slice()
    .sort((a, b) => (a.index < b.index ? -1 : a.index > b.index ? 1 : 0))

  const boundSet = new Set<string>(boundShapeIds)
  let topmostPos = -1
  for (let i = sorted.length - 1; i >= 0; i--) {
    if (boundSet.has(sorted[i].id)) {
      topmostPos = i
      break
    }
  }
  if (topmostPos === -1) return

  const below = sorted[topmostPos].index as IndexKey
  const above = (
    sorted[topmostPos + 1]?.id !== pinId ? sorted[topmostPos + 1]?.index : sorted[topmostPos + 2]?.index
  ) as IndexKey | undefined

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  editor.updateShape({ id: pinId, type: 'pin', index: getIndexBetween(below, above ?? null) } as any)
}

/**
 * Syncs isLocked on every pin: obscured pins are locked so the user cannot
 * select or drag them independently. editor.updateShapes (chunk co-movement)
 * bypasses isLocked, so co-movement still works normally.
 */
export function syncPinLocked(editor: Editor): void {
  const pins = editor.getCurrentPageShapes().filter((s) => (s.type as string) === 'pin')
  // biome-ignore lint/suspicious/noExplicitAny: tldraw shape partial
  const updates: any[] = []
  for (const pin of pins) {
    const shouldLock = isPinObscured(editor, pin.id as TLShapeId)
    // biome-ignore lint/suspicious/noExplicitAny: isLocked access
    if ((pin as any).isLocked !== shouldLock) {
      updates.push({ id: pin.id, type: pin.type, isLocked: shouldLock })
    }
  }
  if (updates.length > 0) editor.updateShapes(updates)
}

/**
 * Brings every pin on the page to the very front so they are always visible.
 */
export function bringAllPinsToFront(editor: Editor): void {
  const pinIds = editor
    .getCurrentPageShapes()
    .filter((s) => (s.type as string) === 'pin')
    .map((s) => s.id)
  if (pinIds.length > 0) editor.bringToFront(pinIds)
}

/**
 * Brings an unattached pin to the very front.
 */
export function setPinToFront(editor: Editor, pinId: TLShapeId) {
  editor.bringToFront([pinId])
}

/**
 * Returns true when the pin's centre is covered by a shape that belongs to a
 * different chunk (or is unbound) and has a higher z-index than the pin's own
 * chunk's topmost shape.
 *
 * Pins are always brought to the very front, so we compare external shapes
 * against the chunk's topmost shape index (not the pin's own elevated index).
 * An unattached pin is never considered obscured.
 */
export function isPinObscured(editor: Editor, pinId: TLShapeId): boolean {
  const pin = editor.getShape(pinId)
  if (!pin) return false

  // biome-ignore lint/suspicious/noExplicitAny: tldraw internal API
  const bindingsFromPin = (editor as any).getBindingsFromShape(pinId, 'pin')
  if (bindingsFromPin.length === 0) return false // unattached pins are never ghost

  // biome-ignore lint/suspicious/noExplicitAny: tldraw internal API
  const cx = (pin as any).x + (pin as any).props.w / 2
  // biome-ignore lint/suspicious/noExplicitAny: tldraw internal API
  const cy = (pin as any).y + (pin as any).props.h / 2

  // Build the full chunk and find its topmost shape index
  const chunkIds = new Set<string>([pinId])
  let chunkTopmostIndex: IndexKey | null = null
  for (const b of bindingsFromPin) {
    const { shapeIds, pinIds } = findComponent(editor, b.toId as TLShapeId)
    for (const id of shapeIds) {
      chunkIds.add(id)
      const s = editor.getShape(id as TLShapeId)
      if (s && (chunkTopmostIndex === null || s.index > chunkTopmostIndex)) {
        chunkTopmostIndex = s.index as IndexKey
      }
    }
    for (const id of pinIds) chunkIds.add(id)
  }

  if (!chunkTopmostIndex) return false

  const shapesAtPoint = editor.getShapesAtPoint({ x: cx, y: cy }, { hitInside: true, margin: 0 })
  for (const s of shapesAtPoint) {
    if (chunkIds.has(s.id)) continue
    if (s.index > chunkTopmostIndex) return true
  }
  return false
}
