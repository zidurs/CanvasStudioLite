import { createShapeId, type Editor, type TLShape, type TLShapePartial } from 'tldraw'
import { readMeta, sanitizeMeta } from '../layout/constraints'

type RawImageShape = TLShape & {
  type: 'image'
  props: {
    assetId: string | null
    w: number
    h: number
    crop?: { isCircle?: boolean } | null
  }
}

type ImageSurfaceShape = TLShape & {
  type: 'image-surface'
  props: {
    assetId: string
    maskAssetId: string
    w: number
    h: number
    cornerRadius: number
    shadowBlur: number
    shadowOffsetY: number
    shadowOpacity: number
    objectFit: 'contain' | 'cover'
  }
}

export function isImageSurfaceShape(shape: TLShape | null | undefined): shape is ImageSurfaceShape {
  return Boolean(shape && shape.type === 'image-surface')
}

export function isRawImageShape(shape: TLShape | null | undefined): shape is RawImageShape {
  return Boolean(shape && shape.type === 'image')
}

export function convertSelectedImageToSurface(editor: Editor) {
  const selected = editor.getSelectedShapes()
  if (selected.length !== 1 || !isRawImageShape(selected[0])) {
    throw new Error('请先选中一张原始图片')
  }

  const shape = selected[0]
  if (!shape.props.assetId) throw new Error('当前图片缺少素材引用，无法转换')
  const meta = readMeta(shape)
  const radius = shape.props.crop?.isCircle ? Math.round(Math.min(shape.props.w, shape.props.h) / 2) : 0

  const nextShape = {
    id: createShapeId(),
    type: 'image-surface',
    x: shape.x,
    y: shape.y,
    rotation: shape.rotation,
    opacity: shape.opacity,
    parentId: shape.parentId,
    props: {
      assetId: shape.props.assetId,
      maskAssetId: '',
      w: shape.props.w,
      h: shape.props.h,
      cornerRadius: radius,
      shadowBlur: 24,
      shadowOffsetY: 8,
      shadowOpacity: 0.16,
      objectFit: 'contain',
    },
    meta: sanitizeMeta({
      ...meta,
      role: meta.role ?? 'product',
    }),
  } satisfies TLShapePartial

  editor.createShape(nextShape)
  editor.deleteShape(shape.id)
  editor.select(nextShape.id)
}

export function updateImageSurface(editor: Editor, shape: ImageSurfaceShape, updates: Partial<ImageSurfaceShape['props']>) {
  editor.updateShape({
    id: shape.id,
    type: shape.type,
    props: {
      ...shape.props,
      ...updates,
    },
  } satisfies TLShapePartial)
}
