# 电商商品图智能排版系统（基于 tldraw SDK）PRD

## 项目代号

**Canvas Studio Lite**

---

# 一、项目定位

## 产品定义

一个：

> “离线版 Canva + 无限画板 + 自动排版引擎”

专注：

# 电商商品图智能排版

支持：

- 淘宝
    
- 得物
    
- 微信小店
    
- 抖音小店
    
- 小红书商品图
    
- 电商详情页
    
- SKU图
    
- 主图
    
- 营销长图
    

核心：

- 不做 AI 生图
    
- 不依赖云端
    
- 不做多人协同
    
- 不做复杂设计工具
    

只解决：

# “商品图高效率结构化排版”

---

# 二、项目目标

## MVP目标（第一阶段）

用户只需要：

1. 上传商品图片
    
2. 输入文案
    
3. 选择尺寸
    
4. 自动生成排版
    
5. 手动微调
    
6. 导出图片
    

即可完成：

# 专业级电商商品图

---

# 三、核心设计理念

## 1. 功能极简

只做：

- 图片
    
- 文字
    
- 自动布局
    
- 导出
    

不做：

- 视频
    
- AI绘图
    
- PS级图层系统
    
- 协同
    
- 云端
    

---

## 2. 离线优先

系统必须：

- 完全本地运行
    
- 无网络可用
    
- 不依赖服务端
    
- 无账号体系
    

---

## 3. 自动排版优先

核心竞争力：

# Auto Layout Engine（自动布局引擎）

而不是：

- UI
    
- 模板数量
    
- AI生成
    

---

# 四、技术架构（最佳实践）

# 技术选型

|模块|技术|
|---|---|
|画布引擎|tldraw SDK|
|UI框架|React|
|渲染层|tldraw Canvas|
|状态管理|Zustand|
|桌面化|Electron|
|数据存储|IndexedDB|
|图片处理|Sharp（Node层）|
|导出PDF|pdf-lib|
|打包|Vite|
|字体处理|OpenType.js|

---

# 为什么选择 tldraw SDK

## 优势

### 1. 原生无限画布

无需自己实现：

- 缩放
    
- 平移
    
- 世界坐标
    
- Camera
    
- 虚拟化
    

---

### 2. 高性能

适合：

- 多图层
    
- 大尺寸电商图
    
- 长图
    

---

### 3. 可扩展 Shape 系统

可以自定义：

```plaintext
ProductImageShape
TextBlockShape
AutoLayoutGroup
TemplateFrame
```

---

### 4. 天然适合“设计工具”

比：

- Fabric.js
    
- Konva
    
- DOM编辑器
    

更适合。

---

# 五、系统架构设计

# 总体架构

```plaintext
Electron
 └── React
      └── tldraw Editor
            ├── Shape System
            ├── Layout Engine
            ├── Export Engine
            ├── Template Engine
            └── Typography Engine
```

---

# 六、核心模块设计

# 1. 无限画布系统

## 功能

支持：

- 无限缩放
    
- 无限拖拽
    
- 画板嵌套
    
- 多尺寸画板
    
- 画板复制
    

---

## 画板（Frame）机制

每个商品图：

```plaintext
一个 Frame
```

例如：

```plaintext
淘宝主图
1080×1080

详情页
750×3000

抖音商品图
1080×1440
```

---

# 2. 尺寸系统

## 预设尺寸

### 电商平台预设

|平台|类型|尺寸|
|---|---|---|
|淘宝|主图|800×800|
|淘宝|详情页|750×不限|
|得物|商品图|1080×1440|
|抖音小店|商品图|1080×1440|
|微信小店|商品图|1080×1440|
|小红书|封面|1242×1660|

---

## 自定义尺寸

支持：

```plaintext
任意宽高
```

例如：

```plaintext
1919×777
```

---

# 七、核心需求（重点）

# 智能尺寸缩放系统

## 需求

用户修改尺寸后：

- 所有元素自动缩放
    
- 保持视觉比例
    
- 自动调整字号
    
- 自动调整间距
    

---

## 设计方案

采用：

# Percentage Constraint Layout

每个元素：

```ts
{
  xPercent: 0.12,
  yPercent: 0.08,

  widthPercent: 0.7,
  heightPercent: 0.3
}
```

---

## 优势

实现：

- 非规则尺寸缩放
    
- 自适应布局
    
- 保持视觉稳定
    

---

# 八、文字智能排版系统（核心）

# Typography Engine

这是系统灵魂。

---

## 功能目标

系统自动：

- 计算字号
    
- 控制字数
    
- 控制换行
    
- 控制行高
    
- 控制留白
    
- 自动适配尺寸
    

---

# 关键算法

## 1. 视觉密度算法

目标：

```plaintext
不同尺寸下保持视觉均衡
```

---

## 2. 字号动态计算

公式：

fontSize = baseSize \times \sqrt{\frac{canvasWidth \times canvasHeight}{baseWidth \times baseHeight}}

---

## 3. 自动字数限制

例如：

