# Canvas Studio Lite - 约束求解系统技术设计

## 1. 系统概述

### 1.1 设计目标

构建一个 **声明式约束驱动的布局系统**，支持：
- 空间约束（相对定位、尺寸比例）
- 参数化公式（`width = frame.width × 0.3`）
- 可视分析约束（基于图像区域特征的智能排版）
- 约束优先级与冲突解决

### 1.2 设计原则

1. **约束优先于命令**：组件通过声明约束自动计算位置，而非手动设置坐标
2. **增量解析**：约束变更时只重算受影响子树
3. **声明式与命令式混合**：用户可直接操作，约束系统作为"智能辅助层"
4. **与 tldraw 深度集成**：复用 tldraw 的 Shape 模型、Editor API、Undo/Redo

---

## 2. 核心数据类型

### 2.1 约束节点模型

```typescript
// src/constraints/types.ts

export type ConstraintType =
  | 'spatial'     // 空间约束：位置、尺寸
  | 'formula'      // 公式约束：参数化关系
  | 'visual'       // 可视约束：亮度/复杂度分析
  | 'alignment'    // 对齐约束：与另一节点的相对关系
  | 'distribution' // 分布约束：等间距、填充

export type ConstraintStrength = 'hard' | 'soft' | 'weak'

export interface Constraint<S extends string = string> {
  id: string
  type: ConstraintType
  strength: ConstraintStrength
  sourceId: S  // 约束的来源节点
  priority: number  // 优先级（数值越小越高）
}

export interface SpatialConstraint<S extends string = string> extends Constraint<S> {
  type: 'spatial'
  anchor: 'top' | 'center' | 'bottom' | 'left' | 'right' | 'middle'
  target: {
    nodeId: S | 'frame' | 'canvas'
    anchor: 'top' | 'center' | 'bottom' | 'left' | 'right' | 'middle'
  }
  offset: { x: number; y: number }
  dimension: 'width' | 'height' | 'both'
  ratio?: number  // 尺寸比例（相对目标）
}
```

### 2.2 参数化公式约束

```typescript
export interface FormulaConstraint<S extends string = string> extends Constraint<S> {
  type: 'formula'
  expression: FormulaExpression
}

export type FormulaExpression =
  | { type: 'constant'; value: number }
  | { type: 'reference'; path: string[] }  // e.g., ['frame', 'width']
  | { type: 'binary'; op: '+' | '-' | '*' | '/' | 'min' | 'max'; left: FormulaExpression; right: FormulaExpression }
  | { type: 'unary'; op: '-' | 'abs' | 'round'; operand: FormulaExpression }
  | { type: 'function'; name: 'clamp' | 'lerp' | 'sqrt'; args: FormulaExpression[] }

// 示例: "按钮宽度 = 画布宽度 × 0.3"
export const exampleFormula: FormulaConstraint = {
  id: 'btn-width-formula',
  type: 'formula',
  strength: 'hard',
  sourceId: 'button-1',
  priority: 0,
  expression: {
    type: 'binary',
    op: '*',
    left: { type: 'reference', path: ['frame', 'width'] },
    right: { type: 'constant', value: 0.3 },
  }
}
```

### 2.3 可视分析约束

```typescript
export interface VisualConstraint<S extends string = string> extends Constraint<S> {
  type: 'visual'
  analysisType: 'brightness' | 'complexity' | 'edge-density' | 'region-quality'
  region: { x: number; y: number; width: number; height: number }  // 相对于源图片的百分比区域
  targetRange: { min: number; max: number }
  fallbackStrategy: 'use-default' | 'fallback-region' | 'skip'
}

// 基于图像区域亮度约束文字颜色
export interface TextColorConstraint<S extends string = string> extends Constraint<S> {
  type: 'visual'
  analysisType: 'brightness'
  region: { x: 0, y: 0, width: 1, height: 1 }
  targetRange: { min: 0.5, max: 1.0 }  // 亮区用深色文字
  fallbackStrategy: 'use-default'
}
```

### 2.4 对齐与分布约束

```typescript
export interface AlignmentConstraint<S extends string = string> extends Constraint<S> {
  type: 'alignment'
  alignType: 'left' | 'right' | 'top' | 'bottom' | 'center-x' | 'center-y' | 'same-x' | 'same-y'
  targets: S[]  // 要对齐到的目标节点列表
  margin?: number
}

export interface DistributionConstraint<S extends string = string> extends Constraint<S> {
  type: 'distribution'
  distributeType: 'equal-gap' | 'equal-size' | 'fill' | 'center-spread'
  axis: 'x' | 'y'
  targets: S[]
  gap?: number  // 用于 equal-gap
  margin?: { start: number; end: number }
}
```

### 2.5 约束图与求解状态

