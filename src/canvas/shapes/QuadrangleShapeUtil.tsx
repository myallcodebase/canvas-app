import { Polygon2d, ShapeUtil, type TLBaseShape, Vec, useEditor } from 'tldraw'
import type { QuadrangleShapeProps } from '@/types'

export type QuadrangleShape = TLBaseShape<'quadrangle', QuadrangleShapeProps>

export class QuadrangleShapeUtil extends ShapeUtil<QuadrangleShape> {
  static override type = 'quadrangle' as const

  override getDefaultProps(): QuadrangleShapeProps {
    return {
      p1: { x: 0, y: 0 },
      p2: { x: 100, y: 0 },
      p3: { x: 100, y: 100 },
      p4: { x: 0, y: 100 },
    }
  }

  override canBind() { return false }
  override canEdit() { return false }

  // Geometry used for hit-testing, bounds, and selection
  override getGeometry(shape: QuadrangleShape) {
    const { p1, p2, p3, p4 } = shape.props
    return new Polygon2d({
      points: [new Vec(p1.x, p1.y), new Vec(p2.x, p2.y), new Vec(p3.x, p3.y), new Vec(p4.x, p4.y)],
      isFilled: true,
    })
  }

  override component(shape: QuadrangleShape) {
    const { p1, p2, p3, p4 } = shape.props
    const pointsStr = `${p1.x},${p1.y} ${p2.x},${p2.y} ${p3.x},${p3.y} ${p4.x},${p4.y}`
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const editor = useEditor()
    const zoom = editor.getZoomLevel()

    return (
      // width/height 0 + overflow:visible lets the SVG extend freely from shape origin
      <svg
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: 0,
          height: 0,
          overflow: 'visible',
          pointerEvents: 'none',
        }}
      >
        <polygon
          points={pointsStr}
          fill="rgba(249, 115, 22, 0.12)"
          stroke="#f97316"
          strokeWidth={2 / zoom}
          strokeLinejoin="round"
        />
      </svg>
    )
  }

  override indicator(shape: QuadrangleShape) {
    const { p1, p2, p3, p4 } = shape.props
    const pointsStr = `${p1.x},${p1.y} ${p2.x},${p2.y} ${p3.x},${p3.y} ${p4.x},${p4.y}`
    return <polygon points={pointsStr} />
  }
}
