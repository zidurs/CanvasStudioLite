# Canvas Studio Lite 需求文档

版本：1.0

日期：2026-05-17

项目代号：Canvas Studio Lite

产品定位：本地离线运行的电商视觉生产工具

---

## 1. 背景与目标

### 1.1 背景

电商商家在制作主图、SKU 图、详情页头图、营销长图和包装 Mockup 时，常见痛点包括：

- 平台尺寸多，重复改图成本高。
- 商品图、标题、卖点和标签排版依赖人工经验。
- 常规设计工具自由度高但效率低，小商家学习成本高。
- 在线工具依赖账号、网络和云端素材，不适合离线批量生产。
- 包装贴图、LOGO 贴合等 Mockup 工作需要额外软件，流程割裂。

Canvas Studio Lite 目标不是替代 Photoshop，也不是做在线 Canva，而是提供一个面向电商场景的结构化视觉生产工具。

### 1.2 产品目标

MVP 阶段用户只需要完成以下操作：

1. 上传商品图。
2. 上传贴图或 LOGO。
3. 输入标题、卖点、标签、价格等文案。
4. 选择平台尺寸或模板。
5. 系统自动生成图文排版。
6. 系统自动完成基础 Mockup 贴合。
7. 用户在画布上微调。
8. 导出 PNG/JPEG。

最终交付物应达到电商平台可直接使用的商品视觉素材标准。

### 1.3 核心价值

核心价值是“结构化视觉生产”，而不是“自由绘图”。

产品壁垒来自：

- Layout Engine：自动排版、自动留白、自动适配多尺寸。
- Typography Engine：中文标题、卖点和描述的自动字号、换行、字数控制。
- Mockup Engine：贴图透视变形、网格变形、蒙版和光影融合。
- Template DSL：以结构模板复用电商视觉版式。

---

## 2. 产品范围

### 2.1 MVP 必做

- 本地桌面应用。
- 无限画板。
- 多尺寸 Frame 画板。
- 图片上传与基础编辑。
- 文字添加与基础样式。
- 商品图自动排版。
- 中文文字自适应排版。
- 基础模板系统。
- 基础 Mockup 贴图。
- PNG/JPEG 导出。
- 本地项目保存。

### 2.2 MVP 不做

- AI 生图。
- 多人协作。
- 云端同步。
- 登录和账号系统。
- 模板商城。
- 视频编辑。
- Photoshop 级完整图层系统。
- 真实 3D 建模和物理渲染。
- 复杂印刷出版流程。

### 2.3 后续扩展

- PDF 导出。
- 批量生成。
- 多平台一键适配。
- SKU 矩阵图。
- 自动详情页长图。
- Mockup 模板库。
- AI 辅助卖点提取。
- AI 辅助布局建议。

---

## 3. 用户与场景

### 3.1 目标用户

- 中小电商商家。
- 店铺运营人员。
- 电商视觉设计师。
- 内容营销人员。
- 包装和品牌打样人员。

### 3.2 典型场景

#### 场景 A：制作淘宝主图

用户上传商品图，输入主标题、副标题和卖点，选择淘宝主图尺寸，系统自动生成居中商品图、顶部标题、底部卖点标签的排版，用户微调后导出 PNG。

#### 场景 B：一张图适配多个平台

用户完成 800×800 主图后，切换到抖音小店 1080×1440、小红书 1242×1660 等尺寸，系统根据百分比约束和布局规则自动重排元素。

#### 场景 C：包装 LOGO 贴图

用户上传产品包装图片和 LOGO，选择四角透视贴图模式，拖动贴图控制点到包装表面，系统完成透视变形、蒙版裁切和光影融合。

#### 场景 D：详情页头图

用户选择长图 Frame，上传商品图和多段卖点说明，系统根据模板生成主视觉、卖点区、参数区和 CTA 区，导出长图。

---

## 4. 信息架构

### 4.1 主界面布局

```plaintext
┌────────────────────────────────────────────┐
│ 顶部工具栏                                  │
│ 新建  导入  模板  自动排版  Mockup  导出     │
├───────────────┬────────────────────────────┤
│ 左侧素材栏     │ 无限画板                    │
│ 图片           │                            │
│ 文字           │ ┌──────────────────────┐   │
│ 模板           │ │ 当前 Frame            │   │
│ Mockup         │ │ 商品图 / 文案 / 贴图   │   │
│ 字体           │ └──────────────────────┘   │
├───────────────┴───────────────┬────────────┤
│ 底部状态栏                     │ 右侧属性栏 │
└───────────────────────────────┴────────────┘
```