```typescript
export interface ConstraintGraph {
  nodes: Map<string, ConstraintNode>
  edges: Map<string, ConstraintEdge[]>
}

export interface ConstraintNode {
  shapeId: string
  meta: CanvasShapeMeta  // 复用现有的 meta 结构
  constraints: Constraint[]
  resolvedValues: ResolvedValues
  dirty: boolean
}

export interface ConstraintEdge {
  id: string
  sourceId: string
  targetId: string
  constraintType: ConstraintType
  weight: number  // 用于软约束的权重
}

export interface ResolvedValues {
  x: number
  y: number
  width: number
  height: number
  rotation?: number
  opacity?: number
  // 扩展属性
  fontSize?: number
  color?: string
}

export type ConstraintResolutionStatus =
  | 'resolved'
  | 'overconstrained'
  | 'underconstrained'
  | 'circular-dependency'
  | 'invalid-formula'
```

---

## 3. 约束解析器算法

### 3.1 约束图构建

```
输入: tldraw Editor 实例 + 当前 Frame 内容
输出: ConstraintGraph

步骤:
1. 遍历 Frame 内所有 Shape
2. 对每个 Shape:
   a. 读取 meta.constraint（现有的 PercentageConstraint）
   b. 若有 formula 属性，解析公式构建 FormulaConstraint
   c. 若有 visual-analysis 属性，构建 VisualConstraint
   d. 若 shape 有 layoutLocked=true，跳过（用户已手动锁定）
3. 构建依赖图（检测循环依赖）
4. 标记拓扑排序顺序
```

### 3.2 约束求解算法（增量式）

```typescript
// src/constraints/solver.ts

export class ConstraintSolver {
  private graph: ConstraintGraph
  private frameInfo: FrameInfo
  private resolutionOrder: string[]
  private maxIterations = 50

  constructor(frameInfo: FrameInfo) {
    this.frameInfo = frameInfo
    this.graph = new Map()
    this.resolutionOrder = []
  }

  // 主求解循环
  solve(): ConstraintResolutionResult {
    // 1. 初始化：设置所有 dirty 节点为未解析
    this.initializeDirtyNodes()

    // 2. 检测循环依赖
    const cycles = this.detectCycles()
    if (cycles.length > 0) {
      return { status: 'circular-dependency', cycles }
    }

    // 3. 拓扑排序获取求解顺序
    this.resolutionOrder = this.topologicalSort()

    // 4. 增量求解
    let iteration = 0
    let changed = true

    while (changed && iteration < this.maxIterations) {
      changed = false
      iteration++

      for (const nodeId of this.resolutionOrder) {
        const node = this.graph.get(nodeId)
        if (!node || !node.dirty) continue

        const resolved = this.resolveNode(nodeId)
        if (resolved.status === 'resolved') {
          this.applyResolvedValues(nodeId, resolved.values)
          node.dirty = false
          changed = true
        }
      }
    }

    // 5. 检测冲突（过约束/欠约束）
    return this.checkConstraintSatisfaction()
  }

  // 单节点求解
  private resolveNode(nodeId: string): SingleNodeResolution {
    const node = this.graph.get(nodeId)
    const resolvedValues: ResolvedValues = { ...node.resolvedValues }

    // 按优先级排序约束
    const sortedConstraints = [...node.constraints].sort((a, b) => a.priority - b.priority)

    for (const constraint of sortedConstraints) {
      const result = this.applyConstraint(nodeId, constraint, resolvedValues)

      if (result.status === 'conflict') {
        // 过约束冲突
        if (constraint.strength === 'hard') {
          return { status: 'conflict', conflictingConstraint: constraint }
        }
        // 软约束冲突，记录但继续
      } else if (result.status === 'success') {
        Object.assign(resolvedValues, result.values)
      }
    }

    return { status: 'resolved', values: resolvedValues }
  }

  // 应用单条约束
  private applyConstraint(
    nodeId: string,
    constraint: Constraint,
    currentValues: ResolvedValues
  ): ConstraintApplicationResult {
    switch (constraint.type) {
      case 'spatial':
        return this.applySpatialConstraint(constraint as SpatialConstraint, currentValues)
      case 'formula':
        return this.applyFormulaConstraint(constraint as FormulaConstraint, currentValues)
      case 'visual':
        return this.applyVisualConstraint(constraint as VisualConstraint, currentValues)
      case 'alignment':
        return this.applyAlignmentConstraint(constraint as AlignmentConstraint, currentValues)
      case 'distribution':
        return this.applyDistributionConstraint(constraint as DistributionConstraint, currentValues)
    }
  }

  // 公式约束求解
  private applyFormulaConstraint(
    constraint: FormulaConstraint,
    currentValues: ResolvedValues
  ): ConstraintApplicationResult {
    try {
      const value = this.evaluateFormula(constraint.expression)
      // 根据公式指定的属性应用
      // 具体实现需要知道公式是求 width/height/position 等
      return {
        status: 'success',
        values: { width: value }  // 示例
      }
    } catch (error) {
      return { status: 'error', error: String(error) }
    }
  }

  // 公式求值器
  private evaluateFormula(expr: FormulaExpression): number {
    switch (expr.type) {
      case 'constant':
        return expr.value
      case 'reference':
        return this.resolveReference(expr.path)
      case 'binary':
        const left = this.evaluateFormula(expr.left)
        const right = this.evaluateFormula(expr.right)
        switch (expr.op) {
          case '+': return left + right
          case '-': return left - right
          case '*': return left * right
          case '/': return left / right
          case 'min': return Math.min(left, right)
          case 'max': return Math.max(left, right)
        }
      case 'unary':
        const operand = this.evaluateFormula(expr.operand)
        switch (expr.op) {
          case '-': return -operand
          case 'abs': return Math.abs(operand)
          case 'round': return Math.round(operand)
        }
      case 'function':
        const args = expr.args.map(arg => this.evaluateFormula(arg))
        switch (expr.name) {
          case 'clamp': return Math.max(args[1], Math.min(args[2], args[0]))
          case 'lerp': return args[0] + (args[1] - args[0]) * args[2]
          case 'sqrt': return Math.sqrt(args[0])
        }
    }
  }

  // 检测循环依赖（DFS）
  private detectCycles(): string[][] {
    const visited = new Set<string>()
    const recursionStack = new Set<string>()
    const cycles: string[][] = []

    const dfs = (nodeId: string, path: string[]): void => {
      visited.add(nodeId)
      recursionStack.add(nodeId)

      const edges = this.graph.get(nodeId)?.edges || []
      for (const edge of edges) {
        if (!visited.has(edge.targetId)) {
          dfs(edge.targetId, [...path, edge.targetId])
        } else if (recursionStack.has(edge.targetId)) {
          // 发现循环
          const cycleStart = path.indexOf(edge.targetId)
          if (cycleStart !== -1) {
            cycles.push(path.slice(cycleStart))
          } else {
            cycles.push([...path, edge.targetId])
          }
        }
      }

      recursionStack.delete(nodeId)
    }

    for (const nodeId of this.graph.keys()) {
      if (!visited.has(nodeId)) {
        dfs(nodeId, [nodeId])
      }
    }

    return cycles
  }

  // 拓扑排序（Kahn 算法变体）
  private topologicalSort(): string[] {
    const inDegree = new Map<string, number>()
    const adjacency = new Map<string, string[]>()

    // 初始化
    for (const nodeId of this.graph.keys()) {
      inDegree.set(nodeId, 0)
      adjacency.set(nodeId, [])
    }

    // 构建入度和邻接表
    for (const [nodeId, node] of this.graph) {
      for (const edge of node.edges || []) {
        inDegree.set(edge.targetId, (inDegree.get(edge.targetId) || 0) + 1)
        adjacency.get(nodeId)?.push(edge.targetId)
      }
    }

    // Kahn 算法
    const queue: string[] = []
    for (const [nodeId, degree] of inDegree) {
      if (degree === 0) queue.push(nodeId)
    }

    const sorted: string[] = []
    while (queue.length > 0) {
      const nodeId = queue.shift()!
      sorted.push(nodeId)

      for (const neighbor of adjacency.get(nodeId) || []) {
        const newDegree = (inDegree.get(neighbor) || 0) - 1
        inDegree.set(neighbor, newDegree)
        if (newDegree === 0) queue.push(neighbor)
      }
    }

    return sorted
  }
}
```

