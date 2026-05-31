import {
  BaseBoxShapeUtil,
  HTMLContainer,
  Rectangle2d,
  SvgExportContext,
  T,
  type TLAssetId,
  type TLBaseShape,
  type TLHandle,
  type TLHandleDragInfo,
  type TLShapePartial,
} from 'tldraw'
import { useEffect, useRef } from 'react'
import type { MockupBlendMode, MockupCorner, MockupShapeProps } from '../types'
import { renderMockupToCanvas, renderMockupToDataUrl } from './warp'

export type MockupShape = TLBaseShape<'mockup', MockupShapeProps>

const HANDLE_IDS = [
  'top_left',
  'top_right',
  'bottom_right',
  'bottom_left',
  'mesh_top',
  'mesh_right',
  'mesh_bottom',
  'mesh_left',
  'mesh_center',
] as const

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

function getCorners(shape: MockupShape): MockupCorner[] {
  return [
    { x: shape.props.topLeftX, y: shape.props.topLeftY },
    { x: shape.props.topRightX, y: shape.props.topRightY },
    { x: shape.props.bottomRightX, y: shape.props.bottomRightY },
    { x: shape.props.bottomLeftX, y: shape.props.bottomLeftY },
  ]
}

function getMeshHandles(shape: MockupShape): MockupCorner[] {
  return [
    { x: shape.props.meshTopX, y: shape.props.meshTopY },
    { x: shape.props.meshRightX, y: shape.props.meshRightY },
    { x: shape.props.meshBottomX, y: shape.props.meshBottomY },
    { x: shape.props.meshLeftX, y: shape.props.meshLeftY },
    { x: shape.props.meshCenterX, y: shape.props.meshCenterY },
  ]
}

function getSourceAsset(shape: MockupShape, util: MockupShapeUtil) {
  return util.editor.getAsset(shape.props.sourceAssetId as TLAssetId)
}

function getProductAsset(shape: MockupShape, util: MockupShapeUtil) {
  return util.editor.getAsset(shape.props.productAssetId as TLAssetId)
}

function getMaskAsset(shape: MockupShape, util: MockupShapeUtil) {
  if (!shape.props.maskAssetId) return null
  return util.editor.getAsset(shape.props.maskAssetId as TLAssetId)
}

function getAssetSrc(asset: ReturnType<MockupShapeUtil['editor']['getAsset']>) {
  if (!asset?.props || !('src' in asset.props) || typeof asset.props.src !== 'string') return null
  return asset.props.src
}

function getPolygonPoints(shape: MockupShape) {
  return getCorners(shape)
    .map((point) => `${point.x},${point.y}`)
    .join(' ')
}

function MockupCanvas({
  shape,
  productSrc,
  sourceSrc,
  maskSrc,
}: {
  shape: MockupShape
  productSrc: string
  sourceSrc: string
  maskSrc?: string | null
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    void renderMockupToCanvas(canvas, {
      productSrc,
      sourceSrc,
      maskSrc,
      props: shape.props,
    })
  }, [maskSrc, productSrc, shape.props, sourceSrc])

  return (
    <canvas
      ref={canvasRef}
      width={shape.props.w}
      height={shape.props.h}
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        display: 'block',
      }}
    />
  )
}

export class MockupShapeUtil extends BaseBoxShapeUtil<MockupShape> {
  static override type = 'mockup' as const
  static override props = {
    w: T.number,
    h: T.number,
    sourceAssetId: T.string,
    productAssetId: T.string,
    maskAssetId: T.string,
    blendMode: T.literalEnum('multiply', 'overlay', 'soft-light'),
    overlayOpacity: T.number,
    shadowStrength: T.number,
    highlightStrength: T.number,
    displacementStrength: T.number.optional(),
    showProductBase: T.boolean.optional(),
    topLeftX: T.number,
    topLeftY: T.number,
    topRightX: T.number,
    topRightY: T.number,
    bottomRightX: T.number,
    bottomRightY: T.number,
    bottomLeftX: T.number,
    bottomLeftY: T.number,
    meshTopX: T.number,
    meshTopY: T.number,
    meshRightX: T.number,
    meshRightY: T.number,
    meshBottomX: T.number,
    meshBottomY: T.number,
    meshLeftX: T.number,
    meshLeftY: T.number,
    meshCenterX: T.number,
    meshCenterY: T.number,
  }

