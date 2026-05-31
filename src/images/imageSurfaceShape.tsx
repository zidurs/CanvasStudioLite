import {
  BaseBoxShapeUtil,
  HTMLContainer,
  Rectangle2d,
  SvgExportContext,
  T,
  type TLAssetId,
  type TLBaseShape,
} from 'tldraw'
import type { ImageSurfaceShapeProps } from '../types'

export type ImageSurfaceShape = TLBaseShape<'image-surface', ImageSurfaceShapeProps>

function getAsset(shape: ImageSurfaceShape, util: ImageSurfaceShapeUtil, assetId: string) {
  if (!assetId) return null
  return util.editor.getAsset(assetId as TLAssetId)
}

function getAssetSrc(asset: ReturnType<ImageSurfaceShapeUtil['editor']['getAsset']> | null | undefined) {
  if (!asset?.props || !('src' in asset.props) || typeof asset.props.src !== 'string') return null
  return asset.props.src
}

function getMaskStyle(shape: ImageSurfaceShape, util: ImageSurfaceShapeUtil) {
  const mask = getAsset(shape, util, shape.props.maskAssetId)
  const maskSrc = getAssetSrc(mask)
  if (!maskSrc) return undefined

  return {
    maskImage: `url(${maskSrc})`,
    maskRepeat: 'no-repeat',
    maskPosition: 'center',
    maskSize: '100% 100%',
    WebkitMaskImage: `url(${maskSrc})`,
    WebkitMaskRepeat: 'no-repeat',
    WebkitMaskPosition: 'center',
    WebkitMaskSize: '100% 100%',
  } as const
}

export class ImageSurfaceShapeUtil extends BaseBoxShapeUtil<ImageSurfaceShape> {
  static override type = 'image-surface' as const
  static override props = {
    w: T.number,
    h: T.number,
    assetId: T.string,
    maskAssetId: T.string,
    cornerRadius: T.number,
    shadowBlur: T.number,
    shadowOffsetY: T.number,
    shadowOpacity: T.number,
    objectFit: T.literalEnum('contain', 'cover'),
  }

  override canResize() {
    return true
  }

  override getDefaultProps(): ImageSurfaceShape['props'] {
    return {
      w: 320,
      h: 320,
      assetId: '',
      maskAssetId: '',
      cornerRadius: 0,
      shadowBlur: 0,
      shadowOffsetY: 0,
      shadowOpacity: 0,
      objectFit: 'contain',
    }
  }

  override getGeometry(shape: ImageSurfaceShape) {
    return new Rectangle2d({
      width: shape.props.w,
      height: shape.props.h,
      isFilled: true,
    })
  }

  override component(shape: ImageSurfaceShape) {
    const asset = getAsset(shape, this, shape.props.assetId)
    const src = getAssetSrc(asset)
    const maskStyle = getMaskStyle(shape, this)
    const radius = Math.max(0, Math.min(Math.min(shape.props.w, shape.props.h) / 2, shape.props.cornerRadius))
    const shadowOpacity = Math.max(0, Math.min(1, shape.props.shadowOpacity))

    return (
      <HTMLContainer
        id={shape.id}
        style={{
          width: shape.props.w,
          height: shape.props.h,
          position: 'relative',
          overflow: 'hidden',
          borderRadius: radius,
          boxShadow:
            shadowOpacity > 0 && shape.props.shadowBlur > 0
              ? `0 ${Math.round(shape.props.shadowOffsetY)}px ${Math.round(shape.props.shadowBlur)}px rgba(15, 23, 42, ${shadowOpacity.toFixed(2)})`
              : 'none',
          background: '#f8fafc',
          border: '1px solid rgba(148, 163, 184, 0.22)',
          ...maskStyle,
        }}
      >
        {src ? (
          <img
            src={src}
            alt=""
            draggable={false}
            style={{
              width: '100%',
              height: '100%',
              objectFit: shape.props.objectFit,
              display: 'block',
              userSelect: 'none',
              pointerEvents: 'none',
            }}
          />
        ) : null}
      </HTMLContainer>
    )
  }

  override getIndicatorPath(shape: ImageSurfaceShape) {
    const path = new Path2D()
    path.rect(0, 0, shape.props.w, shape.props.h)
    return path
  }

  override async toSvg(shape: ImageSurfaceShape, ctx: SvgExportContext) {
    const asset = getAsset(shape, this, shape.props.assetId)
    if (!asset?.props || !('w' in asset.props) || typeof asset.props.w !== 'number') return null
    const src = await ctx.resolveAssetUrl(asset.id, asset.props.w)
    if (!src) return null

    const radius = Math.max(0, Math.min(Math.min(shape.props.w, shape.props.h) / 2, shape.props.cornerRadius))
    const clipId = `${shape.id.replace(/[:]/g, '_')}_clip`

    return (
      <>
        <defs>
          <clipPath id={clipId}>
            <rect x={0} y={0} width={shape.props.w} height={shape.props.h} rx={radius} ry={radius} />
          </clipPath>
        </defs>
        <image
          href={src}
          x={0}
          y={0}
          width={shape.props.w}
          height={shape.props.h}
          preserveAspectRatio={shape.props.objectFit === 'cover' ? 'xMidYMid slice' : 'xMidYMid meet'}
          clipPath={`url(#${clipId})`}
        />
      </>
    )
  }
}
