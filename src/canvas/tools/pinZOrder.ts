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

  // Non-chunk index just above the topmost (for pin placement)
  let aboveBound: IndexKey | null = null
  for (let i = topmostPos + 1; i < sorted.length; i++) {
    if (!shapeIds.has(sorted[i].id) && !pinIds.has(sorted[i].id)) {
      aboveBound = sorted[i].index as IndexKey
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

  // Move all pins to just above topmost
  const pinArr = [...pinIds]
  if (pinArr.length > 0) {
    const indices = getIndicesBetween(topmost.index as IndexKey, aboveBound, pinArr.length)
    for (let i = 0; i < pinArr.length; i++) {
      const pin = editor.getShape(pinArr[i] as TLShapeId)
      if (pin) updates.push({ id: pin.id, type: pin.type, index: indices[i] })
    }
  }

  if (updates.length > 0) editor.updateShapes(updates)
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
 * Brings an unattached pin to the very front.
 */
export function setPinToFront(editor: Editor, pinId: TLShapeId) {
  editor.bringToFront([pinId])
}

/**
 * Returns true when the given centre point (cx, cy) is covered by a shape that
 * belongs to a different chunk and has a higher z-index than the pin.
 * Pass explicit cx/cy to test a hypothetical position (e.g. during a drag).
 */
export function isPinObscured(
  editor: Editor,
  pinId: TLShapeId,
  cx?: number,
  cy?: number,
): boolean {
  const pin = editor.getShape(pinId)
  if (!pin) return false

  // biome-ignore lint/suspicious/noExplicitAny: tldraw internal API
  const x = cx ?? ((pin as any).x + (pin as any).props.w / 2)
  // biome-ignore lint/suspicious/noExplicitAny: tldraw internal API
  const y = cy ?? ((pin as any).y + (pin as any).props.h / 2)

  // biome-ignore lint/suspicious/noExplicitAny: tldraw internal API
  const bindingsFromPin = (editor as any).getBindingsFromShape(pinId, 'pin')
  const chunkIds = new Set<string>([pinId])
  for (const b of bindingsFromPin) {
    const { shapeIds, pinIds } = findComponent(editor, b.toId as TLShapeId)
    for (const id of shapeIds) chunkIds.add(id)
    for (const id of pinIds) chunkIds.add(id)
  }

  const shapesAtPoint = editor.getShapesAtPoint({ x, y }, { hitInside: true, margin: 0 })
  for (const s of shapesAtPoint) {
    if (chunkIds.has(s.id)) continue
    if (s.index > pin.index) return true
  }
  return false
}
