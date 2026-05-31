import { createShapeId, type Editor, type TLShapePartial } from 'tldraw'
import { getActiveFrame, getFrameInfo, getShapesInsideFrame } from '../layout/editorLayout'
import { readMeta } from '../layout/constraints'
import type { MockupBlendMode } from '../types'

function getSelectedSingleImage(editor: Editor) {
  const selected = editor.getSelectedShapes()
  if (selected.length !== 1 || (selected[0].type !== 'image' && selected[0].type !== 'image-surface')) return null
  return selected[0]
}

export function getMockupCandidates(editor: Editor) {
  const frame = getActiveFrame(editor)
  const frameShapes = frame ? getShapesInsideFrame(editor, frame) : editor.getCurrentPageShapes()
  const images = frameShapes.filter((shape) => shape.type === 'image' || shape.type === 'image-surface')

  return {
    selectedImage: getSelectedSingleImage(editor),
    images,
  }
}

export function createMockupFromSelection(editor: Editor, blendMode: MockupBlendMode = 'multiply') {
  const frame = getActiveFrame(editor)
  if (!frame) throw new Error('请先创建或选中一个 Frame')
  const frameInfo = getFrameInfo(frame)
  const { selectedImage, images } = getMockupCandidates(editor)
  if (!selectedImage || !('assetId' in selectedImage.props) || !selectedImage.props.assetId) {
    throw new Error('请先选中一张作为贴图稿的图片')
  }

  const productImage =
    images.find(
      (shape) =>
        shape.id !== selectedImage.id &&
        'assetId' in shape.props &&
        shape.props.assetId &&
        readMeta(shape).role === 'product',
    ) ?? images.find((shape) => shape.id !== selectedImage.id && 'assetId' in shape.props && shape.props.assetId)
  if (!productImage || !('assetId' in productImage.props) || !productImage.props.assetId) {
    throw new Error('当前 Frame 内还缺少一张作为底图的商品图片')
  }

  const width = Math.min(frameInfo.width * 0.7, 420)
  const height = Math.min(frameInfo.height * 0.7, 420)
  const shape = {
    id: createShapeId(),
    type: 'mockup',
    parentId: frame.id,
    x: (frameInfo.width - width) / 2,
    y: (frameInfo.height - height) / 2,
    props: {
      w: width,
      h: height,
      sourceAssetId: selectedImage.props.assetId,
      productAssetId: productImage.props.assetId,
      maskAssetId: '',
      blendMode,
      overlayOpacity: 0.88,
      shadowStrength: 0.28,
      highlightStrength: 0.22,
      displacementStrength: 0.18,
      showProductBase: true,
      topLeftX: width * 0.16,
      topLeftY: height * 0.16,
      topRightX: width * 0.84,
      topRightY: height * 0.13,
      bottomRightX: width * 0.87,
      bottomRightY: height * 0.84,
      bottomLeftX: width * 0.13,
      bottomLeftY: height * 0.87,
      meshTopX: width * 0.5,
      meshTopY: height * 0.145,
      meshRightX: width * 0.855,
      meshRightY: height * 0.5,
      meshBottomX: width * 0.5,
      meshBottomY: height * 0.855,
      meshLeftX: width * 0.145,
      meshLeftY: height * 0.5,
      meshCenterX: width * 0.5,
      meshCenterY: height * 0.5,
    },
    meta: {
      role: 'product',
      mockupStage: 'surface-validation',
    },
  } satisfies TLShapePartial

  editor.createShape(shape)

  const textShapes = getShapesInsideFrame(editor, frame).filter((currentShape) => currentShape.type === 'text')
  if (textShapes.length > 0) {
    editor.bringToFront(textShapes)
  }

  editor.select(shape.id)
}

export function getDefaultMockupGeometry(width: number, height: number) {
  return {
    topLeftX: width * 0.16,
    topLeftY: height * 0.16,
    topRightX: width * 0.84,
    topRightY: height * 0.13,
    bottomRightX: width * 0.87,
    bottomRightY: height * 0.84,
    bottomLeftX: width * 0.13,
    bottomLeftY: height * 0.87,
    meshTopX: width * 0.5,
    meshTopY: height * 0.145,
    meshRightX: width * 0.855,
    meshRightY: height * 0.5,
    meshBottomX: width * 0.5,
    meshBottomY: height * 0.855,
    meshLeftX: width * 0.145,
    meshLeftY: height * 0.5,
    meshCenterX: width * 0.5,
    meshCenterY: height * 0.5,
  }
}

export function getSmartMockupGeometry(width: number, height: number, alignMode: 'fit' | 'stretch' | 'center' = 'fit') {
  if (alignMode === 'center') {
    return {
      topLeftX: width * 0.2,
      topLeftY: height * 0.2,
      topRightX: width * 0.8,
      topRightY: height * 0.2,
      bottomRightX: width * 0.8,
      bottomRightY: height * 0.8,
      bottomLeftX: width * 0.2,
      bottomLeftY: height * 0.8,
      meshTopX: width * 0.5,
      meshTopY: height * 0.2,
      meshRightX: width * 0.8,
      meshRightY: height * 0.5,
      meshBottomX: width * 0.5,
      meshBottomY: height * 0.8,
      meshLeftX: width * 0.2,
      meshLeftY: height * 0.5,
      meshCenterX: width * 0.5,
      meshCenterY: height * 0.5,
    }
  }
  
  if (alignMode === 'stretch') {
    return {
      topLeftX: 0,
      topLeftY: 0,
      topRightX: width,
      topRightY: 0,
      bottomRightX: width,
      bottomRightY: height,
      bottomLeftX: 0,
      bottomLeftY: height,
      meshTopX: width * 0.5,
      meshTopY: 0,
      meshRightX: width,
      meshRightY: height * 0.5,
      meshBottomX: width * 0.5,
      meshBottomY: height,
      meshLeftX: 0,
      meshLeftY: height * 0.5,
      meshCenterX: width * 0.5,
      meshCenterY: height * 0.5,
    }
  }
  
  return getDefaultMockupGeometry(width, height)
}

export function getMockupStatus(props: {
  maskAssetId?: string
  shadowStrength: number
  highlightStrength: number
  displacementStrength: number
  overlayOpacity: number
  blendMode: MockupBlendMode
  sourceAssetId: string
  productAssetId: string
}) {
  const messages: string[] = []
  if (props.sourceAssetId && props.productAssetId) messages.push('已绑定贴图稿与商品底图')
  messages.push(`当前混合模式：${props.blendMode}`)
  messages.push(`贴图透明度：${Math.round(props.overlayOpacity * 100)}%`)
  if (props.maskAssetId) messages.push('已启用 mask 裁切')
  if (props.shadowStrength > 0 || props.highlightStrength > 0) messages.push('已启用光影保留增强')
  if (props.displacementStrength > 0) messages.push('已启用轻曲面贴合')
  return messages
}

export function getMockupReadiness(props: {
  sourceAssetId: string
  productAssetId: string
  maskAssetId?: string
}) {
  const messages: string[] = []
  const ready = Boolean(props.sourceAssetId && props.productAssetId)
  if (ready) {
    messages.push('贴图稿与商品底图已就绪')
  } else {
    messages.push('尚未同时具备贴图稿与商品底图')
  }
  if (!props.maskAssetId) {
    messages.push('当前未绑定 mask，适合先验证主贴图')
  }
  return { ready, messages }
}
