import type { Editor } from 'tldraw'

/**
 * Brings all pin shapes on the current page to the front of the z-stack.
 * Call this after any non-pin shape is created so pins are never obscured.
 */
export function bringPinsToFront(editor: Editor) {
  const pinIds = editor
    .getCurrentPageShapes()
    .filter((s) => (s.type as string) === 'pin')
    .map((s) => s.id)
  if (pinIds.length > 0) editor.bringToFront(pinIds)
}
