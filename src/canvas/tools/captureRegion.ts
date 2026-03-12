import { exportAs } from 'tldraw'
import type { Box, Editor, TLShapeId } from 'tldraw'

/**
 * Exports all shapes on the current page (except the given excludeId) within
 * the provided bounds as a PNG and triggers a browser download via tldraw's
 * exportAs utility.
 */
export async function captureRegion(editor: Editor, bounds: Box, excludeId: TLShapeId) {
  const shapeIds = [...editor.getCurrentPageShapeIds()].filter((id) => id !== excludeId)

  await exportAs(editor, shapeIds, {
    format: 'png',
    bounds,
    name: `capture-${Date.now()}`,
  })
}
