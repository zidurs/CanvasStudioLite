import { renderPlaintextFromRichText, toRichText, type Editor, type TLShape, type TLShapePartial } from 'tldraw'
import type { CanvasShapeMeta, LayoutReportItem, LayoutReportSummary, LayoutTemplate, ShapeRole, TextRole } from '../types'
import { analyzeTextOnImage, findTextCandidatesOnImage } from '../typography/imageAnalysis'
import {
  applyBasicChineseLineBreaks,
  calculateAdaptiveFontSize,
  calculateLineHeight,
  getImageAwareFontSize,
  getImageAwareTextColor,
  getRecommendedCharsPerLine,
  getTextLengthHint,
  getTldrawTextStyle,
  normalizeChineseText,
} from '../typography/typography'
import { makeConstraint, readMeta, resolveConstraint, sanitizeMeta } from './constraints'

type FrameLike = TLShape & {
  type: 'frame'
  props: { w: number; h: number; name?: string }
}

type BoundsLike = { x: number; y: number; w: number; h: number }
type RectLike = { x: number; y: number; width: number; height: number }

const ROLE_ORDER: ShapeRole[] = ['title', 'subtitle', 'price', 'product', 'sellingPoint', 'badge', 'detail', 'body']
const DEFAULT_PRODUCT_CONSTRAINT = {
  xPercent: 0.08,
  yPercent: 0.08,
  widthPercent: 0.84,
  heightPercent: 0.84,
}

const ENHANCED_PRODUCT_CONSTRAINT = {
  xPercent: 0.1,
  yPercent: 0.12,
  widthPercent: 0.8,
  heightPercent: 0.76,
}

export function isFrameShape(shape: TLShape | undefined): shape is FrameLike {
  return Boolean(shape && shape.type === 'frame')
}

export function getSelectedFrame(editor: Editor) {
  const selected = editor.getSelectedShapes()
  if (selected.length !== 1 || !isFrameShape(selected[0])) return null
  return selected[0]
}

export function requireActiveFrame(editor: Editor) {
  const frame = getActiveFrame(editor)
  if (!frame) throw new Error('请先创建或选中一个 Frame')
  return frame
}

export function getAllFrames(editor: Editor) {
  return editor.getCurrentPageShapes().filter(isFrameShape)
}

export function getActiveFrame(editor: Editor) {
  const selectedFrame = getSelectedFrame(editor)
  if (selectedFrame) return selectedFrame

  const selectedShapes = editor.getSelectedShapes()
  if (selectedShapes.length === 1) {
    const selectedBounds = toBounds(editor.getShapePageBounds(selectedShapes[0]))
    if (selectedBounds) {
      const centerX = selectedBounds.x + selectedBounds.width / 2
      const centerY = selectedBounds.y + selectedBounds.height / 2
      const containingFrame = getAllFrames(editor).find((frame) => {
        const frameInfo = getFrameInfo(frame)
        return (
          centerX >= frameInfo.x &&
          centerX <= frameInfo.x + frameInfo.width &&
          centerY >= frameInfo.y &&
          centerY <= frameInfo.y + frameInfo.height
        )
      })

      if (containingFrame) return containingFrame
    }
  }

  const frames = getAllFrames(editor)
  if (frames.length === 1) return frames[0]
  return null
}

export function getFrameInfo(frame: FrameLike) {
  return {
    id: frame.id,
    x: frame.x,
    y: frame.y,
    width: frame.props.w,
    height: frame.props.h,
    name: frame.props.name || 'Frame',
  }
}

export function renameActiveFrame(editor: Editor, name: string) {
  const frame = requireActiveFrame(editor)
  const nextName = name.trim()
  if (!nextName) throw new Error('Frame 名称不能为空')

  editor.updateShape({
    id: frame.id,
    type: 'frame',
    props: {
      ...frame.props,
      name: nextName,
    },
  } satisfies TLShapePartial)
}

export function setActiveFramePreset(
  editor: Editor,
  preset: { id: string; name: string; width: number; height: number; platform: string },
): { previousPlatform: string | null; nextPlatform: string } {
  const frame = requireActiveFrame(editor)
  const previousPlatform =
    typeof frame.meta === 'object' && frame.meta && 'platform' in frame.meta && typeof frame.meta.platform === 'string'
      ? frame.meta.platform
      : null
  editor.updateShape({
    id: frame.id,
    type: 'frame',
    props: {
      ...frame.props,
      name: preset.name,
      w: preset.width,
      h: preset.height,
    },
    meta: sanitizeMeta({
      ...(typeof frame.meta === 'object' && frame.meta ? frame.meta : {}),
      presetId: preset.id,
      platform: preset.platform,
    }),
  } satisfies TLShapePartial)

  resizeActiveFrame(editor, preset.width, preset.height)
  return {
    previousPlatform,
    nextPlatform: preset.platform,
  }
}

export function duplicateActiveFrame(editor: Editor) {
  const frame = requireActiveFrame(editor)
  const shapes = [frame, ...getShapesInsideFrame(editor, frame)]
  const ids = shapes.map((shape) => shape.id)
  editor.duplicateShapes(ids, { x: frame.props.w + 80, y: 0 })
}