### 3.3 约束冲突解决策略

```typescript
// 冲突解决优先级
const STRENGTH_PRIORITY: Record<ConstraintStrength, number> = {
  hard: 0,
  soft: 1,
  weak: 2,
}

// 冲突解决算法
export function resolveConflicts(
  constraints: Constraint[],
  currentValues: ResolvedValues
): ResolvedValues {
  // 1. 过滤掉冲突的硬约束
  const validConstraints = filterNonConflictingHard(constraints)

  // 2. 对软约束使用加权平均
  const softConstraints = validConstraints.filter(c => c.strength === 'soft')
  const weightedValues = applyWeightedSoftConstraints(softConstraints, currentValues)

  // 3. 应用剩余约束
  return applyAllConstraints(validConstraints, weightedValues)
}

// 示例: 当按钮宽度有多个约束时
// - 硬约束: width >= 100
// - 软约束: width = frame.width * 0.3 (weight: 0.8)
// - 软约束: width = frame.width * 0.25 (weight: 0.2)
// 结果: width = frame.width * (0.3 * 0.8 + 0.25 * 0.2) / (0.8 + 0.2) = frame.width * 0.29
```

---

## 4. 与 tldraw 集成方案

### 4.1 自定义 Shape 扩展

```typescript
// src/constraints/shapeExtension.ts

import { Editor, TLShape, T } from 'tldraw'

// 为支持约束的 Shape 添加扩展属性
export interface ConstraintShapeMeta extends CanvasShapeMeta {
  constraints?: Constraint[]
  constraintSourceId?: string  // 作为约束的来源节点
  formulaOverrides?: {
    width?: FormulaExpression
    height?: FormulaExpression
    x?: FormulaExpression
    y?: FormulaExpression
  }
}

// 创建约束感知的新 Shape 类型
export function createConstrainedShape(
  editor: Editor,
  baseShape: TLShape,
  constraints: Constraint[]
): TLShapePartial {
  return {
    id: baseShape.id,
    type: baseShape.type,
    meta: {
      ...(baseShape.meta || {}),
      constraints,
      constraintSourceId: baseShape.id,
    } as ConstraintShapeMeta,
  }
}

// 约束更新 Hook
export function useConstraintUpdater(editor: Editor) {
  const updateFromConstraints = useCallback((shapeId: string) => {
    const shape = editor.getShape(shapeId)
    if (!shape) return

    const meta = shape.meta as ConstraintShapeMeta
    if (!meta?.constraints?.length) return

    const solver = new ConstraintSolver(/* 获取 frame info */)
    const result = solver.solve()

    if (result.status === 'resolved') {
      editor.updateShape({
        id: shapeId,
        type: shape.type,
        x: result.values.x,
        y: result.values.y,
        props: {
          ...shape.props,
          w: result.values.width,
          h: result.values.height,
        },
        meta: {
          ...meta,
          constraintResolved: true,
        },
      } as TLShapePartial)
    }
  }, [editor])

  return { updateFromConstraints }
}
```

