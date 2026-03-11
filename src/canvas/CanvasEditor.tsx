import { Tldraw } from 'tldraw'
import 'tldraw/tldraw.css'
import { PinBindingUtil } from './bindings/PinBindingUtil'
import { CameraShapeUtil } from './shapes/CameraShapeUtil'
import { PdfPageShapeUtil } from './shapes/PdfPageShapeUtil'
import { PinShapeUtil } from './shapes/PinShapeUtil'
import { CameraTool } from './tools/CameraTool'
import { PinTool } from './tools/PinTool'
import { EmptyState, MenuBar } from './ui/MenuBar'

const shapeUtils = [PdfPageShapeUtil, PinShapeUtil, CameraShapeUtil]
const bindingUtils = [PinBindingUtil]
const tools = [PinTool, CameraTool]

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
        }}
        onMount={(editor) => {
          editor.updatePage({ id: editor.getCurrentPageId(), name: 'Canvas' })
          editor.setCurrentTool('hand')
          // Wheel scroll pans by default; Ctrl+scroll still zooms (tldraw handles it)
          editor.setCameraOptions({ wheelBehavior: 'pan' })
        }}
      >
        <MenuBar />
        <EmptyState />
      </Tldraw>
    </div>
  )
}