### 4.2 核心对象

- Project：本地项目文件。
- Canvas：无限画布。
- Frame：具体导出画板。
- Shape：画布元素。
- Template：结构模板。
- Asset：图片、字体、贴图等素材。
- ExportTask：导出任务。

---

## 5. 核心流程

### 5.1 新建商品图

1. 用户点击“新建”。
2. 选择平台和尺寸。
3. 系统创建对应 Frame。
4. 用户上传商品图。
5. 用户输入文案。
6. 用户选择模板或点击自动排版。
7. 系统生成初始版式。
8. 用户微调元素。
9. 用户导出图片。

### 5.2 多尺寸适配

1. 用户复制当前 Frame。
2. 用户选择目标平台尺寸。
3. 系统按百分比约束重新计算元素位置和大小。
4. Layout Engine 根据新比例重算图文区域。
5. Typography Engine 重算字号、行高和换行。
6. 用户检查并微调。

### 5.3 Mockup 贴图

1. 用户上传产品底图。
2. 用户上传 LOGO 或设计稿。
3. 用户创建 MockupShape。
4. 用户拖动四角控制点贴合产品表面。
5. 系统执行 Perspective Warp。
6. 系统根据模板或用户编辑执行 Mesh Warp。
7. 系统应用 Mask Clipping。
8. 系统应用 Blend Mode 保留光影。
9. 用户导出最终图。

---

## 6. 功能需求

### 6.1 Frame 画板系统

#### 功能说明

Frame 是最终导出的画板单位。一个项目可包含多个 Frame，每个 Frame 可对应一个平台尺寸或一张详情页。

#### 预设尺寸

| 平台 | 类型 | 尺寸 |
|---|---|---|
| 淘宝 | 主图 | 800×800 |
| 淘宝 | 详情页 | 750×自定义高度 |
| 得物 | 商品图 | 1080×1440 |
| 抖音小店 | 商品图 | 1080×1440 |
| 微信小店 | 商品图 | 1080×1440 |
| 小红书 | 封面 | 1242×1660 |
| 自定义 | 任意尺寸 | 用户输入 |

#### 需求

- 支持创建、复制、删除、重命名 Frame。
- 支持修改 Frame 宽高。
- 支持 Frame 内元素随尺寸变化自动适配。
- 支持在无限画布上同时查看多个 Frame。
- 支持仅导出选中的 Frame。

#### 验收标准

- 用户可以在 3 步内创建一个淘宝主图 Frame。
- 修改 Frame 尺寸后，图片和文字不会丢失。
- Frame 导出结果与画板可见区域一致。

### 6.2 图片系统

#### 需求

- 支持导入 PNG、JPEG、WebP。
- 支持拖拽上传图片。
- 支持图片移动、缩放、旋转、裁切。
- 支持圆角、阴影、透明度。
- 支持图片蒙版。
- 支持将图片设为商品主图或贴图素材。

#### 验收标准

- 10MB 以内图片可正常导入和显示。
- 图片缩放和拖动过程保持流畅。
- 导出图片不出现明显模糊或位置偏移。

### 6.3 文字系统

#### 需求

- 支持主标题、副标题、卖点、标签、价格、详情描述。
- 支持字号、字重、颜色、行高、对齐、字距。
- 支持中文自动换行。
- 支持标点避头尾。
- 支持文本框自动高度。
- 支持文案超长提示和压缩策略。

#### 中文排版规则

- 标题优先保持语义完整。
- 主标题推荐 6 到 16 字。
- 卖点推荐 12 到 30 字。
- 详情描述推荐 50 到 100 字。
- 标点不得出现在行首。
- 标点不得孤立在上一行末尾形成不自然断句。

#### 验收标准

- 输入 6 到 16 字标题时，系统能在主标题区域内完整展示。
- 文案超过建议字数时，系统给出视觉提示。
- 切换画板尺寸后，文本不会溢出 Frame。

### 6.4 Typography Engine

#### 目标

根据画板尺寸、文本类型、可用区域和视觉权重，自动计算字号、行高、换行、留白和层级。

#### 字号计算

基础公式：

```plaintext
fontSize = baseSize × sqrt(canvasArea / baseArea)
```

系统需要结合以下因素进行修正：

- 文本区域宽高。
- 文本字符数。
- 文案层级。
- 平台尺寸比例。
- 最小字号和最大字号。
- 视觉密度阈值。

#### 需求