### 4.2 约束编辑器 UI 扩展

```typescript
// src/constraints/ui/ConstraintPanel.tsx

interface ConstraintPanelProps {
  editor: Editor
  selectedShapeId: string
  onClose: () => void
}

export function ConstraintPanel({ editor, selectedShapeId, onClose }: ConstraintPanelProps) {
  const [constraints, setConstraints] = useState<Constraint[]>([])
  const [formulaInput, setFormulaInput] = useState('')

  // 加载当前 Shape 的约束
  useEffect(() => {
    const shape = editor.getShape(selectedShapeId)
    const meta = shape?.meta as ConstraintShapeMeta
    setConstraints(meta?.constraints || [])
  }, [editor, selectedShapeId])

  // 添加新约束
  const addConstraint = useCallback((type: ConstraintType) => {
    const newConstraint: Constraint = {
      id: `constraint-${Date.now()}`,
      type,
      strength: 'soft',
      sourceId: selectedShapeId,
      priority: constraints.length,
      // 根据类型添加特定属性...
    }

    const shape = editor.getShape(selectedShapeId)
    if (shape) {
      editor.updateShape({
        id: selectedShapeId,
        type: shape.type,
        meta: {
          ...shape.meta,
          constraints: [...constraints, newConstraint],
        },
      } as TLShapePartial)
    }

    setConstraints(prev => [...prev, newConstraint])
  }, [editor, selectedShapeId, constraints])

  // 解析公式输入
  const parseFormula = useCallback((input: string): FormulaExpression | null => {
    try {
      return parseFormulaString(input)
    } catch (error) {
      console.error('Invalid formula:', error)
      return null
    }
  }, [])

  // 应用公式约束
  const applyFormula = useCallback((property: 'width' | 'height' | 'x' | 'y') => {
    const parsed = parseFormula(formulaInput)
    if (!parsed) return

    const shape = editor.getShape(selectedShapeId)
    if (!shape) return

    const meta = shape.meta as ConstraintShapeMeta || {}
    const formulaConstraint: FormulaConstraint = {
      id: `formula-${Date.now()}`,
      type: 'formula',
      strength: 'hard',
      sourceId: selectedShapeId,
      priority: 0,
      expression: parsed,
    }

    editor.updateShape({
      id: selectedShapeId,
      type: shape.type,
      meta: {
        ...meta,
        formulaOverrides: {
          ...meta.formulaOverrides,
          [property]: parsed,
        },
        constraints: [
          ...(meta.constraints || []),
          formulaConstraint,
        ],
      },
    } as TLShapePartial)
  }, [editor, selectedShapeId, formulaInput, parseFormula])

  return (
    <div className="constraint-panel">
      <h3>约束设置</h3>

      <section>
        <h4>公式约束</h4>
        <input
          type="text"
          placeholder="e.g., frame.width * 0.3"
          value={formulaInput}
          onChange={(e) => setFormulaInput(e.target.value)}
        />
        <div className="formula-buttons">
          <button onClick={() => applyFormula('width')}>应用为宽度</button>
          <button onClick={() => applyFormula('height')}>应用为高度</button>
          <button onClick={() => applyFormula('x')}>应用为 X</button>
          <button onClick={() => applyFormula('y')}>应用为 Y</button>
        </div>
      </section>

      <section>
        <h4>空间约束</h4>
        <button onClick={() => addConstraint('spatial')}>添加对齐约束</button>
      </section>

      <section>
        <h4>已添加约束</h4>
        <ul>
          {constraints.map((c, i) => (
            <li key={c.id}>
              {c.type} ({c.strength})
              <button onClick={() => removeConstraint(c.id)}>×</button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
```

### 4.3 约束系统与布局系统的桥接