|区域高度|推荐字数|
|---|---|
|小区域|8~12字|
|中区域|20~40字|
|大区域|80字以内|

---

## 4. 中文自动断行

必须支持：

- 中文语义换行
    
- 标点避头尾
    
- 标题优先视觉居中
    

---

# 九、自动布局引擎（核心）

# Layout Engine

---

## 系统自动：

### 1. 主图识别

自动：

```plaintext
最大视觉区域
```

---

### 2. 标题区域

自动：

- 顶部
    
- 底部
    
- 左右布局
    

---

### 3. 留白计算

避免：

```plaintext
内容挤压
```

---

### 4. 图文层级

自动控制：

- 主标题
    
- 副标题
    
- 卖点
    
- 标签
    

视觉权重。

---

# 十、模板系统

# Template DSL

---

## 模板结构

```json
{
  "id": "taobao_main_01",

  "layout": {
    "type": "hero"
  },

  "slots": {
    "mainImage": {},
    "title": {},
    "subtitle": {},
    "tags": {}
  }
}
```

---

## 模板原则

模板不是：

```plaintext
固定图片
```

而是：

# “结构模板”

---

# 十一、Shape系统设计

# 自定义 Shape

---

## ProductImageShape

功能：

- 图片裁切
    
- 圆角
    
- 阴影
    
- 蒙版
    

---

## SmartTextShape

功能：

- 自动字号
    
- 自动换行
    
- 自动适配
    

---

## AutoLayoutGroup

功能：

- 自动排列
    
- 自适应间距
    

---

# 十二、导出系统

# 支持导出

|格式|用途|
|---|---|
|PNG|商品图|
|JPEG|压缩图|
|PDF|打印/方案|

---

## 导出方案

### PNG/JPEG

采用：

```plaintext
Canvas.toBlob()
```

---

### PDF

采用：

```plaintext
pdf-lib
```

---

# 十三、性能设计（重要）

# 为什么不用 DOM

因为：

- DOM 不适合无限画布
    
- 大量元素会卡顿
    
- 缩放性能差
    

---

# tldraw + Canvas优势

支持：

- GPU加速
    
- 虚拟化渲染
    
- 超大画布
    

---

# 十四、最佳开发实践（重点）

# 第一阶段（1~2周）

## 目标

完成：

# 可运行 MVP

---

## 功能

### 必须实现

- 无限画布
    
- 创建 Frame
    
- 上传图片
    
- 添加文字
    
- 拖拽缩放
    
- 导出 PNG
    

---

## 不做

- 模板商城
    
- AI
    
- 云同步
    
- 登录
    

---

# 第二阶段（2~4周）

## 实现：

- 自动布局
    
- 自动字号
    
- 智能留白
    
- 模板系统
    

---

# 第三阶段（4~8周）

## 实现：

- 批量生成
    
- 多尺寸适配
    
- PDF导出
    
- 字体系统
    

---

# 十五、最关键的开发策略

# 不要先做：

- UI美化
    
- 工具栏
    
- 动画
    
- 高级交互
    

---

# 必须先做：

# Layout Engine

因为：

这是：

```plaintext
真正壁垒
```

---

# 十六、推荐目录结构

```plaintext
src/
 ├── editor/
 ├── shapes/
 ├── layout/
 ├── typography/
 ├── export/
 ├── templates/
 ├── frames/
 ├── assets/
 └── storage/
```

---

# 十七、关键数据结构

## Frame

```ts
type Frame = {
  width: number
  height: number

  scaleMode: "fit" | "stretch"

  platform: string
}
```

---

## TextStyle

```ts
type TextStyle = {
  fontSize: number
  lineHeight: number
  letterSpacing: number
}
```

---

# 十八、未来扩展方向（后续）

后面可以扩展：

- 批量商品图
    
- SKU矩阵
    
- 一键换背景
    
- 自动商品卖点布局
    
- 电商详情页长图生成
    

但：

# 第一阶段绝对不要做。

---

# 十九、最终产品形态

一句话：

> “本地离线运行的电商商品图自动排版工作台”

不是：

- AI绘图
    
- Photoshop
    
- 在线设计平台
    

而是：

# “结构化视觉生产工具”

---

# 二十、最终开发建议（非常重要）

## 最优路线

### 先：

# tldraw SDK

实现：

- 无限画布
    
- Shape系统
    

---

### 再：

# 自研 Layout Engine

这是核心。

---

### 最后：

# 模板参数化

实现商业化。

---

# 二十一、推荐开源项目参考

## 无限画板

### [tldraw SDK](https://tldraw.dev/?utm_source=chatgpt.com)

---

## 排版引擎

### [Yoga Layout](https://www.yogalayout.dev/?utm_source=chatgpt.com)

---

## Electron

### [Electron](https://www.electronjs.org/?utm_source=chatgpt.com)

---

## 字体处理

### [OpenType.js](https://opentype.js.org/?utm_source=chatgpt.com)

---

## PDF导出

### [pdf-lib](https://pdf-lib.js.org/?utm_source=chatgpt.com)