- 支持不同文本角色的默认字号区间。
- 支持字号自动缩放。
- 支持区域不足时降低字号、压缩字距或提示用户精简文案。
- 支持中文优先的断行策略。

#### 验收标准

- 同一模板在 800×800 和 1080×1440 尺寸下，标题视觉比例保持稳定。
- 文本区域调整后，文本能自动重新排版。
- 极短和极长文案都有可预测表现。

### 6.5 Layout Engine

#### 目标

自动生成商品图文结构，让非设计用户获得可用的初始排版。

#### 布局规则

- 使用 12 列 Grid。
- Frame 内保留安全边距。
- 商品主图优先占据视觉中心。
- 主标题优先放置在顶部、左侧或商品图留白区域。
- 卖点和标签避免遮挡商品主体。
- 元素之间保持最小间距。
- 优先避免文字贴边、图片拥挤和信息堆叠。

#### Percentage Constraint Layout

元素保存相对位置和尺寸：

```ts
type PercentConstraint = {
  xPercent: number
  yPercent: number
  widthPercent: number
  heightPercent: number
}
```

#### 需求

- 支持一键自动排版。
- 支持根据模板槽位放置元素。
- 支持切换尺寸后自动重排。
- 支持选中元素后的智能对齐和吸附。
- 支持自动留白计算。

#### 验收标准

- 上传一张商品图和三段文案后，系统能生成完整初始版式。
- 元素不会默认超出 Frame。
- 从方图切换到竖图后，主图、标题和卖点仍保持可读。

### 6.6 Template DSL

#### 目标

模板不是固定图片，而是结构模板。模板负责描述槽位、层级、布局规则和适配策略。

#### 示例

```json
{
  "id": "taobao_main_hero_01",
  "name": "淘宝主图 Hero 模板",
  "platform": "taobao",
  "frame": {
    "width": 800,
    "height": 800
  },
  "layout": {
    "type": "hero",
    "grid": 12,
    "safeMarginPercent": 0.06
  },
  "slots": {
    "mainImage": {
      "role": "product",
      "constraint": {
        "xPercent": 0.2,
        "yPercent": 0.26,
        "widthPercent": 0.6,
        "heightPercent": 0.5
      }
    },
    "title": {
      "role": "headline",
      "maxChars": 16
    },
    "subtitle": {
      "role": "subhead",
      "maxChars": 24
    },
    "tags": {
      "role": "badgeGroup",
      "maxItems": 4
    }
  }
}
```

#### 需求

- 支持模板列表。
- 支持按平台筛选模板。
- 支持模板应用到当前 Frame。
- 支持模板中的槽位绑定用户素材和文案。
- 支持模板随尺寸变化重算布局。

#### 验收标准

- 选择模板后，已上传素材能自动填入对应槽位。
- 切换模板不会删除用户原始素材。
- 模板应用失败时给出明确错误提示。

### 6.7 Mockup Engine

#### 目标

实现 2D 设计稿自动贴合产品表面，覆盖包装袋、瓶身、盒子、标签、手机壳和服装印花等常见电商场景。

#### 技术路线

不采用真实 3D 建模。MVP 使用 2.5D Surface Mapping：

```plaintext
Design Image
     ↓
Perspective Warp
     ↓
Mesh Warp
     ↓
Mask Clipping
     ↓
Shadow/Highlight Blend
     ↓
Final Mockup
```

#### MVP 功能

- 四边形透视贴图。
- 10×10 Mesh Warp。
- 贴图蒙版裁切。
- Blend Mode：multiply、overlay、soft light。
- 贴图透明度调整。
- 贴图控制点拖拽。

#### Mockup 模板结构

```json
{
  "id": "tea_package_01",
  "name": "茶叶包装袋",
  "surface": {
    "type": "quad",
    "points": []
  },
  "mesh": {
    "rows": 10,
    "cols": 10,
    "vertices": []
  },
  "mask": {},
  "shadow": {},
  "highlight": {},
  "blendMode": "multiply"
}
```

#### 验收标准

- 用户可以拖动四角控制点完成基础透视贴合。
- 贴图不会超出蒙版区域。
- 切换 Blend Mode 后能明显保留产品原有阴影或高光。
- MockupShape 可随 Frame 一起导出。

### 6.8 Shape 系统

#### 自定义 Shape

| Shape | 职责 |
|---|---|
| ProductImageShape | 商品图裁切、圆角、阴影、蒙版 |
| SmartTextShape | 自动字号、换行、文本区域适配 |
| AutoLayoutGroup | 元素自动排列和间距控制 |
| MockupShape | 透视贴图、Mesh Warp、Blend Mode |
| TemplateFrame | 模板槽位和导出区域 |

