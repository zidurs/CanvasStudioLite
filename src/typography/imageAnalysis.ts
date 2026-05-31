import type { Editor, TLAssetId, TLShape } from 'tldraw'
import type { ImageAnalysis } from '../types'

type Rect = {
  x: number
  y: number
  width: number
  height: number
}

type CellStat = {
  brightness: number
  complexity: number
}

export type ImageTextCandidate = {
  rect: Rect
  brightness: number
  complexity: number
  score: number
  confidence: number
}

const imageCache = new Map<string, Promise<HTMLImageElement>>()

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

function average(values: number[]) {
  if (values.length === 0) return 0
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

function intersectRect(a: Rect, b: Rect): Rect | null {
  const x = Math.max(a.x, b.x)
  const y = Math.max(a.y, b.y)
  const right = Math.min(a.x + a.width, b.x + b.width)
  const bottom = Math.min(a.y + a.height, b.y + b.height)

  if (right <= x || bottom <= y) return null

  return {
    x,
    y,
    width: right - x,
    height: bottom - y,
  }
}

function getBounds(editor: Editor, shape: TLShape): Rect | null {
  const bounds = editor.getShapePageBounds(shape)
  if (!bounds) return null
  return {
    x: bounds.x,
    y: bounds.y,
    width: bounds.w,
    height: bounds.h,
  }
}

function loadImage(src: string) {
  if (!imageCache.has(src)) {
    imageCache.set(
      src,
      new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image()
        image.onload = () => resolve(image)
        image.onerror = () => reject(new Error('图片分析失败'))
        image.src = src
      }),
    )
  }

  return imageCache.get(src)!
}

export async function analyzeTextOnImage(
  editor: Editor,
  imageShape: TLShape,
  textBounds: Rect,
): Promise<ImageAnalysis | null> {
  if ((imageShape.type !== 'image' && imageShape.type !== 'image-surface') || !('assetId' in imageShape.props) || !imageShape.props.assetId) {
    return null
  }

  const imageBounds = getBounds(editor, imageShape)
  if (!imageBounds) return null

  const overlap = intersectRect(imageBounds, textBounds)
  if (!overlap) return null

  const asset = editor.getAsset(imageShape.props.assetId as TLAssetId)
  const src = asset?.props && 'src' in asset.props ? asset.props.src : null
  if (!src || typeof src !== 'string') return null

  const image = await loadImage(src)
  const sampleCanvas = document.createElement('canvas')
  const sampleWidth = 40
  const sampleHeight = Math.max(12, Math.round((overlap.height / overlap.width) * sampleWidth))

  sampleCanvas.width = sampleWidth
  sampleCanvas.height = sampleHeight

  const context = sampleCanvas.getContext('2d', { willReadFrequently: true })
  if (!context) return null

  const cropX = ((overlap.x - imageBounds.x) / imageBounds.width) * image.naturalWidth
  const cropY = ((overlap.y - imageBounds.y) / imageBounds.height) * image.naturalHeight
  const cropWidth = (overlap.width / imageBounds.width) * image.naturalWidth
  const cropHeight = (overlap.height / imageBounds.height) * image.naturalHeight

  context.drawImage(
    image,
    clamp(cropX, 0, image.naturalWidth - 1),
    clamp(cropY, 0, image.naturalHeight - 1),
    clamp(cropWidth, 1, image.naturalWidth),
    clamp(cropHeight, 1, image.naturalHeight),
    0,
    0,
    sampleWidth,
    sampleHeight,
  )

  const data = context.getImageData(0, 0, sampleWidth, sampleHeight).data
  const luminances: number[] = []
  let edgeScore = 0

  for (let index = 0; index < data.length; index += 4) {
    const r = data[index]
    const g = data[index + 1]
    const b = data[index + 2]
    const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
    luminances.push(luminance)
  }

  for (let y = 0; y < sampleHeight; y += 1) {
    for (let x = 1; x < sampleWidth; x += 1) {
      const current = luminances[y * sampleWidth + x]
      const previous = luminances[y * sampleWidth + x - 1]
      edgeScore += Math.abs(current - previous)
    }
  }

  const avgBrightness = luminances.reduce((sum, value) => sum + value, 0) / luminances.length
  const variance =
    luminances.reduce((sum, value) => sum + (value - avgBrightness) ** 2, 0) / luminances.length
  const complexity = clamp(edgeScore / Math.max(1, sampleWidth * sampleHeight) + Math.sqrt(variance), 0, 1)

  return {
    brightness: avgBrightness,
    complexity,
    overlapRatio: overlap.width * overlap.height / Math.max(1, textBounds.width * textBounds.height),
  }
}