```typescript
// src/constraints/bridge.ts

// 约束系统 -> tldraw 更新
export function applyConstraintsToTldraw(
  editor: Editor,
  solver: ConstraintSolver,
  frameId: string
): void {
  editor.batch(() => {
    const result = solver.solve()

    if (result.status !== 'resolved') {
      console.warn('Constraint resolution failed:', result)
      return
    }

    // 应用到每个受影响的节点
    for (const [nodeId, values] of result.resolvedNodes) {
      const shape = editor.getShape(nodeId)
      if (!shape) continue

      editor.updateShape({
        id: nodeId,
        type: shape.type,
        x: values.x,
        y: values.y,
        props: {
          ...shape.props,
          w: values.width,
          h: values.height,
        },
      } as TLShapePartial)
    }
  })
}

// tldraw 变更 -> 标记约束 dirty
export function onTldrawShapeChange(
  editor: Editor,
  shapeId: string,
  onMarkDirty: (nodeId: string) => void
): void {
  const shape = editor.getShape(shapeId)
  const meta = shape?.meta as ConstraintShapeMeta

  if (meta?.constraints?.length) {
    // 用户手动修改了有约束的 Shape
    // 可以选择：1) 覆盖约束 2) 提示冲突 3) 自动调整其他节点
    if (!meta.constraintResolved) {
      onMarkDirty(shapeId)
    }
  }
}
```

---

## 5. 商品图主体识别技术方案

### 5.1 多层次检测策略

```
┌─────────────────────────────────────────────────────────────┐
│                    商品图主体识别流程                         │
├─────────────────────────────────────────────────────────────┤
│  Layer 1: 快速预检 (10-50ms)                                 │
│  ├── 边缘检测 (Sobel/Canny)                                  │
│  ├── 亮度/对比度分布分析                                      │
│  └── 主体区域候选框生成                                       │
├─────────────────────────────────────────────────────────────┤
│  Layer 2: 深度分析 (50-200ms) - 仅在预检不确定时触发          │
│  ├── 语义分割 (U-Net / DeepLabV3)                          │
│  ├── 连通域分析                                              │
│  └── 主体边界精化                                            │
├─────────────────────────────────────────────────────────────┤
│  Layer 3: 透视/几何特征提取 (20-100ms)                        │
│  ├── 霍夫变换检测直线 (用于包装盒边缘)                        │
│  ├── 角点检测 (Harris / ORB)                                │
│  └── 轮廓拟合成矩形/多边形                                   │
└─────────────────────────────────────────────────────────────┘
```

### 5.2 快速预检：边缘与区域分析

```typescript
// src/constraints/productDetection/quickScan.ts

interface ScanResult {
  mainRegion: { x: number; y: number; width: number; height: number } | null
  confidence: number
  method: 'edge' | 'color' | 'combined'
  processingTime: number
}

// Sobel 边缘检测 + 形态学操作
export async function detectMainRegionByEdge(
  imageData: ImageData,
  options: {
    edgeThreshold?: number
    minRegionArea?: number
    maxAspectRatio?: number
  } = {}
): Promise<ScanResult> {
  const { edgeThreshold = 40, minRegionArea = 0.02, maxAspectRatio = 3 } = options

  const width = imageData.width
  const height = imageData.height

  // 1. 转灰度 + Sobel 边缘检测
  const grayscale = toGrayscale(imageData)
  const edges = sobelEdgeDetection(grayscale)

  // 2. 二值化
  const binary = thresholdBinary(edges, edgeThreshold)

  // 3. 形态学闭操作（连接断裂的边缘）
  const closed = morphologicalClose(binary, 3)

  // 4. 连通域标记
  const labels = connectedComponentLabeling(closed)

  // 5. 筛选主体候选区域
  const totalPixels = width * height
  const minArea = totalPixels * minRegionArea

  const regions = labels
    .filter(region => region.area >= minArea)
    .filter(region => {
      const aspect = region.width / region.height
      return aspect <= maxAspectRatio && aspect >= 1 / maxAspectRatio
    })
    .sort((a, b) => b.area - a.area)

  if (regions.length === 0) {
    return { mainRegion: null, confidence: 0, method: 'edge', processingTime: 0 }
  }

  const mainRegion = regions[0]
  const confidence = Math.min(1, mainRegion.area / (totalPixels * 0.5))

  return {
    mainRegion: {
      x: mainRegion.boundingBox.x / width,
      y: mainRegion.boundingBox.y / height,
      width: mainRegion.boundingBox.width / width,
      height: mainRegion.boundingBox.height / height,
    },
    confidence,
    method: 'edge',
    processingTime: performance.now() - startTime,
  }
}

// Sobel 边缘检测
function sobelEdgeDetection(grayscale: Uint8ClampedArray): Float32Array {
  const sobelX = [-1, 0, 1, -2, 0, 2, -1, 0, 1]
  const sobelY = [-1, -2, -1, 0, 0, 0, 1, 2, 1]

  const edges = new Float32Array(grayscale.length)

  for (let y = 1; y < grayscale.height - 1; y++) {
    for (let x = 1; x < grayscale.width - 1; x++) {
      let gx = 0, gy = 0

      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          const pixel = grayscale[(y + ky) * grayscale.width + (x + kx)]
          gx += sobelX[(ky + 1) * 3 + (kx + 1)] * pixel
          gy += sobelY[(ky + 1) * 3 + (kx + 1)] * pixel
        }
      }

      edges[y * grayscale.width + x] = Math.sqrt(gx * gx + gy * gy)
    }
  }

  return edges
}
```

### 5.3 深度分割模型

