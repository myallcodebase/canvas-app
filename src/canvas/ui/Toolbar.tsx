import { useEditor } from 'tldraw'
import { useAppStore } from '@/store/appStore'
import type { ActiveTool } from '@/types'

interface ToolButtonProps {
  tool: ActiveTool
  label: string
  icon: React.ReactNode
  activeTool: ActiveTool
  onClick: () => void
}

function ToolButton({ tool, label, icon, activeTool, onClick }: ToolButtonProps) {
  const isActive = activeTool === tool
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        padding: '8px 12px',
        borderRadius: 8,
        border: 'none',
        cursor: 'pointer',
        fontSize: 13,
        fontWeight: 500,
        background: isActive ? '#3b82f6' : 'transparent',
        color: isActive ? '#fff' : '#374151',
        transition: 'background 0.15s, color 0.15s',
      }}
    >
      {icon}
      {label}
    </button>
  )
}

export function Toolbar() {
  const editor = useEditor()
  const { activeTool, setActiveTool } = useAppStore()

  function selectTool(tool: ActiveTool) {
    setActiveTool(tool)
    editor.setCurrentTool(tool === 'select' ? 'select' : tool)
  }

  return (
    <div
      style={{
        position: 'absolute',
        bottom: 24,
        left: '50%',
        transform: 'translateX(-50%)',
        display: 'flex',
        alignItems: 'center',
        gap: 4,
        padding: '6px 8px',
        background: '#fff',
        borderRadius: 12,
        boxShadow: '0 4px 24px rgba(0,0,0,0.15)',
        zIndex: 300,
        userSelect: 'none',
      }}
    >
      <ToolButton
        tool="select"
        label="Select"
        activeTool={activeTool}
        onClick={() => selectTool('select')}
        icon={
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-label="Select"
            role="img"
          >
            <path d="m3 3 7.07 16.97 2.51-7.39 7.39-2.51L3 3z" />
          </svg>
        }
      />
      <ToolButton
        tool="pin"
        label="Pin"
        activeTool={activeTool}
        onClick={() => selectTool('pin')}
        icon={
          <svg width="16" height="16" viewBox="0 0 32 32" fill="none" aria-label="Pin" role="img">
            <circle cx="16" cy="11" r="8" fill={activeTool === 'pin' ? '#fff' : '#e63946'} />
            <line
              x1="16"
              y1="19"
              x2="16"
              y2="30"
              stroke={activeTool === 'pin' ? '#fff' : '#e63946'}
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        }
      />
      <ToolButton
        tool="camera"
        label="Camera"
        activeTool={activeTool}
        onClick={() => selectTool('camera')}
        icon={
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-label="Camera"
            role="img"
          >
            <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
            <circle cx="12" cy="13" r="4" />
          </svg>
        }
      />
    </div>
  )
}