export async function findTextCandidatesOnImage(
  editor: Editor,
  imageShape: TLShape,
  expectedRatio = 0.32,
): Promise<ImageTextCandidate[]> {
  if ((imageShape.type !== 'image' && imageShape.type !== 'image-surface') || !('assetId' in imageShape.props) || !imageShape.props.assetId) {
    return []
  }

  const imageBounds = getBounds(editor, imageShape)
  if (!imageBounds) return []

  const asset = editor.getAsset(imageShape.props.assetId as TLAssetId)
  const src = asset?.props && 'src' in asset.props ? asset.props.src : null
  if (!src || typeof src !== 'string') return []

  const image = await loadImage(src)
  const sampleCanvas = document.createElement('canvas')
  const sampleWidth = 64
  const sampleHeight = 64
  sampleCanvas.width = sampleWidth
  sampleCanvas.height = sampleHeight

  const context = sampleCanvas.getContext('2d', { willReadFrequently: true })
  if (!context) return []

  context.drawImage(image, 0, 0, sampleWidth, sampleHeight)
  const data = context.getImageData(0, 0, sampleWidth, sampleHeight).data

  const cellCols = 6
  const cellRows = 6
  const cellWidth = sampleWidth / cellCols
  const cellHeight = sampleHeight / cellRows
  const cellStats: CellStat[][] = Array.from({ length: cellRows }, () => Array.from({ length: cellCols }, () => ({ brightness: 0, complexity: 0 })))
  const candidates: ImageTextCandidate[] = []

  for (let row = 0; row < cellRows; row += 1) {
    for (let col = 0; col < cellCols; col += 1) {
      let brightnessSum = 0
      let brightnessCount = 0
      let edgeScore = 0
      let prevLuminance = 0

      for (let y = Math.floor(row * cellHeight); y < Math.floor((row + 1) * cellHeight); y += 1) {
        for (let x = Math.floor(col * cellWidth); x < Math.floor((col + 1) * cellWidth); x += 1) {
          const index = (y * sampleWidth + x) * 4
          const r = data[index]
          const g = data[index + 1]
          const b = data[index + 2]
          const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
          brightnessSum += luminance
          brightnessCount += 1
          if (x > Math.floor(col * cellWidth)) {
            edgeScore += Math.abs(luminance - prevLuminance)
          }
          prevLuminance = luminance
        }
      }

      const brightness = brightnessSum / Math.max(1, brightnessCount)
      const complexity = clamp(edgeScore / Math.max(1, brightnessCount), 0, 1)
      cellStats[row][col] = { brightness, complexity }
    }
  }

  const spanPresets = [
    { cols: 2, rows: 1 },
    { cols: 3, rows: 1 },
    { cols: 4, rows: 1 },
    { cols: 2, rows: 2 },
    { cols: 3, rows: 2 },
    { cols: 4, rows: 2 },
  ]

  const layoutPresets = [
    { name: 'top', colStart: 0, colSpan: 6, rowStart: 0, rowSpan: 1 },
    { name: 'bottom', colStart: 0, colSpan: 6, rowStart: 5, rowSpan: 1 },
    { name: 'center', colStart: 1, colSpan: 4, rowStart: 2, rowSpan: 2 },
    { name: 'left', colStart: 0, colSpan: 2, rowStart: 2, rowSpan: 2 },
    { name: 'right', colStart: 4, colSpan: 2, rowStart: 2, rowSpan: 2 },
  ]

  for (const span of spanPresets) {
    for (let row = 0; row <= cellRows - span.rows; row += 1) {
      for (let col = 0; col <= cellCols - span.cols; col += 1) {
        const region: CellStat[] = []

        for (let innerRow = row; innerRow < row + span.rows; innerRow += 1) {
          for (let innerCol = col; innerCol < col + span.cols; innerCol += 1) {
            region.push(cellStats[innerRow][innerCol])
          }
        }

        const brightness = average(region.map((cell) => cell.brightness))
        const complexity = average(region.map((cell) => cell.complexity))
        const brightnessVariance = average(region.map((cell) => (cell.brightness - brightness) ** 2))
        const horizontalCenter = (col + span.cols / 2) / cellCols
        const verticalCenter = (row + span.rows / 2) / cellRows
        const horizontalBias = 1 - Math.abs(horizontalCenter - 0.5) * 0.72
        const verticalBias = verticalCenter <= 0.34 ? 1 : verticalCenter <= 0.56 ? 0.9 : verticalCenter <= 0.76 ? 0.8 : 0.68
        const readability = 1 - complexity
        const flatness = 1 - clamp(brightnessVariance * 5.5, 0, 1)
        const contrastBias = Math.abs(brightness - 0.52)
        const sizeBias = span.cols >= 3 ? 1 : 0.92
        const score =
          readability * 0.42 +
          flatness * 0.18 +
          contrastBias * 0.18 +
          horizontalBias * 0.12 +
          verticalBias * 0.1 +
          sizeBias * 0.06
        const confidence = clamp(score - complexity * 0.22 - brightnessVariance * 0.4, 0, 1)
        const widthPercent = Math.max(expectedRatio, span.cols / cellCols - 0.03)
        const heightPercent = Math.max(0.12, span.rows / cellRows - 0.025)
        const marginX = imageBounds.width * 0.026
        const marginY = imageBounds.height * 0.022
        const rawX = imageBounds.x + imageBounds.width * (col / cellCols) + marginX
        const rawY = imageBounds.y + imageBounds.height * (row / cellRows) + marginY
        const rawWidth = imageBounds.width * widthPercent - marginX * 2
        const rawHeight = imageBounds.height * heightPercent - marginY * 2

        candidates.push({
          rect: {
            x: rawX,
            y: rawY,
            width: clamp(rawWidth, imageBounds.width * 0.18, imageBounds.width * 0.82),
            height: clamp(rawHeight, imageBounds.height * 0.08, imageBounds.height * 0.3),
          },
          brightness,
          complexity,
          score,
          confidence,
        })
      }
    }
  }

  for (const layout of layoutPresets) {
    const col = layout.colStart
    const row = layout.rowStart
    const span = { cols: layout.colSpan, rows: layout.rowSpan }
    const region: CellStat[] = []

    for (let innerRow = row; innerRow < row + span.rows; innerRow += 1) {
      for (let innerCol = col; innerCol < col + span.cols; innerCol += 1) {
        if (innerRow >= 0 && innerRow < cellRows && innerCol >= 0 && innerCol < cellCols) {
          region.push(cellStats[innerRow][innerCol])
        }
      }
    }

    if (region.length === 0) continue

    const brightness = average(region.map((cell) => cell.brightness))
    const complexity = average(region.map((cell) => cell.complexity))
    const brightnessVariance = average(region.map((cell) => (cell.brightness - brightness) ** 2))

    const layoutBias: Record<string, number> = {
      top: 0.95,
      bottom: 0.88,
      center: 0.92,
      left: 0.85,
      right: 0.85,
    }

    const readability = 1 - complexity
    const flatness = 1 - clamp(brightnessVariance * 5.5, 0, 1)
    const score = readability * 0.38 + flatness * 0.22 + layoutBias[layout.name] * 0.4
    const confidence = clamp(score - complexity * 0.2 - brightnessVariance * 0.35, 0, 1)

    const widthPercent = span.cols / cellCols - 0.02
    const heightPercent = span.rows / cellRows - 0.02
    const marginX = imageBounds.width * 0.02
    const marginY = imageBounds.height * 0.015

    candidates.push({
      rect: {
        x: imageBounds.x + imageBounds.width * (col / cellCols) + marginX,
        y: imageBounds.y + imageBounds.height * (row / cellRows) + marginY,
        width: imageBounds.width * widthPercent - marginX * 2,
        height: imageBounds.height * heightPercent - marginY * 2,
      },
      brightness,
      complexity,
      score,
      confidence,
    })
  }

  return candidates
    .sort((a, b) => b.score - a.score)
    .filter((candidate, index, list) => {
      return !list.slice(0, index).some((existing) => {
        const xDiff = Math.abs(existing.rect.x - candidate.rect.x)
        const yDiff = Math.abs(existing.rect.y - candidate.rect.y)
        const wDiff = Math.abs(existing.rect.width - candidate.rect.width)
        const hDiff = Math.abs(existing.rect.height - candidate.rect.height)
        return xDiff < 12 && yDiff < 12 && wDiff < 24 && hDiff < 18
      })
    })
}
