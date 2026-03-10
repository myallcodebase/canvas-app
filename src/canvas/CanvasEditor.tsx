import { Tldraw } from 'tldraw'
import 'tldraw/tldraw.css'
import { PinBindingUtil } from './bindings/PinBindingUtil'
import { CameraShapeUtil } from './shapes/CameraShapeUtil'
import { PdfPageShapeUtil } from './shapes/PdfPageShapeUtil'
import { PinShapeUtil } from './shapes/PinShapeUtil'
import { CameraTool } from './tools/CameraTool'
import { PinTool } from './tools/PinTool'
import { PdfUploader } from './ui/PdfUploader'
import { Toolbar } from './ui/Toolbar'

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
        // Hide tldraw's default toolbar — we provide our own
        components={{
          Toolbar: null,
          StylePanel: null,
        }}
        // Disable tldraw's context menu to keep things clean
        onMount={(editor) => {
          // Lock the default page name
          editor.updatePage({ id: editor.getCurrentPageId(), name: 'Canvas' })
        }}
      >
        <PdfUploader />
        <Toolbar />
      </Tldraw>
    </div>
  )
}
