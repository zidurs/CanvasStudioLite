import { Box, type Editor } from 'tldraw'
import { getActiveFrame, getFrameInfo } from '../layout/editorLayout'

const MAX_EXPORT_SIZE = 8192

export type ExportFormat = 'png' | 'jpeg'

export type ExportOptions = {
  format: ExportFormat
  quality?: number
  background: boolean
  pixelRatio?: number
}

export type ExportPreview = {
  url: string
  width: number
  height: number
}

export type ExportResult = {
  fileName: string
  width: number
  height: number
  bytes: number
}

function sanitizeFileName(name: string) {
  const cleaned = name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim().slice(0, 100)
  return cleaned || 'frame'
}

function getFrameExportContext(editor: Editor) {
  const frame = getActiveFrame(editor)
  if (!frame) throw new Error('请先选中一个 Frame')
  if (frame.props.w > MAX_EXPORT_SIZE || frame.props.h > MAX_EXPORT_SIZE) {
    throw new Error(`Frame 当前尺寸为 ${frame.props.w}×${frame.props.h}，最大导出尺寸为 ${MAX_EXPORT_SIZE}×${MAX_EXPORT_SIZE}`)
  }

  const frameInfo = getFrameInfo(frame)
  const shapeIds = [...editor.getCurrentPageShapeIds()]

  return {
    frame,
    frameInfo,
    shapeIds,
    bounds: new Box(frameInfo.x, frameInfo.y, frameInfo.width, frameInfo.height),
  }
}

export async function generateSelectedFramePreview(editor: Editor, options: ExportOptions): Promise<ExportPreview> {
  const { shapeIds, bounds } = getFrameExportContext(editor)
  return editor.toImageDataUrl(shapeIds, {
    format: options.format,
    quality: options.format === 'jpeg' ? options.quality : undefined,
    background: options.background,
    pixelRatio: options.pixelRatio,
    bounds,
    padding: 0,
  })
}

export async function exportSelectedFrameAsImage(editor: Editor, options: ExportOptions) {
  const { frame, frameInfo, shapeIds, bounds } = getFrameExportContext(editor)
  const result = await editor.toImage(shapeIds, {
    format: options.format,
    quality: options.format === 'jpeg' ? options.quality : undefined,
    background: options.background,
    pixelRatio: options.pixelRatio,
    bounds,
    padding: 0,
  })
  if (!result) throw new Error(`${options.format.toUpperCase()} 导出失败`)

  const url = URL.createObjectURL(result.blob)
  const link = document.createElement('a')
  const fileName = `${sanitizeFileName(frame.props.name || String(frame.id))}.${options.format === 'jpeg' ? 'jpg' : 'png'}`
  link.href = url
  link.download = fileName
  link.style.display = 'none'
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)

  return {
    fileName,
    width: frameInfo.width * (options.pixelRatio ?? 1),
    height: frameInfo.height * (options.pixelRatio ?? 1),
    bytes: result.blob.size,
  } satisfies ExportResult
}

export async function confirmAndExportSelectedFrameAsImage(
  editor: Editor,
  confirmLayout: (editor: Editor) => void,
  options: ExportOptions,
) {
  confirmLayout(editor)
  return exportSelectedFrameAsImage(editor, options)
}
