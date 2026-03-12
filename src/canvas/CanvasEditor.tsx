import { useEffect, useRef } from 'react'
import { Tldraw, useEditor } from 'tldraw'
import 'tldraw/tldraw.css'
import { useAppStore } from '@/store/appStore'
import { PinBindingUtil } from './bindings/PinBindingUtil'
import { PAGE_WIDTH } from './constants'
import { CameraShapeUtil } from './shapes/CameraShapeUtil'
import { PdfPageShapeUtil } from './shapes/PdfPageShapeUtil'
import { PinShapeUtil } from './shapes/PinShapeUtil'
import { QuadrangleShapeUtil } from './shapes/QuadrangleShapeUtil'
import { CameraTool } from './tools/CameraTool'
import { CustomSelectTool } from './tools/CustomSelectTool'
import { PinTool } from './tools/PinTool'
import { QuadrangleTool } from './tools/QuadrangleTool'
import { bringAllPinsToFront, syncPinLocked } from './tools/pinZOrder'
import { EmptyState, MenuBar } from './ui/MenuBar'

const shapeUtils = [PdfPageShapeUtil, PinShapeUtil, CameraShapeUtil, QuadrangleShapeUtil]
const bindingUtils = [PinBindingUtil]
const tools = [PinTool, CameraTool, QuadrangleTool, CustomSelectTool]

/**
 * Keeps all pins above every other shape so they are never hidden by later-drawn shapes.
 */
function PinZSync() {
  const editor = useEditor()
  useEffect(() => {
    let syncing = false
    return editor.store.listen(
      () => {
        if (syncing) return
        syncing = true
        try {
          bringAllPinsToFront(editor)
          syncPinLocked(editor)
        } finally {
          syncing = false
        }
      },
      { scope: 'document', source: 'all' },
    )
  }, [editor])
  return null
}

/**
 * Watches for tldraw page switches and restores the correct camera constraints
 * and active tool for the newly active page.
 */
function PageCameraSync() {
  const editor = useEditor()
  const { pageConstraintHeights, pdfPageForDrawPage, setActiveTool } = useAppStore()
  const prevPageIdRef = useRef(editor.getCurrentPageId())

  useEffect(() => {
    const cleanup = editor.store.listen(
      () => {
        const pageId = editor.getCurrentPageId()
        if (pageId === prevPageIdRef.current) return
        prevPageIdRef.current = pageId

        const isDrawPage = !!pdfPageForDrawPage[pageId]

        if (isDrawPage) {
          // Draw pages have no camera constraints and use select tool
          editor.setCameraOptions({ wheelBehavior: 'pan' })
          editor.setCurrentTool('select')
          setActiveTool('select')
        } else {
          // PDF page — restore camera constraints
          const totalH = pageConstraintHeights[pageId]
          if (totalH != null) {
            editor.setCameraOptions({
              wheelBehavior: 'pan',
              constraints: {
                bounds: { x: 0, y: 0, w: PAGE_WIDTH, h: totalH },
                behavior: 'contain',
                padding: { x: 48, y: 48 },
                origin: { x: 0.5, y: 0.5 },
                initialZoom: 'default',
                baseZoom: 'default',
              },
            })
          } else {
            editor.setCameraOptions({ wheelBehavior: 'pan' })
          }
          editor.setCurrentTool('hand')
          setActiveTool('hand')
        }
      },
      { scope: 'session' },
    )
    return cleanup
  }, [editor, pageConstraintHeights, pdfPageForDrawPage, setActiveTool])

  return null
}

export function CanvasEditor() {
  return (
    <div style={{ position: 'fixed', inset: 0 }}>
      <Tldraw
        shapeUtils={shapeUtils}
        bindingUtils={bindingUtils}
        tools={tools}
        components={{
          Toolbar: null,
          StylePanel: null,
          PageMenu: null,
        }}
        onMount={(editor) => {
          editor.updatePage({ id: editor.getCurrentPageId(), name: 'Canvas' })
          editor.setCurrentTool('hand')
          editor.setCameraOptions({ wheelBehavior: 'pan' })
        }}
      >
        <PinZSync />
        <PageCameraSync />
        <MenuBar />
        <EmptyState />
      </Tldraw>
    </div>
  )
}
