export type ShapeRole =
  | 'product'
  | 'title'
  | 'subtitle'
  | 'sellingPoint'
  | 'badge'
  | 'body'
  | 'price'
  | 'detail'

export type TextRole = 'title' | 'subtitle' | 'selling' | 'body' | 'price' | 'detail'
export type TextRoleOption = TextRole | 'badge'

export type TemplateLayoutType = 'hero' | 'side' | 'center'

export type PercentageConstraint = {
  xPercent: number
  yPercent: number
  widthPercent: number
  heightPercent: number
}

export type ImageAnalysis = {
  brightness: number
  complexity: number
  overlapRatio: number
}

export type CanvasShapeMeta = {
  role?: ShapeRole
  textRole?: TextRole
  constraint?: PercentageConstraint
  fontSize?: number
  manualFontSize?: number
  textAlign?: 'start' | 'middle' | 'end'
  autoSize?: boolean
  textColor?: 'black' | 'grey' | 'light-violet' | 'violet' | 'blue' | 'light-blue' | 'yellow' | 'orange' | 'green' | 'light-green' | 'light-red' | 'red' | 'white'
  textFont?: 'draw' | 'sans' | 'serif' | 'mono'
  layoutLocked?: boolean
  layoutConfidence?: number
  imageAnalysis?: ImageAnalysis | null
  candidateRect?: PercentageConstraint
  fallbackReason?: 'low-confidence' | 'no-candidate' | 'locked'
  autoPlaced?: boolean
}

export type FramePreset = {
  id: string
  name: string
  width: number
  height: number
  platform: string
}

export type LayoutTemplate = {
  id: string
  name: string
  platform?: string
  targetFrameSize: {
    width: number
    height: number
  }
  layout: {
    type: TemplateLayoutType
    grid: number
    safeMarginPercent: number
  }
  typographyDefaults?: Partial<Record<TextRole, { min: number; max: number; baseSize: number }>>
  slots: Array<{
    role: ShapeRole
    textRole?: TextRole
    constraint: PercentageConstraint
  }>
}

export type LayoutReportItem = {
  id: string
  label: string
  role: ShapeRole
  textRole?: TextRole
  fontSize?: number
  charCount?: number
  widthPercent?: number
  heightPercent?: number
  notes: string[]
}

export type LayoutReportSummary = {
  frameLabel: string
  platform: string
  imageCoverage: string
  items: LayoutReportItem[]
  suggestions: string[]
  platformNotes: string[]
}

export type MockupBlendMode = 'multiply' | 'overlay' | 'soft-light'

export type ImageSurfaceShapeProps = {
  w: number
  h: number
  assetId: string
  maskAssetId: string
  cornerRadius: number
  shadowBlur: number
  shadowOffsetY: number
  shadowOpacity: number
  objectFit: 'contain' | 'cover'
}

export type MockupCorner = {
  x: number
  y: number
}

export type MockupModel = {
  sourceAssetId: string
  productAssetId: string
  perspectiveCorners: MockupCorner[]
  meshVertices: MockupCorner[]
  maskAssetId?: string
  blendMode: MockupBlendMode
}

export type MockupShapeProps = {
  w: number
  h: number
  sourceAssetId: string
  productAssetId: string
  maskAssetId: string
  blendMode: MockupBlendMode
  overlayOpacity: number
  shadowStrength: number
  highlightStrength: number
  displacementStrength?: number
  showProductBase?: boolean
  topLeftX: number
  topLeftY: number
  topRightX: number
  topRightY: number
  bottomRightX: number
  bottomRightY: number
  bottomLeftX: number
  bottomLeftY: number
  meshTopX: number
  meshTopY: number
  meshRightX: number
  meshRightY: number
  meshBottomX: number
  meshBottomY: number
  meshLeftX: number
  meshLeftY: number
  meshCenterX: number
  meshCenterY: number
}
