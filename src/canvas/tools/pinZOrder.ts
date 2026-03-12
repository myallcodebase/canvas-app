import { getIndexBetween } from '@tldraw/utils'
import type { Editor, IndexKey, TLShapeId } from 'tldraw'

/**
 * Places pinId immediately above the topmost shape in boundShapeIds in z-order.
 * Used when a pin becomes attached — its visibility "merges" with its chunk.
 */
export function setPinAboveBoundShapes(
  editor: Editor,
  pinId: TLShapeId,
  boundShapeIds: TLShapeId[],
) {
  if (boundShapeIds.length === 0) return

  const allShapes = editor
    .getCurrentPageShapes()
    .slice()
    .sort((a, b) => (a.index < b.index ? -1 : a.index > b.index ? 1 : 0))

  const boundSet = new Set<string>(boundShapeIds)
  let topmostIdx = -1
  for (let i = allShapes.length - 1; i >= 0; i--) {
    if (boundSet.has(allShapes[i].id) && allShapes[i].id !== pinId) {
      topmostIdx = i
      break
    }
  }
  if (topmostIdx === -1) return

  const below = allShapes[topmostIdx].index as IndexKey
  const above = (allShapes[topmostIdx + 1]?.id !== pinId
    ? allShapes[topmostIdx + 1]?.index
    : allShapes[topmostIdx + 2]?.index) as IndexKey | undefined

  const newIndex = getIndexBetween(below, above ?? null)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  editor.updateShape({ id: pinId, type: 'pin', index: newIndex } as any)
}

/**
 * Brings an unattached pin to the very front.
 */
export function setPinToFront(editor: Editor, pinId: TLShapeId) {
  editor.bringToFront([pinId])
}
