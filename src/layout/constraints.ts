import type { JsonObject, JsonValue } from 'tldraw'
import type { CanvasShapeMeta, PercentageConstraint } from '../types'

export function clampPercent(value: number) {
  return Number(Math.max(0, Math.min(1, value)).toFixed(4))
}

export function makeConstraint(
  frame: { x: number; y: number; width: number; height: number },
  bounds: { x: number; y: number; width: number; height: number },
): PercentageConstraint {
  return {
    xPercent: clampPercent((bounds.x - frame.x) / frame.width),
    yPercent: clampPercent((bounds.y - frame.y) / frame.height),
    widthPercent: clampPercent(bounds.width / frame.width),
    heightPercent: clampPercent(bounds.height / frame.height),
  }
}

export function resolveConstraint(
  frame: { x: number; y: number; width: number; height: number },
  constraint: PercentageConstraint,
) {
  return {
    x: Math.round(frame.x + frame.width * constraint.xPercent),
    y: Math.round(frame.y + frame.height * constraint.yPercent),
    width: Math.round(frame.width * constraint.widthPercent),
    height: Math.round(frame.height * constraint.heightPercent),
  }
}

export function readMeta(shape: { meta?: unknown }): CanvasShapeMeta {
  if (!shape.meta || typeof shape.meta !== 'object') return {}
  return shape.meta as CanvasShapeMeta
}

export function sanitizeMeta(meta: Record<string, unknown>): Partial<JsonObject> {
  return Object.fromEntries(
    Object.entries(meta).filter(([, value]) => value !== undefined),
  ) as Partial<Record<string, JsonValue>>
}
