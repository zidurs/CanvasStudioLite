import type { MockupBlendMode, MockupCorner, MockupShapeProps } from '../types'

type RenderInput = {
  productSrc: string
  sourceSrc: string
  maskSrc?: string | null
  props: MockupShapeProps
}

const imageCache = new Map<string, Promise<HTMLImageElement>>()

function loadImage(src: string) {
  if (!imageCache.has(src)) {
    imageCache.set(
      src,
      new Promise((resolve, reject) => {
        const image = new Image()
        image.crossOrigin = 'anonymous'
        image.onload = () => resolve(image)
        image.onerror = () => reject(new Error(`图片加载失败：${src}`))
        image.src = src
      }),
    )
  }

  return imageCache.get(src)!
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t
}

function bilinearPoint(corners: MockupCorner[], u: number, v: number): MockupCorner {
  const [tl, tr, br, bl] = corners
  const topX = lerp(tl.x, tr.x, u)
  const topY = lerp(tl.y, tr.y, u)
  const bottomX = lerp(bl.x, br.x, u)
  const bottomY = lerp(bl.y, br.y, u)

  return {
    x: lerp(topX, bottomX, v),
    y: lerp(topY, bottomY, v),
  }
}

function getMeshTargets(props: MockupShapeProps) {
  return {
    top: { x: props.meshTopX, y: props.meshTopY, anchorU: 0.5, anchorV: 0 },
    right: { x: props.meshRightX, y: props.meshRightY, anchorU: 1, anchorV: 0.5 },
    bottom: { x: props.meshBottomX, y: props.meshBottomY, anchorU: 0.5, anchorV: 1 },
    left: { x: props.meshLeftX, y: props.meshLeftY, anchorU: 0, anchorV: 0.5 },
    center: { x: props.meshCenterX, y: props.meshCenterY, anchorU: 0.5, anchorV: 0.5 },
  }
}

function getCorners(props: MockupShapeProps): MockupCorner[] {
  return [
    { x: props.topLeftX, y: props.topLeftY },
    { x: props.topRightX, y: props.topRightY },
    { x: props.bottomRightX, y: props.bottomRightY },
    { x: props.bottomLeftX, y: props.bottomLeftY },
  ]
}

function getWarpedPoint(props: MockupShapeProps, u: number, v: number) {
  const corners = getCorners(props)
  const base = bilinearPoint(corners, u, v)
  const mesh = getMeshTargets(props)

  const meshEntries = Object.values(mesh).map((point) => {
    const anchor = bilinearPoint(corners, point.anchorU, point.anchorV)
    const deltaX = point.x - anchor.x
    const deltaY = point.y - anchor.y
    const weight =
      point.anchorU === 0.5 && point.anchorV === 0.5
        ? Math.max(0, 1 - Math.hypot(u - point.anchorU, v - point.anchorV) / 0.72)
        : Math.max(0, 1 - Math.hypot(u - point.anchorU, v - point.anchorV) / 0.9)

    return {
      deltaX,
      deltaY,
      weight: weight * weight,
    }
  })

  const totalWeight = meshEntries.reduce((sum, item) => sum + item.weight, 0)
  if (totalWeight <= 0.0001) return base

  const offsetX = meshEntries.reduce((sum, item) => sum + item.deltaX * item.weight, 0) / totalWeight
  const offsetY = meshEntries.reduce((sum, item) => sum + item.deltaY * item.weight, 0) / totalWeight

  return {
    x: base.x + offsetX,
    y: base.y + offsetY,
  }
}

function drawTriangleImage(
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource,
  source: [MockupCorner, MockupCorner, MockupCorner],
  target: [MockupCorner, MockupCorner, MockupCorner],
) {
  const [s0, s1, s2] = source
  const [t0, t1, t2] = target

  ctx.save()
  ctx.beginPath()
  ctx.moveTo(t0.x, t0.y)
  ctx.lineTo(t1.x, t1.y)
  ctx.lineTo(t2.x, t2.y)
  ctx.closePath()
  ctx.clip()

  const denominator = s0.x * (s1.y - s2.y) + s1.x * (s2.y - s0.y) + s2.x * (s0.y - s1.y)
  if (Math.abs(denominator) < 0.0001) {
    ctx.restore()
    return
  }

  const a =
    (t0.x * (s1.y - s2.y) + t1.x * (s2.y - s0.y) + t2.x * (s0.y - s1.y)) / denominator
  const b =
    (t0.y * (s1.y - s2.y) + t1.y * (s2.y - s0.y) + t2.y * (s0.y - s1.y)) / denominator
  const c =
    (t0.x * (s2.x - s1.x) + t1.x * (s0.x - s2.x) + t2.x * (s1.x - s0.x)) / denominator
  const d =
    (t0.y * (s2.x - s1.x) + t1.y * (s0.x - s2.x) + t2.y * (s1.x - s0.x)) / denominator
  const e =
    (t0.x * (s1.x * s2.y - s2.x * s1.y) +
      t1.x * (s2.x * s0.y - s0.x * s2.y) +
      t2.x * (s0.x * s1.y - s1.x * s0.y)) /
    denominator
  const f =
    (t0.y * (s1.x * s2.y - s2.x * s1.y) +
      t1.y * (s2.x * s0.y - s0.x * s2.y) +
      t2.y * (s0.x * s1.y - s1.x * s0.y)) /
    denominator

  ctx.transform(a, b, c, d, e, f)
  ctx.drawImage(image, 0, 0)
  ctx.restore()
}