```typescript
// src/constraints/productDetection/segmentation.ts

// WebNN / TensorFlow.js 集成
// 推荐使用预训练模型: DeepLabV3 / U-Net (转换为 TFJS 格式)

interface SegmentationResult {
  mask: Uint8ClampedArray  // 分割掩码
  boundingBox: { x: number; y: number; width: number; height: number }
  contours: Array<{ x: number; y: number }[]>
  confidence: number
}

// 使用 WebNN 执行分割模型
export async function segmentProduct(
  imageElement: HTMLImageElement,
  modelPath: string = '/models/deeplabv3/model.json'
): Promise<SegmentationResult> {
  // 动态加载 TensorFlow.js
  const tf = await import('@tensorflow/tfjs')

  // 加载预训练分割模型
  const model = await tf.loadLayersModel(modelPath)

  // 预处理: 缩放到模型输入尺寸, 归一化
  const inputSize = 513  // DeepLabV3 默认输入
  const input = tf.browser.fromPixels(imageElement)
  const resized = tf.image.resizeBilinear(input, [inputSize, inputSize])
  const normalized = resized.div(255.0).expandDims(0)

  // 推理
  const output = model.predict(normalized) as tf.Tensor
  const maskData = await output.data()

  // 后处理: Argmax 获取类别, 提取主体掩码
  const mask = extractMainBodyMask(maskData, inputSize, imageElement.width)

  // 清理 TensorFlow 内存
  tf.dispose([input, resized, normalized, output])

  return mask
}

// 提取主体掩码并计算边界
function extractMainBodyMask(
  predictions: Float32Array,
  inputSize: number,
  originalWidth: number
): SegmentationResult {
  const mask = new Uint8ClampedArray(originalWidth * originalWidth * 4)
  const scale = originalWidth / inputSize

  let minX = originalWidth, minY = originalWidth, maxX = 0, maxY = 0
  let pixelCount = 0

  for (let y = 0; y < inputSize; y++) {
    for (let x = 0; x < inputSize; x++) {
      const idx = (y * inputSize + x)
      const classId = argmax(predictions.slice(idx * 21, (idx + 1) * 21))  // 假设21类

      if (classId === 0) {  // 假设 class 0 是背景, 其余是主体
        const scaledX = Math.floor(x * scale)
        const scaledY = Math.floor(y * scale)

        // 标记为白色
        mask[(scaledY * originalWidth + scaledX) * 4] = 255
        mask[(scaledY * originalWidth + scaledX) * 4 + 1] = 255
        mask[(scaledY * originalWidth + scaledX) * 4 + 2] = 255
        mask[(scaledY * originalWidth + scaledX) * 4 + 3] = 255

        minX = Math.min(minX, scaledX)
        minY = Math.min(minY, scaledY)
        maxX = Math.max(maxX, scaledX)
        maxY = Math.max(maxY, scaledY)
        pixelCount++
      }
    }
  }

  return {
    mask,
    boundingBox: {
      x: minX / originalWidth,
      y: minY / originalWidth,
      width: (maxX - minX) / originalWidth,
      height: (maxY - minY) / originalWidth,
    },
    contours: extractContours(mask, originalWidth, originalWidth),
    confidence: pixelCount / (originalWidth * originalWidth),
  }
}
```

### 5.4 几何特征提取（透视/角点）

```typescript
// src/constraints/productDetection/geometry.ts

interface GeometricFeatures {
  corners: Array<{ x: number; y: number; type: 'product' | 'packaging' | 'logo' }>
  edges: Array<{ start: Point; end: Point; confidence: number }>
  vanishingPoints: Array<{ x: number; y: number; confidence: number }>
  boundingBox: { x: number; y: number; width: number; height: number; rotation: number }
}

// Harris 角点检测
export function detectProductCorners(imageData: ImageData): GeometricFeatures {
  const gray = toGrayscale(imageData)

  // 1. 计算Harris响应
  const corners = harrisCornerDetector(gray, {
    threshold: 10000,
    blockSize: 2,
    k: 0.04,
  })

  // 2. 筛选并聚类
  const clustered = clusterCorners(corners, { minDistance: 20 })

  // 3. 检测矩形/包装盒边缘（霍夫变换）
  const lines = probabilisticHoughTransform(gray, {
    threshold: 50,
    minLineLength: 50,
    maxLineGap: 10,
  })

  // 4. 计算消失点
  const vanishingPoints = estimateVanishingPoints(lines)

  // 5. 生成边界框
  const boundingBox = fitMinimumAreaRectangle(clustered)

  return {
    corners: clustered.map(c => ({ x: c.x / imageData.width, y: c.y / imageData.height, type: 'product' })),
    edges: lines.map(l => ({
      start: { x: l.x1 / imageData.width, y: l.y1 / imageData.height },
      end: { x: l.x2 / imageData.width, y: l.y2 / imageData.height },
      confidence: l.confidence,
    })),
    vanishingPoints,
    boundingBox: {
      x: boundingBox.center.x / imageData.width,
      y: boundingBox.center.y / imageData.height,
      width: boundingBox.width / imageData.width,
      height: boundingBox.height / imageData.height,
      rotation: boundingBox.angle,
    },
  }
}

// Harris 角点检测器
function harrisCornerDetector(
  grayscale: Uint8ClampedArray,
  options: { threshold: number; blockSize: number; k: number }
): Array<{ x: number; y: number; score: number }> {
  const { threshold, blockSize, k } = options
  const width = grayscale.width
  const height = grayscale.height

  // 1. 计算梯度
  const Ix = computeGradient(grayscale, 'x')
  const Iy = computeGradient(grayscale, 'y')

  // 2. 计算 Ixx, Iyy, Ixy
  const Ixx = multiply(Ix, Ix)
  const Iyy = multiply(Iy, Iy)
  const Ixy = multiply(Ix, Iy)

  // 3. 高斯平滑
  const IxxSmooth = gaussianBlur(Ixx, 2)
  const IyySmooth = gaussianBlur(Iyy, 2)
  const IxySmooth = gaussianBlur(Ixy, 2)

  // 4. 计算 Harris 响应 R = det - k * trace^2
  const corners: Array<{ x: number; y: number; score: number }> = []

  for (let y = blockSize; y < height - blockSize; y++) {
    for (let x = blockSize; x < width - blockSize; x++) {
      const sumXX = IxxSmooth[y * width + x]
      const sumYY = IyySmooth[y * width + x]
      const sumXY = IxySmooth[y * width + x]

      const det = sumXX * sumYY - sumXY * sumXY
      const trace = sumXX + sumYY
      const R = det - k * trace * trace

      if (R > threshold) {
        corners.push({ x, y, score: R })
      }
    }
  }

  // 按分数排序，返回前 N 个
  return corners.sort((a, b) => b.score - a.score).slice(0, 50)
}
```

