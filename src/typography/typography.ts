import type { LayoutTemplate, TextRole } from '../types'

const BASE_AREA = 800 * 800

export const BASE_SIZE: Record<TextRole, number> = {
  title: 48,
  subtitle: 32,
  selling: 24,
  body: 16,
  price: 36,
  detail: 16,
}

export const TEXT_RECOMMENDATIONS: Record<TextRole, { min: number; max: number }> = {
  title: { min: 6, max: 16 },
  subtitle: { min: 8, max: 24 },
  selling: { min: 12, max: 30 },
  body: { min: 50, max: 100 },
  price: { min: 2, max: 12 },
  detail: { min: 50, max: 140 },
}

export function calculateFontSize(role: TextRole, frameWidth: number, frameHeight: number) {
  const area = Math.max(1, frameWidth * frameHeight)
  const raw = BASE_SIZE[role] * Math.sqrt(area / BASE_AREA)
  return Math.max(10, Math.min(200, Math.round(raw)))
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

function countVisibleChars(text: string) {
  return Array.from(text.replace(/\s+/g, '')).length
}

export function normalizeChineseText(text: string) {
  return text.replace(/\s*\n\s*/g, '\n').trim()
}

export function applyBasicChineseLineBreaks(text: string, maxCharsPerLine: number) {
  const normalized = normalizeChineseText(text)
  if (!normalized) return normalized

  const forbiddenStart = new Set(['，', '。', '！', '？', '：', '；', '、', '）', '】', '》', '」', '』', '％'])
  const chars = Array.from(normalized)
  const lines: string[] = []
  let current = ''

  for (const char of chars) {
    if (char === '\n') {
      if (current) lines.push(current)
      current = ''
      continue
    }

    const next = `${current}${char}`
    const visibleChars = countVisibleChars(next)
    if (visibleChars > maxCharsPerLine && current) {
      if (forbiddenStart.has(char) && lines.length > 0) {
        lines[lines.length - 1] += char
      } else {
        lines.push(current)
        current = char
      }
    } else {
      current = next
    }
  }

  if (current) lines.push(current)
  return lines.join('\n')
}

export function estimateLineCount(text: string) {
  if (!text.trim()) return 1
  return text.split('\n').length
}

export function getTypographyBaseSize(role: TextRole, template?: LayoutTemplate) {
  return template?.typographyDefaults?.[role]?.baseSize ?? BASE_SIZE[role]
}

export function calculateAdaptiveFontSize(
  role: TextRole,
  text: string,
  frameWidth: number,
  frameHeight: number,
  boxWidth: number,
  boxHeight: number,
  template?: LayoutTemplate,
) {
  const area = Math.max(1, frameWidth * frameHeight)
  const baseSize = getTypographyBaseSize(role, template)
  let size = baseSize * Math.sqrt(area / BASE_AREA)

  const chars = Math.max(1, countVisibleChars(text))
  const density = chars / Math.max(1, boxWidth * boxHeight / 10000)
  const widthFactor = clamp(boxWidth / Math.max(120, frameWidth * 0.34), 0.72, 1.18)
  const heightFactor = clamp(boxHeight / Math.max(48, frameHeight * 0.1), 0.78, 1.22)
  const charPenalty = chars > 40 ? 0.82 : chars > 24 ? 0.9 : chars > 16 ? 0.95 : 1
  const densityPenalty = density > 2.8 ? 0.82 : density > 1.8 ? 0.9 : density > 1.1 ? 0.96 : 1

  size = size * widthFactor * heightFactor * charPenalty * densityPenalty
  return Math.max(10, Math.min(200, Math.round(size)))
}

export function calculateLineHeight(fontSize: number) {
  return Math.round(fontSize * 1.4)
}

export function getTldrawTextStyle(fontSize: number): { size: 's' | 'm' | 'l' | 'xl'; scale: number } {
  if (fontSize <= 16) return { size: 's', scale: Number((fontSize / 16).toFixed(2)) }
  if (fontSize <= 20) return { size: 'm', scale: Number((fontSize / 20).toFixed(2)) }
  if (fontSize <= 28) return { size: 'l', scale: Number((fontSize / 28).toFixed(2)) }
  return { size: 'xl', scale: Number((fontSize / 36).toFixed(2)) }
}

export function getImageAwareFontSize(
  baseFontSize: number,
  analysis: { brightness: number; complexity: number; overlapRatio: number } | null,
) {
  if (!analysis) return baseFontSize

  let nextSize = baseFontSize

  if (analysis.complexity > 0.28) {
    nextSize *= 1.14
  } else if (analysis.complexity > 0.18) {
    nextSize *= 1.08
  }

  if (analysis.brightness > 0.42 && analysis.brightness < 0.72 && analysis.overlapRatio > 0.45) {
    nextSize *= 1.06
  }

  return Math.max(10, Math.min(200, Math.round(nextSize)))
}

export function getImageAwareTextColor(analysis: { brightness: number; complexity: number } | null) {
  if (!analysis) return 'black' as const
  if (analysis.brightness < 0.52) return 'white' as const
  if (analysis.complexity > 0.24 && analysis.brightness < 0.66) return 'white' as const
  return 'black' as const
}

export function getTextLengthHint(role: TextRole, text: string) {
  const recommendation = TEXT_RECOMMENDATIONS[role]
  const count = Array.from(normalizeChineseText(text)).length

  if (count === 0 || (count >= recommendation.min && count <= recommendation.max)) {
    return null
  }

  return `${role} 当前 ${count} 字，建议 ${recommendation.min}-${recommendation.max} 字`
}

export function getRecommendedCharsPerLine(role: TextRole, boxWidth: number, fontSize: number) {
  const widthPerChar =
    role === 'title' ? fontSize * 0.9 : role === 'price' ? fontSize * 0.84 : fontSize * 0.72
  const minChars = role === 'title' ? 4 : role === 'price' ? 2 : 6
  const maxChars = role === 'title' ? 14 : role === 'detail' ? 28 : role === 'price' ? 10 : 22
  return clamp(Math.floor(boxWidth / Math.max(8, widthPerChar)), minChars, maxChars)
}