#### 验收标准

- Shape 可被选择、移动、缩放和删除。
- 自定义 Shape 的属性可在右侧属性栏编辑。
- 导出时自定义 Shape 能正确渲染。

### 6.9 导出系统

#### 支持格式

| 格式 | MVP | 用途 |
|---|---|---|
| PNG | 是 | 电商平台上传 |
| JPEG | 是 | 压缩预览和轻量上传 |
| PDF | 否 | 后续打印和方案输出 |

#### 需求

- 支持导出当前 Frame。
- 支持设置导出倍率。
- 支持透明背景 PNG。
- 支持 JPEG 质量设置。
- 支持导出前预览。
- 支持导出文件命名。

#### 验收标准

- 导出图片尺寸与 Frame 尺寸一致。
- PNG 透明背景可正常保留。
- JPEG 质量参数生效。

### 6.10 本地存储

#### 需求

- 支持保存项目。
- 支持恢复最近项目。
- 支持素材本地缓存。
- 支持模板本地读取。
- 支持离线使用。

#### 验收标准

- 断网状态下核心功能可用。
- 关闭应用后重新打开，最近项目可恢复。
- 用户素材不会被上传到云端。

---

## 7. 非功能需求

### 7.1 性能

- 画布缩放和拖动应保持流畅。
- 单个项目支持至少 10 个 Frame。
- 单个 Frame 支持至少 50 个元素。
- 10MB 以内图片导入后 2 秒内可见。
- 常规 800×800 PNG 导出应在 3 秒内完成。

### 7.2 可用性

- MVP 首屏直接进入工作台，不做营销落地页。
- 常用动作不超过 3 次点击。
- 自动排版失败时给出明确原因。
- 所有导出相关操作都可撤销或重新执行。

### 7.3 兼容性

- 优先支持 macOS 桌面。
- 架构保留 Windows 桌面兼容空间。
- 图片导入优先支持 PNG、JPEG、WebP。

### 7.4 隐私与离线

- 不需要账号登录。
- 不依赖服务端。
- 用户上传图片和项目文件仅保存在本地。
- 无网络时仍可新建、编辑、保存和导出。

---

## 8. 技术方案

### 8.1 技术选型

| 模块 | 技术 |
|---|---|
| 桌面化 | Electron |
| UI 框架 | React |
| 构建工具 | Vite |
| 无限画布 | tldraw SDK |
| 状态管理 | Zustand |
| 本地存储 | IndexedDB |
| 图片处理 | Sharp |
| PDF 导出 | pdf-lib |
| 字体解析 | OpenType.js |
| 贴图渲染 | PixiJS Mesh |

### 8.2 总体架构

```plaintext
Electron Desktop
 └── React App
      └── tldraw Editor
            ├── Frame System
            ├── Shape System
            ├── Layout Engine
            ├── Typography Engine
            ├── Mockup Engine
            ├── Template Engine
            ├── Export Engine
            └── Storage Engine
```

### 8.3 推荐目录结构

```plaintext
src/
 ├── app/
 ├── editor/
 ├── frames/
 ├── shapes/
 ├── layout/
 ├── typography/
 ├── mockup/
 ├── export/
 ├── templates/
 ├── assets/
 ├── storage/
 └── ui/
```

---

## 9. 数据结构草案

### 9.1 Frame

```ts
type Frame = {
  id: string
  name: string
  width: number
  height: number
  platform: string
  type: "main-image" | "detail" | "cover" | "custom"
  background: {
    color?: string
    transparent?: boolean
  }
}
```

### 9.2 TextStyle

```ts
type TextStyle = {
  fontFamily: string
  fontSize: number
  fontWeight: number
  lineHeight: number
  letterSpacing: number
  color: string
  align: "left" | "center" | "right"
}
```

### 9.3 SmartTextShape

```ts
type SmartTextShape = {
  id: string
  role: "title" | "subtitle" | "sellingPoint" | "tag" | "price" | "body"
  text: string
  style: TextStyle
  constraint: PercentConstraint
  maxChars?: number
  autoFit: boolean
}
```

### 9.4 ProductImageShape

```ts
type ProductImageShape = {
  id: string
  assetId: string
  role: "mainProduct" | "background" | "decoration"
  constraint: PercentConstraint
  crop?: {
    x: number
    y: number
    width: number
    height: number
  }
  radius?: number
  shadow?: string
  opacity: number
}
```