### 5.5 综合检测 API

```typescript
// src/constraints/productDetection/detector.ts

export interface ProductDetectionResult {
  mainRegion: {
    boundingBox: { x: number; y: number; width: number; height: number }
    mask: ImageData | null
    confidence: number
  }
  geometry: GeometricFeatures | null
  textRegions: Array<{ rect: Rect; quality: number }>
  mockupPoints: {
    corners: MockupCorner[]
    suggestedMesh: MeshPoint[]
  }
  processingTime: number
  method: 'edge' | 'ai' | 'hybrid'
}

export class ProductDetector {
  private edgeModel: EdgeDetectionModel | null = null
  private segmentationModel: SegmentationModel | null = null

  async detect(imageElement: HTMLImageElement): Promise<ProductDetectionResult> {
    const startTime = performance.now()
    const imageData = await this.getImageData(imageElement)

    // Step 1: 快速边缘检测
    const edgeResult = await detectMainRegionByEdge(imageData)

    // Step 2: 如果边缘检测置信度低，使用 AI 分割
    let mainRegion = edgeResult.mainRegion
    let mask = null
    let method: 'edge' | 'ai' | 'hybrid' = 'edge'

    if (edgeResult.confidence < 0.6 && this.segmentationModel) {
      const segResult = await this.segmentProduct(imageElement)
      mainRegion = segResult.boundingBox
      mask = segResult.mask
      method = 'ai'
    } else if (edgeResult.confidence < 0.85 && this.segmentationModel) {
      // 混合模式：先用边缘，再用 AI 精化
      const refined = await this.refineWithAI(imageElement, edgeResult.mainRegion)
      mainRegion = refined.boundingBox
      mask = refined.mask
      method = 'hybrid'
    }

    // Step 3: 提取几何特征（角点、边缘）
    const geometry = this.detectProductCorners(imageData, mainRegion)

    // Step 4: 查找文字区域
    const textRegions = this.findTextRegions(imageData, mainRegion)

    // Step 5: 生成 Mockup 建议点
    const mockupPoints = this.generateMockupSuggestions(mainRegion, geometry)

    return {
      mainRegion: {
        boundingBox: mainRegion,
        mask,
        confidence: edgeResult.confidence,
      },
      geometry,
      textRegions,
      mockupPoints,
      processingTime: performance.now() - startTime,
      method,
    }
  }

  // 生成 Mockup 建议点
  private generateMockupSuggestions(
    mainRegion: { x: number; y: number; width: number; height: number },
    geometry: GeometricFeatures | null
  ): { corners: MockupCorner[]; suggestedMesh: MeshPoint[] } {
    const baseWidth = mainRegion.width
    const baseHeight = mainRegion.height

    // 如果检测到角点，使用实际角点
    if (geometry?.corners.length >= 4) {
      return {
        corners: geometry.corners.slice(0, 4).map(c => ({
          x: c.x * baseWidth + mainRegion.x,
          y: c.y * baseHeight + mainRegion.y,
        })),
        suggestedMesh: this.generateMeshFromCorners(geometry.corners),
      }
    }

    // 默认使用矩形区域
    return {
      corners: [
        { x: mainRegion.x + baseWidth * 0.1, y: mainRegion.y + baseHeight * 0.1 },
        { x: mainRegion.x + baseWidth * 0.9, y: mainRegion.y + baseHeight * 0.1 },
        { x: mainRegion.x + baseWidth * 0.9, y: mainRegion.y + baseHeight * 0.9 },
        { x: mainRegion.x + baseWidth * 0.1, y: mainRegion.y + baseHeight * 0.9 },
      ],
      suggestedMesh: [
        { x: mainRegion.x + baseWidth * 0.5, y: mainRegion.y + baseHeight * 0.1 },
        { x: mainRegion.x + baseWidth * 0.9, y: mainRegion.y + baseHeight * 0.5 },
        { x: mainRegion.x + baseWidth * 0.5, y: mainRegion.y + baseHeight * 0.9 },
        { x: mainRegion.x + baseWidth * 0.1, y: mainRegion.y + baseHeight * 0.5 },
        { x: mainRegion.x + baseWidth * 0.5, y: mainRegion.y + baseHeight * 0.5 },
      ],
    }
  }
}
```