export function duplicateAndAdaptActiveFrame(
  editor: Editor,
  preset: { id: string; name: string; width: number; height: number; platform: string },
) {
  duplicateActiveFrame(editor)
  const frames = getAllFrames(editor)
  const adaptedFrame = [...frames].sort((a, b) => b.x - a.x)[0]
  editor.select(adaptedFrame.id)
  return setActiveFramePreset(editor, preset)
}

export function deleteActiveFrame(editor: Editor) {
  const frame = requireActiveFrame(editor)
  const ids = [frame.id, ...getShapesInsideFrame(editor, frame).map((shape) => shape.id)]
  editor.deleteShapes(ids)
}

function toBounds(bounds: BoundsLike | null | undefined) {
  if (!bounds) return null
  return {
    x: bounds.x,
    y: bounds.y,
    width: bounds.w,
    height: bounds.h,
  }
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

function overlaps(a: RectLike, b: RectLike) {
  return !(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y)
}

function clampRectToBounds(rect: RectLike, bounds: RectLike) {
  return {
    x: clamp(rect.x, bounds.x, bounds.x + Math.max(0, bounds.width - rect.width)),
    y: clamp(rect.y, bounds.y, bounds.y + Math.max(0, bounds.height - rect.height)),
    width: Math.min(rect.width, bounds.width),
    height: Math.min(rect.height, bounds.height),
  }
}

function resolveShapePosition(shape: TLShape, frame: FrameLike, box: { x: number; y: number }) {
  if (shape.parentId === frame.id) {
    return {
      x: Math.round(box.x - frame.x),
      y: Math.round(box.y - frame.y),
    }
  }

  return {
    x: box.x,
    y: box.y,
  }
}

function fitImageBox(
  editor: Editor,
  shape: TLShape,
  targetBox: { x: number; y: number; width: number; height: number },
) {
  if ((shape.type !== 'image' && shape.type !== 'image-surface') || !('assetId' in shape.props) || !shape.props.assetId) {
    return targetBox
  }

  const asset = editor.getAsset(shape.props.assetId as Parameters<Editor['getAsset']>[0])
  const sourceWidth =
    asset?.props && 'w' in asset.props && typeof asset.props.w === 'number' ? asset.props.w : targetBox.width
  const sourceHeight =
    asset?.props && 'h' in asset.props && typeof asset.props.h === 'number' ? asset.props.h : targetBox.height

  const scale = Math.min(targetBox.width / sourceWidth, targetBox.height / sourceHeight)
  const width = Math.max(1, Math.round(sourceWidth * scale))
  const height = Math.max(1, Math.round(sourceHeight * scale))

  return {
    x: Math.round(targetBox.x + (targetBox.width - width) / 2),
    y: Math.round(targetBox.y + (targetBox.height - height) / 2),
    width,
    height,
  }
}

function remapCandidateRect(sourceImageBounds: RectLike, targetImageBounds: RectLike, candidateRect: RectLike) {
  const xPercent = (candidateRect.x - sourceImageBounds.x) / Math.max(1, sourceImageBounds.width)
  const yPercent = (candidateRect.y - sourceImageBounds.y) / Math.max(1, sourceImageBounds.height)
  const widthPercent = candidateRect.width / Math.max(1, sourceImageBounds.width)
  const heightPercent = candidateRect.height / Math.max(1, sourceImageBounds.height)

  return {
    x: targetImageBounds.x + targetImageBounds.width * xPercent,
    y: targetImageBounds.y + targetImageBounds.height * yPercent,
    width: targetImageBounds.width * widthPercent,
    height: targetImageBounds.height * heightPercent,
  }
}

function rectToConstraint(frameInfo: ReturnType<typeof getFrameInfo>, rect: RectLike) {
  return makeConstraint(frameInfo, rect)
}

export function getShapesInsideFrame(editor: Editor, frame: FrameLike) {
  const frameInfo = getFrameInfo(frame)
  const shapes = editor.getCurrentPageShapes().filter((shape) => shape.id !== frame.id)

  return shapes.filter((shape) => {
    const bounds = toBounds(editor.getShapePageBounds(shape))
    if (!bounds) return false
    return overlaps(bounds, {
      x: frameInfo.x,
      y: frameInfo.y,
      width: frameInfo.width,
      height: frameInfo.height,
    })
  })
}

export function canAutoLayout(editor: Editor) {
  const frame = getActiveFrame(editor)
  if (!frame) return false

  const shapes = getShapesInsideFrame(editor, frame)
  const hasImage = shapes.some((shape) => shape.type === 'image' || shape.type === 'image-surface' || readMeta(shape).role === 'product')
  const hasText = shapes.some((shape) => shape.type === 'text' || readMeta(shape).textRole)
  return hasImage && hasText
}

export function getLayoutStatus(editor: Editor) {
  const frame = getActiveFrame(editor)
  if (!frame) {
    return {
      hasFrame: false,
      canLayout: false,
      hasLockedText: false,
      hasLowConfidenceText: false,
      hasUnlockedText: false,
      completenessHints: [] as string[],
      textHints: [] as string[],
      layoutSummary: [] as string[],
      framePlatform: null as string | null,
    }
  }

  const shapes = getShapesInsideFrame(editor, frame)
  const textShapes = shapes.filter((shape) => shape.type === 'text')
  const hasProduct = shapes.some((shape) => shape.type === 'image' || shape.type === 'image-surface' || readMeta(shape).role === 'product')
  const hasTitle = textShapes.some((shape) => {
    const meta = readMeta(shape)
    return meta.role === 'title' || meta.textRole === 'title'
  })
  const hasSubtitle = textShapes.some((shape) => {
    const meta = readMeta(shape)
    return meta.role === 'subtitle' || meta.textRole === 'subtitle'
  })
  const hasSelling = textShapes.some((shape) => {
    const meta = readMeta(shape)
    return meta.role === 'sellingPoint' || meta.role === 'badge' || meta.textRole === 'selling'
  })
  const textHints = textShapes
    .map((shape) => {
      const meta = readMeta(shape)
      const role = inferTextRole(inferRole(shape), meta)
      return getTextLengthHint(role, extractText(editor, shape))
    })
    .filter((value): value is string => Boolean(value))
  const autoPlacedCount = textShapes.filter((shape) => Boolean(readMeta(shape).autoPlaced)).length
  const lockedCount = textShapes.filter((shape) => Boolean(readMeta(shape).layoutLocked)).length
  const fallbackCount = textShapes.filter(
    (shape) => Boolean(readMeta(shape).fallbackReason && readMeta(shape).fallbackReason !== 'locked'),
  ).length
  const lowConfidenceCount = textShapes.filter((shape) => (readMeta(shape).layoutConfidence ?? 1) < 0.42).length
  const completenessHints = [
    !hasProduct ? '当前 Frame 缺少商品主图' : null,
    !hasTitle ? '建议补充主标题以提升模板匹配和自动排版效果' : null,
    !hasSelling ? '建议补充卖点或标签，便于生成完整电商版式' : null,
    !hasSubtitle && textShapes.length >= 3 ? '当前未设置副标题，三段以上文案时建议明确层级' : null,
  ].filter((value): value is string => Boolean(value))

  return {
    hasFrame: true,
    canLayout: canAutoLayout(editor),
    hasLockedText: textShapes.some((shape) => Boolean(readMeta(shape).layoutLocked)),
    hasLowConfidenceText: textShapes.some((shape) => (readMeta(shape).layoutConfidence ?? 1) < 0.42),
    hasUnlockedText: textShapes.some((shape) => !readMeta(shape).layoutLocked),
    completenessHints,
    textHints,
    layoutSummary: [
      autoPlacedCount > 0 ? `${autoPlacedCount} 段文案来自自动排版` : '当前文案尚未自动排版',
      fallbackCount > 0 ? `${fallbackCount} 段文案使用了图内安全区回退` : '当前未触发安全区回退',
      lockedCount > 0 ? `${lockedCount} 段文案已被用户确认` : '当前没有已确认文案',
      lowConfidenceCount > 0 ? `${lowConfidenceCount} 段文案置信度偏低` : '当前没有低置信度文案',
    ],
    framePlatform:
      typeof frame.meta === 'object' &&
      frame.meta &&
      'platform' in frame.meta &&
      typeof frame.meta.platform === 'string'
        ? frame.meta.platform
        : null,
  }
}

function inferRole(shape: TLShape): ShapeRole {
  const meta = readMeta(shape)
  if (meta.role) return meta.role
  if (shape.type === 'image' || shape.type === 'image-surface') return 'product'
  if (shape.type === 'text') return 'sellingPoint'
  return 'body'
}

function inferTextRole(role: ShapeRole, meta: CanvasShapeMeta): TextRole {
  if (meta.textRole) return meta.textRole
  if (role === 'title') return 'title'
  if (role === 'subtitle') return 'subtitle'
  if (role === 'price') return 'price'
  if (role === 'detail') return 'detail'
  if (role === 'sellingPoint' || role === 'badge') return 'selling'
  return 'body'
}

function sortLayoutShapes(shapes: TLShape[]) {
  return [...shapes].sort((a, b) => {
    const roleA = inferRole(a)
    const roleB = inferRole(b)
    return ROLE_ORDER.indexOf(roleA) - ROLE_ORDER.indexOf(roleB)
  })
}

function getConstrainedShapesForFrame(editor: Editor, frame: FrameLike) {
  return getShapesInsideFrame(editor, frame).filter((shape) => Boolean(readMeta(shape).constraint))
}

function countChars(text: string) {
  return Array.from(normalizeChineseText(text)).length
}

function getProductConstraint(template: LayoutTemplate) {
  const templateConstraint = template.slots.find((slot) => slot.role === 'product')?.constraint
  if (templateConstraint) return templateConstraint
  
  const targetWidth = template.targetFrameSize?.width ?? 800
  const targetHeight = template.targetFrameSize?.height ?? 800
  
  if (targetWidth <= 900 && targetHeight <= 900) {
    return ENHANCED_PRODUCT_CONSTRAINT
  }
  
  return DEFAULT_PRODUCT_CONSTRAINT
}

function getTextSlots(template: LayoutTemplate) {
  return template.slots.filter((slot) => slot.role !== 'product')
}

function findMatchingTextShape(
  textShapes: TLShape[],
  usedIds: Set<string>,
  slot: LayoutTemplate['slots'][number],
) {
  const exactMatch = textShapes.find((shape) => {
    if (usedIds.has(shape.id)) return false
    const meta = readMeta(shape)
    return meta.role === slot.role || meta.textRole === slot.textRole
  })
  if (exactMatch) return exactMatch

  const roleMatch = textShapes.find((shape) => !usedIds.has(shape.id) && inferRole(shape) === slot.role)
  if (roleMatch) return roleMatch

  return textShapes.find((shape) => !usedIds.has(shape.id)) ?? null
}

function buildTextBoundsFromCandidate(candidate: RectLike, imageBox: RectLike, role: ShapeRole) {
  const widthRatio =
    role === 'title'
      ? 0.72
      : role === 'subtitle'
        ? 0.6
        : role === 'price'
          ? 0.42
          : role === 'badge'
            ? 0.34
            : role === 'detail' || role === 'body'
              ? 0.56
              : 0.44
  const heightRatio =
    role === 'title'
      ? 0.18
      : role === 'subtitle'
        ? 0.13
        : role === 'price'
          ? 0.1
          : role === 'badge'
            ? 0.08
            : role === 'detail' || role === 'body'
              ? 0.16
              : 0.1

  const width = Math.max(80, Math.min(imageBox.width * widthRatio, imageBox.width * 0.86))
  const height = Math.max(24, Math.min(imageBox.height * heightRatio, imageBox.height * 0.24))
  const bounds = {
    x: candidate.x,
    y: candidate.y,
    width,
    height,
  }

  return clampRectToBounds(bounds, {
    x: imageBox.x + imageBox.width * 0.06,
    y: imageBox.y + imageBox.height * 0.05,
    width: imageBox.width * 0.88,
    height: imageBox.height * 0.9,
  })
}

function getFallbackTextBoundsInImage(imageBox: RectLike, role: ShapeRole, index: number) {
  const fallbackLayouts: Record<ShapeRole, { yPercent: number; widthPercent: number; heightPercent: number; align: string }> = {
    title: { yPercent: 0.06, widthPercent: 0.8, heightPercent: 0.14, align: 'center' },
    subtitle: { yPercent: 0.22, widthPercent: 0.72, heightPercent: 0.1, align: 'center' },
    sellingPoint: { yPercent: 0.74, widthPercent: 0.76, heightPercent: 0.12, align: 'center' },
    badge: { yPercent: 0.88, widthPercent: 0.28, heightPercent: 0.08, align: 'center' },
    price: { yPercent: 0.6, widthPercent: 0.32, heightPercent: 0.08, align: 'center' },
    detail: { yPercent: 0.78, widthPercent: 0.8, heightPercent: 0.14, align: 'left' },
    product: { yPercent: 0.3, widthPercent: 0.6, heightPercent: 0.5, align: 'center' },
    body: { yPercent: 0.5 + index * 0.12, widthPercent: 0.6, heightPercent: 0.1, align: 'left' },
  }

  const layout = fallbackLayouts[role] || fallbackLayouts.body
  const yOffset = index > 0 ? index * 0.1 : 0
  const xAlign = layout.align === 'center' ? (imageBox.width - imageBox.width * layout.widthPercent) / 2 : imageBox.width * 0.1

  return clampRectToBounds(
    {
      x: imageBox.x + xAlign,
      y: imageBox.y + imageBox.height * (layout.yPercent + yOffset),
      width: imageBox.width * layout.widthPercent,
      height: imageBox.height * layout.heightPercent,
    },
    {
      x: imageBox.x + imageBox.width * 0.04,
      y: imageBox.y + imageBox.height * 0.03,
      width: imageBox.width * 0.92,
      height: imageBox.height * 0.94,
    },
  )
}

function getSafeImageBox(imageBox: RectLike, safeMarginPercent: number) {
  return {
    x: imageBox.x + imageBox.width * safeMarginPercent,
    y: imageBox.y + imageBox.height * safeMarginPercent,
    width: imageBox.width * (1 - safeMarginPercent * 2),
    height: imageBox.height * (1 - safeMarginPercent * 2),
  }
}

function extractText(editor: Editor, shape: TLShape) {
  if (shape.type !== 'text') return ''
  return normalizeChineseText(renderPlaintextFromRichText(editor, shape.props.richText))
}

function applyTypographyToText(role: TextRole, text: string, bounds: RectLike, frameInfo: ReturnType<typeof getFrameInfo>, template: LayoutTemplate) {
  const adaptiveSize = calculateAdaptiveFontSize(role, text, frameInfo.width, frameInfo.height, bounds.width, bounds.height, template)
  const charsPerLine = getRecommendedCharsPerLine(role, bounds.width, adaptiveSize)
  const nextText = applyBasicChineseLineBreaks(text, charsPerLine)
  const lineCount = Math.max(1, nextText.split('\n').length)
  const lineHeight = calculateLineHeight(adaptiveSize)
  const maxHeight = Math.max(24, bounds.height)
  const shrinkFactor = lineCount * lineHeight > maxHeight ? maxHeight / (lineCount * lineHeight) : 1
  const fontSize = getImageAwareFontSize(Math.round(adaptiveSize * shrinkFactor), null)

  return {
    text: nextText,
    fontSize,
    lineCount,
    lineHeight: calculateLineHeight(fontSize),
    hint: getTextLengthHint(role, nextText),
  }
}

function resolveTextAlign(meta: CanvasShapeMeta) {
  return meta.textAlign ?? 'middle'
}

function resolveTextAutoSize(meta: CanvasShapeMeta) {
  return meta.autoSize ?? false
}

function resolveTextColor(meta: CanvasShapeMeta, analysis: CanvasShapeMeta['imageAnalysis']) {
  return meta.textColor ?? getImageAwareTextColor(analysis ?? null)
}

function resolveTextFont(meta: CanvasShapeMeta) {
  return meta.textFont ?? 'sans'
}

function shouldUseFallbackCandidate(confidence: number | undefined) {
  return typeof confidence === 'number' && confidence < 0.42
}

function getTemplateSafeMargin(template: LayoutTemplate) {
  return template.layout?.safeMarginPercent ?? 0.06
}

export function updateShapeMeta(editor: Editor, shape: TLShape, nextMeta: CanvasShapeMeta) {
  const update = {
    id: shape.id,
    type: shape.type,
    meta: sanitizeMeta({
      ...readMeta(shape),
      ...nextMeta,
    }),
  } satisfies TLShapePartial

  editor.updateShape(update)
}

export async function applyTemplateLayout(editor: Editor, template: LayoutTemplate) {
  const frame = getActiveFrame(editor)
  if (!frame) throw new Error('请先创建或选中一个 Frame')

  const frameInfo = getFrameInfo(frame)
  const shapes = sortLayoutShapes(getShapesInsideFrame(editor, frame)).filter((shape) => {
    const role = inferRole(shape)
    return role === 'product' || shape.type === 'text'
  })

  if (shapes.length === 0) throw new Error('Frame 内没有可排版的图片或文字')

  const primaryImage = shapes.find((shape) => inferRole(shape) === 'product' && (shape.type === 'image' || shape.type === 'image-surface'))
  const textShapes = shapes.filter((shape) => shape.type === 'text')
  if (!primaryImage) throw new Error('Frame 内缺少商品图，暂时无法执行图内排版')

  const sourceImageBounds = toBounds(editor.getShapePageBounds(primaryImage))
  const imageBox = fitImageBox(editor, primaryImage, resolveConstraint(frameInfo, getProductConstraint(template)))
  const safeImageBox = getSafeImageBox(imageBox, getTemplateSafeMargin(template))
  const nextImagePosition = resolveShapePosition(primaryImage, frame, imageBox)

  editor.updateShape({
    id: primaryImage.id,
    type: 'image',
    x: nextImagePosition.x,
    y: nextImagePosition.y,
    props: { w: Math.max(1, imageBox.width), h: Math.max(1, imageBox.height) },
    meta: sanitizeMeta({
      ...readMeta(primaryImage),
      role: 'product',
      constraint: makeConstraint(frameInfo, imageBox),
      autoPlaced: true,
    }),
  } satisfies TLShapePartial)

  const textSlots = getTextSlots(template)
  const rawCandidates = await findTextCandidatesOnImage(editor, primaryImage)
  const availableCandidates = rawCandidates.map((candidate) => ({
    ...candidate,
    rect: sourceImageBounds ? remapCandidateRect(sourceImageBounds, imageBox, candidate.rect) : candidate.rect,
  }))
  const occupiedRects: RectLike[] = []
  const usedShapeIds = new Set<string>()

  for (const [index, slot] of textSlots.entries()) {
    const matching = findMatchingTextShape(textShapes, usedShapeIds, slot)
    if (!matching) continue
    usedShapeIds.add(matching.id)
    if (readMeta(matching).layoutLocked) continue

    const role = slot?.role ?? inferRole(matching)
    const currentMeta = readMeta(matching)
    const nextMeta: CanvasShapeMeta = {
      role,
      textRole: slot?.textRole,
      textAlign: resolveTextAlign(currentMeta),
      autoSize: resolveTextAutoSize(currentMeta),
    }
    const textRole = inferTextRole(role, nextMeta)
    const candidate = availableCandidates.find((item) => {
      const candidateBounds = buildTextBoundsFromCandidate(item.rect, imageBox, role)
      return !occupiedRects.some((rect) => overlaps(rect, candidateBounds))
    }) ?? null
    const shouldFallback = !candidate || shouldUseFallbackCandidate(candidate.confidence)
    const textBounds = shouldFallback
      ? getFallbackTextBoundsInImage(safeImageBox, role, index)
      : buildTextBoundsFromCandidate(candidate.rect, imageBox, role)
    const analysis = await analyzeTextOnImage(editor, primaryImage, textBounds)
    const sourceText = extractText(editor, matching) || '输入文案'
    const textLayout = applyTypographyToText(textRole, sourceText, textBounds, frameInfo, template)
    const fontSize = typeof currentMeta.manualFontSize === 'number'
      ? currentMeta.manualFontSize
      : getImageAwareFontSize(textLayout.fontSize, analysis)
    const textStyle = getTldrawTextStyle(fontSize)
    const nextPosition = resolveShapePosition(matching, frame, textBounds)
    occupiedRects.push(textBounds)

    editor.updateShape({
      id: matching.id,
      type: 'text',
      x: nextPosition.x,
      y: nextPosition.y,
      props: {
        w: Math.max(40, textBounds.width),
        autoSize: resolveTextAutoSize(currentMeta),
        size: textStyle.size,
        scale: textStyle.scale,
        textAlign: resolveTextAlign(currentMeta),
        color: resolveTextColor(currentMeta, analysis),
        font: resolveTextFont(currentMeta),
        richText: toRichText(textLayout.text),
      },
      meta: sanitizeMeta({
        ...readMeta(matching),
        ...nextMeta,
        constraint: makeConstraint(frameInfo, textBounds),
        fontSize,
        imageAnalysis: analysis,
        layoutConfidence: candidate?.confidence ?? 0.2,
        candidateRect: candidate ? rectToConstraint(frameInfo, textBounds) : undefined,
        fallbackReason: shouldFallback ? (candidate ? 'low-confidence' : 'no-candidate') : undefined,
        autoPlaced: true,
        layoutLocked: false,
      }),
    } satisfies TLShapePartial)
  }

  const remainingShapes = textShapes.filter((shape) => !usedShapeIds.has(shape.id) && !readMeta(shape).layoutLocked)
  for (const [index, matching] of remainingShapes.entries()) {
    const role = inferRole(matching)
    const meta = readMeta(matching)
    const textRole = inferTextRole(role, meta)
    const fallbackBounds = getFallbackTextBoundsInImage(safeImageBox, role, index + textSlots.length)
    const analysis = await analyzeTextOnImage(editor, primaryImage, fallbackBounds)
    const sourceText = extractText(editor, matching) || '输入文案'
    const textLayout = applyTypographyToText(textRole, sourceText, fallbackBounds, frameInfo, template)
    const fontSize = typeof meta.manualFontSize === 'number' ? meta.manualFontSize : getImageAwareFontSize(textLayout.fontSize, analysis)
    const textStyle = getTldrawTextStyle(fontSize)
    const nextPosition = resolveShapePosition(matching, frame, fallbackBounds)

    editor.updateShape({
      id: matching.id,
      type: 'text',
      x: nextPosition.x,
      y: nextPosition.y,
      props: {
        w: Math.max(40, fallbackBounds.width),
        autoSize: resolveTextAutoSize(meta),
        size: textStyle.size,
        scale: textStyle.scale,
        textAlign: resolveTextAlign(meta),
        color: resolveTextColor(meta, analysis),
        font: resolveTextFont(meta),
        richText: toRichText(textLayout.text),
      },
      meta: sanitizeMeta({
        ...meta,
        constraint: makeConstraint(frameInfo, fallbackBounds),
        fontSize,
        imageAnalysis: analysis,
        layoutConfidence: 0.18,
        fallbackReason: 'no-candidate',
        autoPlaced: true,
        layoutLocked: false,
      }),
    } satisfies TLShapePartial)
  }

  const nextTextShapes = getShapesInsideFrame(editor, frame).filter((shape) => shape.type === 'text')
  if (nextTextShapes.length > 0) {
    editor.bringToFront(nextTextShapes)
  }
}

export function refreshConstraints(editor: Editor, markAsLocked = true) {
  const frame = getActiveFrame(editor)
  if (!frame) throw new Error('请先创建或选中一个 Frame')

  const frameInfo = getFrameInfo(frame)
  getShapesInsideFrame(editor, frame).forEach((shape) => {
    const bounds = toBounds(editor.getShapePageBounds(shape))
    if (!bounds) return
    const role = inferRole(shape)
    const textRole = inferTextRole(role, readMeta(shape))
    updateShapeMeta(editor, shape, {
      role,
      textRole: shape.type === 'text' ? textRole : undefined,
      constraint: makeConstraint(frameInfo, bounds),
      autoPlaced: shape.type === 'text' ? false : readMeta(shape).autoPlaced,
      fallbackReason: shape.type === 'text' && markAsLocked ? 'locked' : readMeta(shape).fallbackReason,
      layoutLocked: shape.type === 'text' ? markAsLocked : readMeta(shape).layoutLocked,
    })
  })
}

export function resizeActiveFrame(editor: Editor, width: number, height: number) {
  const frame = getActiveFrame(editor)
  if (!frame) throw new Error('请先创建或选中一个 Frame')

  const frameInfo = getFrameInfo(frame)
  editor.updateShape({
    id: frame.id,
    type: frame.type,
    props: {
      ...frame.props,
      w: width,
      h: height,
    },
  } satisfies TLShapePartial)

  const nextFrameInfo = {
    ...frameInfo,
    width,
    height,
  }

  const constrainedShapes = getConstrainedShapesForFrame(editor, frame)
  for (const shape of constrainedShapes) {
    const meta = readMeta(shape)
    if (!meta.constraint) continue

    const nextBox = shape.type === 'image' ? fitImageBox(editor, shape, resolveConstraint(nextFrameInfo, meta.constraint)) : resolveConstraint(nextFrameInfo, meta.constraint)
    const nextPosition = resolveShapePosition(shape, frame, nextBox)

    if (shape.type === 'text') {
      const role = inferRole(shape)
      const textRole = inferTextRole(role, meta)
      const sourceText = extractText(editor, shape) || '输入文案'
      const textLayout = applyTypographyToText(textRole, sourceText, nextBox, nextFrameInfo, {
        id: 'runtime',
        name: 'runtime',
        targetFrameSize: { width, height },
        layout: { type: 'hero', grid: 12, safeMarginPercent: 0.06 },
        slots: [],
      })
      const fontSize =
        typeof meta.manualFontSize === 'number'
          ? meta.manualFontSize
          : getImageAwareFontSize(textLayout.fontSize, meta.imageAnalysis ?? null)
      const textStyle = getTldrawTextStyle(fontSize)
      editor.updateShape({
        id: shape.id,
        type: 'text',
        x: nextPosition.x,
        y: nextPosition.y,
        props: {
          w: Math.max(40, nextBox.width),
          autoSize: resolveTextAutoSize(meta),
          size: textStyle.size,
          scale: textStyle.scale,
          textAlign: resolveTextAlign(meta),
          color: resolveTextColor(meta, meta.imageAnalysis ?? null),
          font: resolveTextFont(meta),
          richText: toRichText(textLayout.text),
        },
      } satisfies TLShapePartial)
      continue
    }

    if (shape.type === 'image') {
      editor.updateShape({
        id: shape.id,
        type: 'image',
        x: nextPosition.x,
        y: nextPosition.y,
        props: {
          ...shape.props,
          w: Math.max(1, nextBox.width),
          h: Math.max(1, nextBox.height),
        },
      } satisfies TLShapePartial)
      continue
    }

    if (shape.type === 'image-surface') {
      editor.updateShape({
        id: shape.id,
        type: 'image-surface',
        x: nextPosition.x,
        y: nextPosition.y,
        props: {
          ...shape.props,
          w: Math.max(1, nextBox.width),
          h: Math.max(1, nextBox.height),
        },
      } satisfies TLShapePartial)
    }
  }
}

export function enhanceProductImageCoverage(editor: Editor, targetCoveragePercent: number = 0.72) {
  const frame = getActiveFrame(editor)
  if (!frame) throw new Error('请先创建或选中一个 Frame')

  const frameInfo = getFrameInfo(frame)
  const shapes = getShapesInsideFrame(editor, frame)
  const productShape = shapes.find(
    (shape) => shape.type === 'image' || shape.type === 'image-surface' || readMeta(shape).role === 'product',
  )

  if (!productShape) throw new Error('当前 Frame 内没有商品图')

  const targetWidth = Math.round(frameInfo.width * targetCoveragePercent)
  const targetHeight = Math.round(frameInfo.height * targetCoveragePercent)

  const currentBounds = toBounds(editor.getShapePageBounds(productShape))
  if (!currentBounds) throw new Error('无法获取商品图尺寸')

  const aspectRatio = currentBounds.width / Math.max(1, currentBounds.height)
  let newWidth = targetWidth
  let newHeight = Math.round(newWidth / Math.max(0.1, aspectRatio))

  if (newHeight > targetHeight) {
    newHeight = targetHeight
    newWidth = Math.round(newHeight * aspectRatio)
  }

  const newX = Math.round(frameInfo.x + (frameInfo.width - newWidth) / 2)
  const newY = Math.round(frameInfo.y + (frameInfo.height - newHeight) / 2)

  if (productShape.type === 'image') {
    editor.updateShape({
      id: productShape.id,
      type: 'image',
      x: newX,
      y: newY,
      props: {
        ...productShape.props,
        w: Math.max(1, newWidth),
        h: Math.max(1, newHeight),
      },
      meta: sanitizeMeta({
        ...readMeta(productShape),
        role: 'product',
        constraint: makeConstraint(frameInfo, { x: newX, y: newY, width: newWidth, height: newHeight }),
        autoPlaced: true,
      }),
    } satisfies TLShapePartial)
  } else if (productShape.type === 'image-surface') {
    editor.updateShape({
      id: productShape.id,
      type: 'image-surface',
      x: newX,
      y: newY,
      props: {
        ...productShape.props,
        w: Math.max(1, newWidth),
        h: Math.max(1, newHeight),
      },
      meta: sanitizeMeta({
        ...readMeta(productShape),
        role: 'product',
        constraint: makeConstraint(frameInfo, { x: newX, y: newY, width: newWidth, height: newHeight }),
        autoPlaced: true,
      }),
    } satisfies TLShapePartial)
  }
}

export function getExportReadiness(editor: Editor) {
  const status = getLayoutStatus(editor)
  if (!status.hasFrame) {
    return {
      ready: false,
      level: 'block' as const,
      messages: ['请先选中一个 Frame'],
      blockers: ['未找到可导出的 Frame'],
      warnings: [] as string[],
      checklist: [] as string[],
    }
  }

  const blockers: string[] = []
  const warnings: string[] = []
  const checklist: string[] = []

  if (!status.canLayout) {
    blockers.push('当前 Frame 缺少图片或文字，暂时无法形成完整商品图版式')
  }

  if (status.hasLowConfidenceText) warnings.push('存在低置信度文案位置，建议先手动确认')
  if (status.hasUnlockedText) warnings.push('存在未确认文案位置，导出前建议点击“确认布局”')
  if (status.textHints.length > 0) warnings.push('当前仍有文案长度提示，可能影响最终画面')

  checklist.push(status.hasLockedText ? '已存在用户确认过的文案布局' : '当前还没有确认过文案布局')
  checklist.push(status.hasLowConfidenceText ? '仍有图内落点需要人工复核' : '当前图内落点稳定')
  checklist.push(status.textHints.length > 0 ? '仍有文案长度建议待处理' : '当前文案长度无明显冲突')

  const messages = [...blockers, ...warnings]
  const level: 'block' | 'warn' | 'good' = blockers.length > 0 ? 'block' : warnings.length > 0 ? 'warn' : 'good'

  return {
    ready: blockers.length === 0,
    level,
    messages: messages.length > 0 ? messages : ['当前 Frame 已准备好导出'],
    blockers,
    warnings,
    checklist,
  }
}

export function getLayoutReport(editor: Editor): LayoutReportSummary {
  const frame = getActiveFrame(editor)
  if (!frame) {
    return {
      frameLabel: '',
      platform: '',
      imageCoverage: '',
      items: [] as LayoutReportItem[],
      suggestions: ['请先创建或选中一个 Frame'],
      platformNotes: [],
    }
  }

  const frameInfo = getFrameInfo(frame)
  const shapes = getShapesInsideFrame(editor, frame)
  const productShape = shapes.find((shape) => shape.type === 'image' || shape.type === 'image-surface' || readMeta(shape).role === 'product')
  const productBounds = productShape ? toBounds(editor.getShapePageBounds(productShape)) : null
  const imageCoverage = productBounds
    ? `${Math.round((productBounds.width / frameInfo.width) * 100)}% × ${Math.round((productBounds.height / frameInfo.height) * 100)}%`
    : '未设置商品图'

  const items = shapes
    .filter((shape) => shape.type === 'text')
    .map((shape, index) => {
      const meta = readMeta(shape)
      const role = inferRole(shape)
      const textRole = inferTextRole(role, meta)
      const text = extractText(editor, shape)
      const notes: string[] = []
      const lengthHint = getTextLengthHint(textRole, text)
      if (lengthHint) notes.push(lengthHint)
      if (meta.fallbackReason === 'low-confidence') notes.push('图内落点置信度偏低，建议人工微调')
      if (meta.fallbackReason === 'no-candidate') notes.push('候选区不足，已回退到图内安全区')
      if (!meta.layoutLocked) notes.push('当前位置尚未确认')

      return {
        id: shape.id,
        label: `${index + 1}. ${role}`,
        role,
        textRole,
        fontSize: typeof meta.fontSize === 'number' ? meta.fontSize : undefined,
        charCount: countChars(text),
        widthPercent: meta.constraint ? Math.round(meta.constraint.widthPercent * 100) : undefined,
        heightPercent: meta.constraint ? Math.round(meta.constraint.heightPercent * 100) : undefined,
        notes,
      } satisfies LayoutReportItem
    })

  const productCoverageRatio = productBounds ? productBounds.height / frameInfo.height : 0
  const platformNotes = [
    frameInfo.width < 800 ? '当前平台宽度较窄，标题建议控制在 12 字以内' : null,
    frameInfo.height >= 1440 ? '当前平台为长图/竖图，建议保留更强的上下信息层级' : null,
    productCoverageRatio < 0.4 ? '商品图占比偏小，建议点击"一键放大商品图"提升到 70%+' : null,
    productCoverageRatio > 0.82 ? '商品图占比已较大，建议适当留白' : null,
    productBounds && productBounds.width / frameInfo.width > 0.88 ? '商品图横向占比偏大，可能压缩文案可读区域' : null,
  ].filter((value): value is string => Boolean(value))

  const suggestions = [
    ...items.flatMap((item) => item.notes),
    !productShape ? '缺少商品图，无法形成完整商品图版式' : null,
    ...platformNotes,
  ].filter((value, index, array): value is string => Boolean(value) && array.indexOf(value) === index)

  return {
    frameLabel: `${frameInfo.name} · ${frameInfo.width}×${frameInfo.height}`,
    platform:
      typeof frame.meta === 'object' && frame.meta && 'platform' in frame.meta && typeof frame.meta.platform === 'string'
        ? frame.meta.platform
        : '未标记平台',
    imageCoverage,
    items,
    suggestions: suggestions.length > 0 ? suggestions : ['当前排版未发现明显冲突'],
    platformNotes,
  }
}
