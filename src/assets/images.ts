import { AssetRecordType, createShapeId, type Editor, type TLAssetId, type TLShapeId, type TLShapePartial } from 'tldraw'
import { saveAssetRecord } from '../storage/assetsDb'
import type { CanvasShapeMeta } from '../types'

const SUPPORTED_TYPES = new Map([
  ['image/png', '.png'],
  ['image/jpeg', '.jpg'],
  ['image/webp', '.webp'],
])

const MAX_IMAGE_SIZE = 20 * 1024 * 1024

export function validateImageFile(file: File) {
  const expectedExtension = SUPPORTED_TYPES.get(file.type)
  const lowerName = file.name.toLowerCase()
  const hasValidExtension =
    lowerName.endsWith('.png') ||
    lowerName.endsWith('.jpg') ||
    lowerName.endsWith('.jpeg') ||
    lowerName.endsWith('.webp')

  if (!expectedExtension || !hasValidExtension) {
    throw new Error(`${file.name} 格式不支持，请上传 PNG、JPEG 或 WebP`)
  }

  if (file.size > MAX_IMAGE_SIZE) {
    throw new Error(`${file.name} 超过 20MB 上限`)
  }
}

function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('读取图片失败'))
    reader.readAsDataURL(file)
  })
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('图片解析失败'))
    image.src = src
  })
}

export async function addImagesToEditor(
  editor: Editor,
  files: FileList | File[],
  meta: CanvasShapeMeta = { role: 'product' },
) {
  const validFiles = Array.from(files).slice(0, 20)
  const viewport = editor.getViewportPageBounds()
  const startX = viewport.x + viewport.w / 2
  const startY = viewport.y + viewport.h / 2
  const createdShapeIds: TLShapeId[] = []

  for (const [index, file] of validFiles.entries()) {
    validateImageFile(file)

    const dataUrl = await readFileAsDataUrl(file)
    const image = await loadImage(dataUrl)
    const assetId = AssetRecordType.createId() as TLAssetId
    const maxSide = 520
    const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight))
    const width = Math.max(1, Math.round(image.naturalWidth * scale))
    const height = Math.max(1, Math.round(image.naturalHeight * scale))

    editor.createAssets([
      {
        id: assetId,
        type: 'image',
        typeName: 'asset',
        props: {
          name: file.name,
          src: dataUrl,
          w: image.naturalWidth,
          h: image.naturalHeight,
          mimeType: file.type,
          isAnimated: false,
        },
        meta: {
          size: file.size,
          originalName: file.name,
        },
      },
    ])

    await saveAssetRecord({
      id: assetId,
      name: file.name,
      src: dataUrl,
      width: image.naturalWidth,
      height: image.naturalHeight,
      mimeType: file.type,
      size: file.size,
      originalName: file.name,
      savedAt: Date.now(),
    })

    const imageShape = {
      id: createShapeId(),
      type: 'image',
      x: startX - width / 2 + index * 28,
      y: startY - height / 2 + index * 28,
      props: {
        assetId,
        w: width,
        h: height,
      },
      meta,
    } satisfies TLShapePartial

    editor.createShape(imageShape)
    editor.select(imageShape.id)
    createdShapeIds.push(imageShape.id)
  }

  return createdShapeIds
}