---

## 6. 约束求解系统文件结构

```
src/
├── constraints/
│   ├── index.ts                      # 导出入口
│   ├── types.ts                      # 核心类型定义
│   ├── solver.ts                     # 约束求解器
│   ├── parser/
│   │   ├── index.ts                  # 解析器入口
│   │   ├── formulaParser.ts          # 公式解析器
│   │   ├── spatialParser.ts          # 空间约束解析
│   │   └── visualParser.ts           # 可视约束解析
│   ├── graph/
│   │   ├── index.ts                  # 图操作入口
│   │   ├── builder.ts                # 约束图构建器
│   │   ├── topologicalSort.ts        # 拓扑排序
│   │   └── cycleDetector.ts          # 循环检测
│   ├── resolver/
│   │   ├── index.ts                  # 求解器入口
│   │   ├── spatialResolver.ts        # 空间约束求解
│   │   ├── formulaResolver.ts        # 公式约束求解
│   │   ├── visualResolver.ts         # 可视约束求解
│   │   └── alignmentResolver.ts      # 对齐约束求解
│   ├── bridge.ts                     # tldraw 桥接
│   ├── shapeExtension.ts             # Shape 扩展
│   └── ui/
│       ├── ConstraintPanel.tsx       # 约束编辑面板
│       ├── FormulaInput.tsx           # 公式输入组件
│       └── ConstraintList.tsx         # 约束列表组件
│   └── productDetection/
│       ├── index.ts                  # 检测器入口
│       ├── detector.ts                # 综合检测器
│       ├── quickScan.ts               # 快速边缘检测
│       ├── segmentation.ts           # AI 分割模型
│       ├── geometry.ts                # 几何特征提取
│       └── mockupSuggestions.ts      # Mockup 建议生成
```

---

## 7. 推荐第三方库

| 功能 | 推荐库 | 用途 |
|------|--------|------|
| **公式解析** | `mathjs` 或 `moo` + 手写解析器 | 解析参数化公式 |
| **语义分割** | `@tensorflow/tfjs` + DeepLabV3 模型 | 浏览器端图像分割 |
| **约束求解** | 自行实现（业务简单，引入会增加体积） | 通用约束图求解 |
| **几何计算** | `gl-matrix` | 向量/矩阵运算 |
| **边缘检测** | 自行实现 Sobel/Canny | 轻量级边缘检测 |

**轻量化方案**（推荐 MVP）：
- 公式解析：使用正则 + 递归下降 parser（~200 行代码）
- 语义分割：先用 Sobel 边缘检测，AI 分割作为可选增强
- 约束求解：拓扑排序 + 增量更新

---

## 8. 实现优先级

### Phase 1: MVP（1-2 周）
1. 扩展现有的 `PercentageConstraint` → 支持公式表达
2. 实现简单的公式解析器（支持四则运算 + 引用）
3. 重构 `editorLayout.ts` 的布局逻辑，接入约束求解器
4. 支持 `width = frame.width * 0.3` 这类公式约束

### Phase 2: 增强（2-3 周）
1. 商品图主体识别（边缘检测 + 连通域）
2. 可视约束系统（图内文字安全区分析）
3. 对齐约束与分布约束
4. 约束冲突 UI 提示

### Phase 3: 智能化（3-4 周）
1. 集成 TensorFlow.js 语义分割模型
2. AI 驱动的智能排版建议
3. 透视检测 + 自动 Mockup 建议
4. 约束系统可视化编辑器

---

## 9. 关键技术点

### 9.1 循环依赖检测
```
使用 Kahn 算法进行拓扑排序时，若最终排序结果包含的节点数 < 图中节点总数，
说明存在循环依赖，此时需要标记并提示用户。
```

### 9.2 增量更新策略
```
当 Frame 尺寸变化时：
1. 只标记受影响的节点为 dirty
2. 从拓扑排序结果中找到 dirty 节点的依赖链
3. 仅重算依赖链上的节点
4. 使用 requestAnimationFrame 批量应用更新
```

### 9.3 与 tldraw Undo/Redo 集成
```
约束解析结果 → tldraw updateShape
用户操作 → 标记约束 dirty → 重算 → updateShape

tldraw 自带 undo/redo 会自然覆盖约束变更，
无需额外处理。但如果需要 "撤销约束变更但不撤销位置"，
需要自定义 history 层级。
```

---

*文档版本: v1.0*  
*创建日期: 2026-05-19*  
*状态: 设计阶段*