  override canResize() {
    return true
  }

  override getDefaultProps(): MockupShape['props'] {
    return {
      w: 360,
      h: 360,
      sourceAssetId: '',
      productAssetId: '',
      maskAssetId: '',
      blendMode: 'multiply',
      overlayOpacity: 0.88,
      shadowStrength: 0.28,
      highlightStrength: 0.22,
      displacementStrength: 0.18,
      showProductBase: true,
      topLeftX: 54,
      topLeftY: 56,
      topRightX: 306,
      topRightY: 44,
      bottomRightX: 318,
      bottomRightY: 304,
      bottomLeftX: 42,
      bottomLeftY: 318,
      meshTopX: 180,
      meshTopY: 52,
      meshRightX: 310,
      meshRightY: 180,
      meshBottomX: 180,
      meshBottomY: 310,
      meshLeftX: 50,
      meshLeftY: 180,
      meshCenterX: 180,
      meshCenterY: 180,
    }
  }

  override getGeometry(shape: MockupShape) {
    return new Rectangle2d({
      width: shape.props.w,
      height: shape.props.h,
      isFilled: true,
    })
  }

  override getHandles(shape: MockupShape): TLHandle[] {
    const corners = getCorners(shape)
    const meshHandles = getMeshHandles(shape)
    return [
      ...corners.map((point, index) => ({
        id: HANDLE_IDS[index],
        type: 'vertex' as const,
        index: `${index + 1}` as TLHandle['index'],
        x: point.x,
        y: point.y,
      })),
      ...meshHandles.map((point, index) => ({
        id: HANDLE_IDS[index + 4],
        type: 'vertex' as const,
        index: `${index + 5}` as TLHandle['index'],
        x: point.x,
        y: point.y,
      })),
    ]
  }

  override onHandleDrag(shape: MockupShape, info: TLHandleDragInfo<MockupShape>): TLShapePartial<MockupShape> | undefined {
    const nextX = clamp(info.handle.x, 0, shape.props.w)
    const nextY = clamp(info.handle.y, 0, shape.props.h)
    switch (info.handle.id) {
      case 'top_left':
        return { id: shape.id, type: shape.type, props: { topLeftX: nextX, topLeftY: nextY } }
      case 'top_right':
        return { id: shape.id, type: shape.type, props: { topRightX: nextX, topRightY: nextY } }
      case 'bottom_right':
        return { id: shape.id, type: shape.type, props: { bottomRightX: nextX, bottomRightY: nextY } }
      case 'bottom_left':
        return { id: shape.id, type: shape.type, props: { bottomLeftX: nextX, bottomLeftY: nextY } }
      case 'mesh_top':
        return { id: shape.id, type: shape.type, props: { meshTopX: nextX, meshTopY: nextY } }
      case 'mesh_right':
        return { id: shape.id, type: shape.type, props: { meshRightX: nextX, meshRightY: nextY } }
      case 'mesh_bottom':
        return { id: shape.id, type: shape.type, props: { meshBottomX: nextX, meshBottomY: nextY } }
      case 'mesh_left':
        return { id: shape.id, type: shape.type, props: { meshLeftX: nextX, meshLeftY: nextY } }
      case 'mesh_center':
        return { id: shape.id, type: shape.type, props: { meshCenterX: nextX, meshCenterY: nextY } }
      default:
        return undefined
    }
  }