### 9.5 MockupShape

```ts
type MockupShape = {
  id: string
  productAssetId: string
  designAssetId: string
  surface: {
    type: "quad" | "mesh"
    points: Array<{ x: number; y: number }>
  }
  mesh?: {
    rows: number
    cols: number
    vertices: Array<{ x: number; y: number }>
  }
  maskAssetId?: string
  blendMode: "multiply" | "overlay" | "soft-light" | "normal"
  opacity: number
}
```

---

## 10. MVP 里程碑

### 阶段 1：可运行编辑器，1 到 2 周

目标：完成可运行 MVP 骨架。

范围：

- Electron + React + Vite 项目搭建。
- 接入 tldraw SDK。
- 创建 Frame。
- 上传图片。
- 添加文本。
- 拖拽、缩放、旋转。
- 导出 PNG。

验收：

- 用户可以从空项目制作并导出一张淘宝主图。

### 阶段 2：自动排版，2 到 4 周

目标：完成结构化排版能力。

范围：

- Layout Engine。
- Typography Engine。
- 12 列 Grid。
- Percentage Constraint Layout。
- 基础模板系统。
- 多尺寸适配。

验收：

- 同一套素材可以自动适配至少 3 种平台尺寸。

### 阶段 3：Mockup MVP，4 到 6 周

目标：完成基础商品贴图能力。

范围：

- Perspective Warp。
- 10×10 Mesh Warp。
- Mask Clipping。
- Blend Mode。
- MockupShape。

验收：

- 用户可以完成一个包装袋或盒子的 LOGO 贴图并导出。

### 阶段 4：生产增强，6 到 8 周

目标：提升效率和可交付质量。

范围：

- Mockup 模板库。
- 批量导出。
- PDF 导出。
- 字体管理。
- 详情页长图模板。

验收：

- 用户可以一次导出多个 Frame。
- 至少提供 5 个可用结构模板和 3 个 Mockup 模板。

---

## 11. 成功指标

### MVP 指标

- 新用户 5 分钟内完成第一张商品图。
- 常见主图制作步骤控制在 8 步以内。
- 自动排版初稿可用率达到 70% 以上。
- 单张 PNG 导出成功率达到 95% 以上。
- 断网状态核心功能可用率达到 100%。

### 质量指标

- 导出尺寸准确。
- 文本不溢出。
- 元素不默认越界。
- 项目关闭后可恢复。
- Mockup 贴图不穿出蒙版。

---

## 12. 风险与对策

| 风险 | 影响 | 对策 |
|---|---|---|
| tldraw 自定义 Shape 导出受限 | 影响 Mockup 和导出一致性 | 早期验证自定义 Shape 渲染和导出链路 |
| 中文排版复杂 | 影响视觉质量 | 先实现规则系统，再逐步优化语义断行 |
| Mockup 网格变形开发成本高 | 影响排期 | MVP 先做四角透视，Mesh Warp 作为阶段 3 |
| 大图性能压力 | 影响编辑流畅度 | 使用缩略图预览，导出时再使用原图 |
| 模板过早复杂化 | 拖慢 MVP | 第一阶段仅支持少量内置结构模板 |

---

## 13. 第一版开发优先级

### P0

- 项目创建和保存。
- tldraw 无限画布。
- Frame 创建和尺寸设置。
- 图片上传。
- 文本添加。
- PNG 导出。
- 基础自动排版。

### P1

- Typography Engine。
- 模板系统。
- 多尺寸适配。
- JPEG 导出。
- 基础 Mockup 透视贴图。
- 本地素材管理。

### P2

- Mesh Warp。
- Mask Clipping。
- Blend Mode。
- 批量导出。
- PDF 导出。
- 字体管理。

---

## 14. 验收清单

- 能创建 800×800 淘宝主图 Frame。
- 能上传商品图并在 Frame 内移动、缩放。
- 能输入主标题、副标题和卖点。
- 能点击自动排版生成可用初稿。
- 能切换到 1080×1440 竖图并自动适配。
- 能创建四角透视 Mockup 贴图。
- 能导出 PNG，尺寸与 Frame 一致。
- 断网状态下能完成新建、编辑、保存、导出。
- 关闭应用后能恢复最近项目。

---

## 15. 产品一句话

Canvas Studio Lite 是一个本地离线运行的电商商品图自动排版与 Mockup 工作台，帮助用户用结构化流程高效生成多平台可用的商品视觉素材。