function drawWarpedOverlay(
  ctx: CanvasRenderingContext2D,
  productImage: HTMLImageElement,
  sourceImage: HTMLImageElement,
  maskImage: HTMLImageElement | null,
  props: MockupShapeProps,
) {
  const displacementStrength = props.displacementStrength ?? 0
  const cols = 18
  const rows = 18
  const overlayCanvas = document.createElement('canvas')
  overlayCanvas.width = Math.max(1, Math.round(props.w))
  overlayCanvas.height = Math.max(1, Math.round(props.h))
  const overlayCtx = overlayCanvas.getContext('2d')
  if (!overlayCtx) return

  overlayCtx.save()
  overlayCtx.globalAlpha = props.overlayOpacity
  overlayCtx.globalCompositeOperation = props.blendMode as GlobalCompositeOperation

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const u0 = col / cols
      const v0 = row / rows
      const u1 = (col + 1) / cols
      const v1 = (row + 1) / rows

      const s00 = { x: sourceImage.width * u0, y: sourceImage.height * v0 }
      const s10 = { x: sourceImage.width * u1, y: sourceImage.height * v0 }
      const s11 = { x: sourceImage.width * u1, y: sourceImage.height * v1 }
      const s01 = { x: sourceImage.width * u0, y: sourceImage.height * v1 }

      const t00 = getWarpedPoint(props, u0, v0)
      const t10 = getWarpedPoint(props, u1, v0)
      const t11 = getWarpedPoint(props, u1, v1)
      const t01 = getWarpedPoint(props, u0, v1)

      drawTriangleImage(overlayCtx, sourceImage, [s00, s10, s11], [t00, t10, t11])
      drawTriangleImage(overlayCtx, sourceImage, [s00, s11, s01], [t00, t11, t01])
    }
  }

  overlayCtx.restore()

  if (maskImage) {
    overlayCtx.save()
    overlayCtx.globalCompositeOperation = 'destination-in'
    overlayCtx.drawImage(maskImage, 0, 0, overlayCanvas.width, overlayCanvas.height)
    overlayCtx.restore()
  }

  ctx.drawImage(overlayCanvas, 0, 0)

  if (props.shadowStrength > 0 || props.highlightStrength > 0) {
    const lightingCanvas = document.createElement('canvas')
    lightingCanvas.width = overlayCanvas.width
    lightingCanvas.height = overlayCanvas.height
    const lightingCtx = lightingCanvas.getContext('2d')
    if (lightingCtx) {
      lightingCtx.drawImage(productImage, 0, 0, lightingCanvas.width, lightingCanvas.height)
      const imageData = lightingCtx.getImageData(0, 0, lightingCanvas.width, lightingCanvas.height)
      const data = imageData.data

      for (let i = 0; i < data.length; i += 4) {
        const brightness = (data[i] + data[i + 1] + data[i + 2]) / (255 * 3)
        const shadowAlpha = brightness < 0.48 ? (0.48 - brightness) / 0.48 : 0
        const highlightAlpha = brightness > 0.62 ? (brightness - 0.62) / 0.38 : 0

        data[i] = 255
        data[i + 1] = 255
        data[i + 2] = 255
        data[i + 3] = Math.round(clamp01(highlightAlpha * props.highlightStrength) * 255)
      }

      lightingCtx.putImageData(imageData, 0, 0)
      ctx.save()
      ctx.globalCompositeOperation = 'screen'
      ctx.drawImage(lightingCanvas, 0, 0)
      ctx.restore()

      const shadowCanvas = document.createElement('canvas')
      shadowCanvas.width = overlayCanvas.width
      shadowCanvas.height = overlayCanvas.height
      const shadowCtx = shadowCanvas.getContext('2d')
      if (shadowCtx) {
        shadowCtx.drawImage(productImage, 0, 0, shadowCanvas.width, shadowCanvas.height)
        const shadowData = shadowCtx.getImageData(0, 0, shadowCanvas.width, shadowCanvas.height)
        const shadowPixels = shadowData.data

        for (let i = 0; i < shadowPixels.length; i += 4) {
          const brightness = (shadowPixels[i] + shadowPixels[i + 1] + shadowPixels[i + 2]) / (255 * 3)
          const shadowAlpha = brightness < 0.48 ? (0.48 - brightness) / 0.48 : 0
          shadowPixels[i] = 0
          shadowPixels[i + 1] = 0
          shadowPixels[i + 2] = 0
          shadowPixels[i + 3] = Math.round(clamp01(shadowAlpha * props.shadowStrength) * 255)
        }

        shadowCtx.putImageData(shadowData, 0, 0)
        ctx.save()
        ctx.globalCompositeOperation = 'multiply'
        ctx.drawImage(shadowCanvas, 0, 0)
        ctx.restore()
      }
    }
  }

  if (displacementStrength > 0) {
    const displacementCanvas = document.createElement('canvas')
    displacementCanvas.width = overlayCanvas.width
    displacementCanvas.height = overlayCanvas.height
    const displacementCtx = displacementCanvas.getContext('2d')
    if (displacementCtx) {
      displacementCtx.drawImage(productImage, 0, 0, displacementCanvas.width, displacementCanvas.height)
      const imageData = displacementCtx.getImageData(0, 0, displacementCanvas.width, displacementCanvas.height)
      const data = imageData.data
      const w = displacementCanvas.width
      const h = displacementCanvas.height
      const sourcePixels = new Uint8ClampedArray(data)

      for (let y = 1; y < h - 1; y += 1) {
        for (let x = 1; x < w - 1; x += 1) {
          const index = (y * w + x) * 4
          const brightness = (sourcePixels[index] + sourcePixels[index + 1] + sourcePixels[index + 2]) / (255 * 3)
          const left = (sourcePixels[index - 4] + sourcePixels[index - 3] + sourcePixels[index - 2]) / (255 * 3)
          const right = (sourcePixels[index + 4] + sourcePixels[index + 5] + sourcePixels[index + 6]) / (255 * 3)
          const top = (sourcePixels[index - w * 4] + sourcePixels[index - w * 4 + 1] + sourcePixels[index - w * 4 + 2]) / (255 * 3)
          const bottom = (sourcePixels[index + w * 4] + sourcePixels[index + w * 4 + 1] + sourcePixels[index + w * 4 + 2]) / (255 * 3)
          const gradX = right - left
          const gradY = bottom - top
          const curve = brightness - 0.5
          const offsetX = (gradX * 0.7 + curve * 0.35) * displacementStrength * 20
          const offsetY = (gradY * 0.7 + curve * 0.45) * displacementStrength * 18
          const sampleX = Math.max(0, Math.min(w - 1, Math.round(x + offsetX)))
          const sampleY = Math.max(0, Math.min(h - 1, Math.round(y + offsetY)))
          const sampleIndex = (sampleY * w + sampleX) * 4
          data[index] = sourcePixels[sampleIndex]
          data[index + 1] = sourcePixels[sampleIndex + 1]
          data[index + 2] = sourcePixels[sampleIndex + 2]
          data[index + 3] = sourcePixels[sampleIndex + 3]
        }
      }

      displacementCtx.putImageData(imageData, 0, 0)
      ctx.save()
      ctx.globalCompositeOperation = 'soft-light'
      ctx.globalAlpha = Math.min(1, displacementStrength * 1.2)
      ctx.drawImage(displacementCanvas, 0, 0)
      ctx.restore()
    }
  }
}

function clamp01(value: number) {
  return Math.max(0, Math.min(1, value))
}

export async function renderMockupToCanvas(
  canvas: HTMLCanvasElement,
  input: RenderInput,
) {
  const [productImage, sourceImage, maskImage] = await Promise.all([
    loadImage(input.productSrc),
    loadImage(input.sourceSrc),
    input.maskSrc ? loadImage(input.maskSrc) : Promise.resolve(null),
  ])
  canvas.width = Math.max(1, Math.round(input.props.w))
  canvas.height = Math.max(1, Math.round(input.props.h))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('无法创建 Mockup 画布')

  ctx.clearRect(0, 0, canvas.width, canvas.height)
  if (input.props.showProductBase ?? true) {
    ctx.drawImage(productImage, 0, 0, canvas.width, canvas.height)
  }
  drawWarpedOverlay(ctx, productImage, sourceImage, maskImage, input.props)
}

export async function renderMockupToDataUrl(input: RenderInput) {
  const canvas = document.createElement('canvas')
  await renderMockupToCanvas(canvas, input)
  return canvas.toDataURL('image/png')
}