  override component(shape: MockupShape) {
    const productSrc = getAssetSrc(getProductAsset(shape, this))
    const sourceSrc = getAssetSrc(getSourceAsset(shape, this))
    const maskSrc = getAssetSrc(getMaskAsset(shape, this) ?? undefined)

    return (
      <HTMLContainer
        id={shape.id}
        style={{
          width: shape.props.w,
          height: shape.props.h,
          position: 'relative',
          pointerEvents: 'all',
          overflow: 'hidden',
          borderRadius: 8,
          background: '#f3f4f6',
          border: '1px solid #d1d5db',
        }}
      >
        {productSrc && sourceSrc ? (
          <MockupCanvas shape={shape} productSrc={productSrc} sourceSrc={sourceSrc} maskSrc={maskSrc} />
        ) : null}
<svg
          width={shape.props.w}
          height={shape.props.h}
          viewBox={`0 0 ${shape.props.w} ${shape.props.h}`}
          style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
        >
          <polygon
            points={getPolygonPoints(shape)}
            fill="rgba(31,111,235,0.06)"
            stroke="rgba(31,111,235,0.9)"
            strokeWidth={2.5}
            strokeDasharray="12 8"
          />
          {(() => {
            const corners = getCorners(shape)
            const cornerLabels = ['TL', 'TR', 'BR', 'BL']
            return (
              <>
                {corners.map((point, i) => (
                  <g key={i}>
                    <circle cx={point.x} cy={point.y} r={10} fill="rgba(255,255,255,0.9)" stroke="rgba(31,111,235,0.9)" strokeWidth={2} />
                    <text x={point.x} y={point.y} dy={4} textAnchor="middle" fontSize={9} fill="#1f6feb" fontWeight="bold">{cornerLabels[i]}</text>
                  </g>
                ))}
              </>
            )
          })()}
          {(() => {
            const [meshTop, meshRight, meshBottom, meshLeft, meshCenter] = getMeshHandles(shape)
            return (
              <>
                <line x1={meshTop.x} y1={meshTop.y} x2={meshCenter.x} y2={meshCenter.y} stroke="rgba(31,111,235,0.35)" strokeWidth={1} strokeDasharray="4 4" />
                <line x1={meshRight.x} y1={meshRight.y} x2={meshCenter.x} y2={meshCenter.y} stroke="rgba(31,111,235,0.35)" strokeWidth={1} strokeDasharray="4 4" />
                <line x1={meshBottom.x} y1={meshBottom.y} x2={meshCenter.x} y2={meshCenter.y} stroke="rgba(31,111,235,0.35)" strokeWidth={1} strokeDasharray="4 4" />
                <line x1={meshLeft.x} y1={meshLeft.y} x2={meshCenter.x} y2={meshCenter.y} stroke="rgba(31,111,235,0.35)" strokeWidth={1} strokeDasharray="4 4" />
                <circle cx={meshCenter.x} cy={meshCenter.y} r={5} fill="rgba(31,111,235,0.5)" stroke="rgba(31,111,235,0.8)" strokeWidth={1.5} />
              </>
            )
          })()}
        </svg>
      </HTMLContainer>
    )
  }

  override getIndicatorPath(shape: MockupShape) {
    const path = new Path2D()
    path.rect(0, 0, shape.props.w, shape.props.h)
    return path
  }

  override async toSvg(shape: MockupShape, ctx: SvgExportContext) {
    const productAsset = getProductAsset(shape, this)
    const sourceAsset = getSourceAsset(shape, this)
    if (!productAsset?.props || !sourceAsset?.props) return null
    const productWidth =
      'w' in productAsset.props && typeof productAsset.props.w === 'number' ? productAsset.props.w : shape.props.w
    const sourceWidth =
      'w' in sourceAsset.props && typeof sourceAsset.props.w === 'number' ? sourceAsset.props.w : shape.props.w
    const productSrc = await ctx.resolveAssetUrl(productAsset.id, productWidth)
    const sourceSrc = await ctx.resolveAssetUrl(sourceAsset.id, sourceWidth)
    if (!productSrc || !sourceSrc) return null
    const maskAsset = getMaskAsset(shape, this)
    const maskWidth =
      maskAsset?.props && 'w' in maskAsset.props && typeof maskAsset.props.w === 'number' ? maskAsset.props.w : shape.props.w
    const maskSrc = maskAsset ? await ctx.resolveAssetUrl(maskAsset.id, maskWidth) : null

    const renderedDataUrl = await renderMockupToDataUrl({
      productSrc,
      sourceSrc,
      maskSrc,
      props: shape.props,
    })

    return (
      <>
        <image
          href={renderedDataUrl}
          x={0}
          y={0}
          width={shape.props.w}
          height={shape.props.h}
          preserveAspectRatio="none"
        />
      </>
    )
  }
}
