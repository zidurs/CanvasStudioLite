# Requirements Document

## Introduction

Canvas Studio Lite 是一款基于 tldraw SDK 的本地化电商商品图排版工具，目标用户是需要为淘宝、得物、抖音小店、微信小店、小红书等平台快速产出商品主图、详情页、营销图与包装贴图的运营/设计人员。本文档覆盖 V2 PRD 定义的完整四阶段范围：

- **第一阶段（MVP，1-2 周）**：无限画布、Frame 创建、图片上传与持久化、文字添加、拖拽与缩放、PNG 导出。
- **第二阶段（Layout & Typography，2-4 周）**：12 列栅格、百分比约束布局、Typography Engine、Layout Engine 自动排版、模板系统、智能 Shape。
- **第三阶段（Mockup，4-6 周）**：四角透视贴图、网格变形、蒙版与光影融合、MockupShape 自定义 Shape。
- **第四阶段（批量与高阶导出，6-8 周）**：Mockup 模板库、多尺寸自动适配、SKU 批量生成、JPEG 导出、PDF 导出。

四阶段统一在浏览器端以 Web 形态运行（Vite + React + tldraw），用户图片、模板、Mockup 资产均通过 IndexedDB 持久化，无需任何服务端依赖。Electron 桌面封装、AI 能力、云端协同等不在本次四阶段范围内，详见 Out of Scope。

## Glossary

- **CanvasStudioLite**：本系统的简称，指代四阶段交付的 Web 应用整体。
- **Editor**：CanvasStudioLite 内嵌的 tldraw Editor 实例，负责画布渲染与交互。
- **Canvas**：Editor 提供的无限画布工作区域，支持平移与缩放。
- **Frame**：tldraw 原生的 frame shape，用于在 Canvas 中划定一块具有明确宽高的设计区域，导出时以 Frame 边界为裁剪范围。
- **PresetFrame**：内置的电商平台尺寸预设，包括淘宝主图（800×800）、淘宝详情页（750×3000）、得物商品图（1080×1440）、抖音小店商品图（1080×1440）、微信小店商品图（1080×1440）、小红书封面（1242×1660）共 6 种。
- **CustomFrame**：由用户输入任意正整数宽高创建的 Frame。
- **ImageShape**：tldraw 原生 image shape，用于在 Canvas 中放置位图。
- **TextShape**：tldraw 原生 text shape，用于在 Canvas 中添加文字。
- **AssetStore**：基于 IndexedDB 的本地资产存储模块，负责持久化用户上传的图片、字体度量缓存、Template、MockupTemplate 等资产。
- **ExportEngine**：负责将指定 Frame 渲染并导出为 PNG / JPEG / PDF 文件的模块。
- **SupportedImageFormat**：本系统接受的图片上传格式，包含 PNG、JPEG、WebP 三种 MIME 类型。
- **GridSystem**：第二阶段引入的 12 列栅格辅助系统，提供显示、对齐与吸附能力。
- **PercentageConstraint**：第二阶段引入的子 shape 相对 Frame 的百分比约束记录，包含 xPercent、yPercent、widthPercent、heightPercent 四个 [0,1] 区间内的浮点数。
- **LayoutEngine**：第二阶段引入的自动排版模块，负责基于视觉权重与栅格规则放置子 shape，并维护 PercentageConstraint。
- **TypographyEngine**：第二阶段引入的字体排版模块，负责动态字号、智能字数提示、中文断行与标点避头尾。
- **TextRole**：SmartTextShape 的角色枚举，取值为 Title、Subtitle、Selling、Body。
- **TemplateEngine**：第二阶段引入的模板模块，负责加载与应用 Template。
- **Template**：以 JSON 描述的电商版面模板，包含 id、name、targetFrameSize、layoutTree、typographyDefaults 五个字段。
- **ProductImageShape**：第二阶段引入的商品图自定义 shape，在 ImageShape 基础上提供裁切框、圆角、投影与百分比约束自适应。
- **SmartTextShape**：第二阶段引入的文字自定义 shape，在 TextShape 基础上接入 TypographyEngine。
- **AutoLayoutGroup**：第二阶段引入的容器自定义 shape，按 Row 或 Column 方向对子 shape 执行流式布局。
- **MockupEngine**：第三阶段引入的产品贴图引擎，依次执行透视变换、网格变形、蒙版裁剪与混合模式合成。
- **PerspectiveWarp**：基于四角控制点的透视变换。
- **MeshWarp**：基于 10 行 10 列共 121 个顶点的双线性网格变形。
- **BlendMode**：MockupEngine 支持的混合模式枚举，取值为 Multiply、Overlay、SoftLight。
- **MockupShape**：第三阶段引入的贴图自定义 shape，封装源贴图、产品照片、蒙版与变形参数。
- **MockupTemplate**：第四阶段引入的 Mockup 模板，以 JSON 描述包含 id、category、productImageAssetId、maskAssetId、perspectiveCorners、meshVertices、blendMode 七个字段。
- **SKUMatrix**：第四阶段引入的 SKU 数据矩阵，由 CSV 文件提供，每行对应一个 SKU 记录。

## Requirements

### Requirement 1: 无限画布

**User Story:** 作为电商运营人员，我希望在一个可自由平移和缩放的无限画布上工作，以便同时浏览和编辑多张不同尺寸的商品图。

#### Acceptance Criteria

1. WHEN 用户首次打开 CanvasStudioLite，THE CanvasStudioLite SHALL 在 2 秒内渲染一个基于 tldraw Editor 的空白 Canvas，并显示包含选择、平移、缩放及适配视图操作入口的默认工具栏。
2. WHEN 用户在 Canvas 上滚动鼠标滚轮，THE Editor SHALL 以鼠标指针位置为缩放中心对 Canvas 进行缩放，缩放比例区间为 10% 至 800%，每次滚轮单位调整步长为当前缩放比例的 10%。
3. IF 用户在缩放比例已达 10% 时继续向缩小方向滚动，或在缩放比例已达 800% 时继续向放大方向滚动，THEN THE Editor SHALL 将缩放比例分别保持在 10% 或 800% 不再变化，且不产生视图位移。
4. WHEN 用户按住空格键并拖动鼠标，或使用鼠标中键拖动，THE Editor SHALL 实时平移 Canvas 视图，且视图平移距离与鼠标移动距离按当前缩放比例 1:1 对应。
5. WHEN 用户通过工具栏按钮或快捷键触发"适配视图"操作，且 Canvas 上存在至少一个 Frame，THE Editor SHALL 调整缩放比例与视图位置，使所有已创建的 Frame 完整显示在视口内，且 Frame 整体外接矩形与视口边缘的留白不少于视口短边的 5%。
6. IF 用户触发"适配视图"操作时 Canvas 上不存在任何 Frame，THEN THE Editor SHALL 将缩放比例重置为 100%，并将视图原点对齐到视口中心。
7. WHILE 用户正在执行平移或缩放操作，THE Editor SHALL 保持每秒不少于 30 帧的渲染刷新率，且不丢失用户的输入操作。

### Requirement 2: Frame 创建

**User Story:** 作为电商运营人员，我希望快速创建符合各平台规范的画板，也希望能输入任意自定义尺寸，以便针对不同投放场景设计商品图。

#### Acceptance Criteria

1. THE CanvasStudioLite SHALL 在工具栏中提供"新建 Frame"入口，并展示 6 个 PresetFrame 选项：淘宝主图（800×800 像素）、淘宝详情页（750×3000 像素）、得物商品图（1080×1440 像素）、抖音小店商品图（1080×1440 像素）、微信小店商品图（1080×1440 像素）、小红书封面（1242×1660 像素）。
2. WHEN 用户点击任意一个 PresetFrame 选项，THE Editor SHALL 在当前视口中心创建一个对应宽高（单位为像素）的 tldraw frame shape，并将该 Frame 的名称设置为对应的预设名称。
3. THE CanvasStudioLite SHALL 提供 CustomFrame 创建入口，允许用户分别输入宽度与高度两个整数值（单位为像素，每个取值范围为 1 至 8000）。
4. WHEN 用户提交的 CustomFrame 宽度与高度均为 1 至 8000 之间的整数，THE Editor SHALL 在当前视口中心创建一个对应宽高（单位为像素）的 tldraw frame shape。
5. IF 用户提交的 CustomFrame 宽度或高度不是 1 至 8000 之间的整数（包括非整数、空值、负数、零或大于 8000 的值），THEN THE CanvasStudioLite SHALL 阻止创建该 Frame，保持当前 Canvas 内容不变，并向用户显示一条错误提示，提示中需说明合法的宽高取值范围为 1 至 8000 的整数像素。
6. THE Editor SHALL 允许用户在同一 Canvas 中创建任意数量的 Frame（包括 PresetFrame 与 CustomFrame），且各 Frame 之间可任意重叠或并排放置，新建 Frame 不会修改或删除已存在的 Frame。
7. WHEN 用户在同一 Canvas 中已存在至少一个 Frame 时再创建新的 Frame，THE Editor SHALL 将新 Frame 放置于当前视口中心，且不调整已存在 Frame 的位置与尺寸。

### Requirement 3: 图片上传与持久化

**User Story:** 作为电商运营人员，我希望把本地的商品图片导入画布并在下次打开时仍然可用，以便逐步完善设计而不必反复上传。

#### Acceptance Criteria

1. THE CanvasStudioLite SHALL 提供图片上传入口，支持点击选择文件（允许一次最多选择 20 个文件）以及拖拽文件到 Canvas 区域两种方式，并按文件选择顺序依次处理每个文件。
2. THE CanvasStudioLite SHALL 仅接受 SupportedImageFormat（PNG、JPEG、WebP）的文件，并同时基于文件的 MIME 类型与文件扩展名进行校验，两者必须均匹配 SupportedImageFormat 中的同一格式。
3. IF 上传的文件 MIME 类型或扩展名不属于 SupportedImageFormat，THEN THE CanvasStudioLite SHALL 拒绝该文件、不写入 IndexedDB、不在 Canvas 上创建任何 shape，并显示包含被拒文件名以及支持格式列表（PNG、JPEG、WebP）的错误提示。
4. IF 上传的单个文件大小超过 20 MB，THEN THE CanvasStudioLite SHALL 拒绝该文件、不写入 IndexedDB、不在 Canvas 上创建任何 shape，并显示包含被拒文件名与 20 MB 大小上限的错误提示。
5. WHEN 用户成功上传一张满足格式与大小限制的合法图片，THE AssetStore SHALL 在 5 秒内将该图片的二进制数据写入 IndexedDB，并为该资产分配一个在当前文档内唯一且不与已有资产冲突的资产 ID。
6. WHEN 图片资产成功写入 IndexedDB，THE Editor SHALL 在 Canvas 上创建一个 tldraw image shape，引用该资产 ID，按图片原始像素尺寸渲染，并将其放置位置定为：拖拽方式下使用鼠标松开时的 Canvas 坐标作为 shape 中心点，点击上传方式下使用当前 Canvas 视口的中心点。
7. WHEN 用户关闭浏览器标签后再次打开 CanvasStudioLite 并完成首屏加载，THE CanvasStudioLite SHALL 在 3 秒内从 IndexedDB 读取所有已存储的图片资产，使引用这些资产的 image shape 在 Canvas 上完整显示，且显示位置与尺寸与关闭前一致。
8. IF IndexedDB 写入或读取操作返回失败，THEN THE CanvasStudioLite SHALL 不在 Canvas 上创建或恢复对应的 image shape，保持 Canvas 上其他已有 shape 不变，并向用户显示包含失败操作类型（写入或读取）与失败原因描述的错误提示。

### Requirement 4: 文字添加

**User Story:** 作为电商运营人员，我希望在画板上添加标题、卖点、价格等文字，以便构建完整的商品图。

#### Acceptance Criteria

1. THE CanvasStudioLite SHALL 在工具栏中提供"添加文字"入口，该入口对应 tldraw 原生 text shape 工具，并在鼠标悬停时显示"添加文字"提示。
2. WHEN 用户激活"添加文字"工具并在 Canvas 可视区域内点击，THE Editor SHALL 在点击位置创建一个进入编辑态的 text shape，且该 shape 默认内容为空字符串。
3. WHILE text shape 处于编辑态，THE Editor SHALL 接受用户键盘输入并实时更新文字内容，支持中文、英文、数字与常用 ASCII 标点，单个 text shape 文字长度上限为 1000 个字符。
4. IF 用户在编辑态输入的字符数已达到 1000 个字符上限，THEN THE Editor SHALL 拒绝继续输入新字符，并保留已输入内容不变。
5. WHEN 用户双击已创建的 text shape，THE Editor SHALL 使该 text shape 重新进入编辑态，光标定位到双击位置以便修改文字内容。
6. WHEN 用户在编辑态按下 Esc 键或点击 text shape 外部区域，THE Editor SHALL 退出编辑态并保存当前文字内容到该 text shape。
7. IF 用户退出编辑态时 text shape 内容为空字符串，THEN THE Editor SHALL 自动删除该空 text shape，且不在 Canvas 上保留任何占位元素。
8. THE Editor SHALL 沿用 tldraw 原生 text shape 提供的字体、字号与颜色控件，第一阶段不新增字体或排版控件。

### Requirement 5: 拖拽与缩放

**User Story:** 作为电商运营人员，我希望直接在画布上拖动和拉伸图片、文字与画板，以便手动微调最终视觉效果。

#### Acceptance Criteria

1. WHEN 用户在 Canvas 上通过单击命中 image shape、text shape 或 frame shape 的可见区域，THE Editor SHALL 将该 shape 设为当前选中元素，并在其外接矩形周围显示选择框与 8 个缩放手柄（4 个角部、4 个边中点）。
2. IF 用户单击位置未命中任何 shape 的可见区域，THEN THE Editor SHALL 清空当前选中状态并隐藏选择框与缩放手柄。
3. WHEN 用户在已选中元素本体上按下并拖动鼠标，THE Editor SHALL 在拖动过程中以不低于 30 帧每秒的刷新率实时更新该元素在 Canvas 坐标系中的 x、y 坐标，并在鼠标释放时将最终坐标持久化到画布数据中。
4. WHEN 用户按下并拖动已选中元素的任一缩放手柄，THE Editor SHALL 在拖动过程中实时调整该元素的宽度与高度，限制宽度与高度均不小于 1 像素，并在鼠标释放时将最终宽度与高度持久化到画布数据中。
5. WHILE 用户拖动 image shape 的角部缩放手柄且按住 Shift 键，THE Editor SHALL 以该 image shape 拖动开始时的宽高比为基准进行等比缩放，使缩放后宽高比与初始宽高比的偏差不超过 1%。
6. WHEN 用户拖动位于 frame shape 内部的 image shape 或 text shape 跨越该 Frame 的边界，THE Editor SHALL 按 tldraw SDK 默认的父子归属规则更新该子元素的归属关系，并在鼠标释放后保持该子元素的归属关系与其最终位置一致。
7. IF 拖动或缩放操作因异常中断（例如鼠标焦点丢失），THEN THE Editor SHALL 将该元素的位置与尺寸回滚到本次操作开始前的值，并清空当前拖动或缩放状态。

### Requirement 6: PNG 导出

**User Story:** 作为电商运营人员，我希望按画板边界导出 PNG 图片，以便直接上传到电商平台。

#### Acceptance Criteria

1. WHILE 画布上存在且仅存在一个被选中的 frame shape，THE CanvasStudioLite SHALL 显示"导出 PNG"操作入口为可用状态；WHILE 未选中 frame shape 或选中多个 shape，THE CanvasStudioLite SHALL 将"导出 PNG"操作入口置为不可用状态。
2. WHEN 用户对一个被选中的 frame shape 触发"导出 PNG"操作，THE ExportEngine SHALL 将该 Frame 边界范围内的所有可见 shape 渲染为一张 PNG 图片，输出像素宽高分别等于 Frame 的宽度与高度（单位为像素，向下取整，最小 1×1，最大 8192×8192）。
3. IF Frame 的宽度或高度超过 8192 像素，THEN THE CanvasStudioLite SHALL 取消导出，并向用户显示包含 Frame 当前尺寸与最大允许尺寸（8192×8192）的错误提示。
4. THE ExportEngine SHALL 在导出的 PNG 中仅包含与 Frame 边界相交的可见 shape，并排除 Frame 边界之外的内容以及 Editor 自身的 UI 元素（包括工具栏、选择框、网格、辅助参考线、悬停高亮）。
5. WHEN PNG 渲染完成，THE CanvasStudioLite SHALL 在 5 秒内触发浏览器下载，并将文件命名为 `{清洗后的 Frame 名称}.png`。
6. THE CanvasStudioLite SHALL 按以下规则生成下载文件名：将 Frame 名称中的文件系统非法字符（包括 `\ / : * ? " < > |` 以及控制字符）替换为下划线，去除首尾空白，截断至最多 100 个字符；IF 清洗后的名称为空，THEN THE CanvasStudioLite SHALL 使用 `frame-{Frame ID}.png` 作为文件名。
7. IF 导出过程中发生渲染错误或在 30 秒内未完成渲染，THEN THE CanvasStudioLite SHALL 取消下载、保留画布原状态不变，并向用户显示包含错误原因的提示。

### Requirement 7: 12 列栅格系统

**User Story:** 作为电商运营人员，我希望在画板上看到 12 列栅格并让元素自动吸附到栅格线，以便快速实现整齐对齐的版面。

#### Acceptance Criteria

1. THE CanvasStudioLite SHALL 在工具栏中提供"显示栅格"开关控件，开关具备开启与关闭两种状态，初始默认状态为关闭。
2. WHEN 用户开启"显示栅格"开关且画板上存在至少一个被选中的 frame shape，THE GridSystem SHALL 在该 Frame 内部绘制 12 列等宽垂直列分隔线与等高水平基线，所有线条使用透明度为 30% 的半透明灰色，并与 Frame 的左、右、上、下边界精确对齐，误差不超过 1 像素。
3. THE GridSystem SHALL 提供"列间距"数值参数输入控件，取值范围为 0 至 64 像素的整数，默认值为 16 像素，超出范围的输入应被拒绝并保留上一次有效值。
4. WHILE 栅格处于显示状态且用户拖动一个位于 Frame 内部的子 shape，THE GridSystem SHALL 在子 shape 的左边、右边、水平中心、上边、下边或垂直中心与任意栅格线（含列分隔线与水平基线）的距离小于等于 4 像素时，将该 shape 的对应边或中心点位置吸附至该栅格线，使两者坐标差值为 0 像素。
5. WHEN 用户关闭"显示栅格"开关，THE GridSystem SHALL 在 100 毫秒内移除所有已绘制的栅格线，并停止对后续拖动操作的吸附行为。
6. IF 被选中 Frame 的宽度小于 96 像素或高度小于 96 像素，THEN THE GridSystem SHALL 不绘制任何栅格线，并在工具栏或 Frame 附近显示提示信息表明 Frame 尺寸过小不支持栅格，同时保持"显示栅格"开关的当前状态不变。
7. WHEN 用户调整"列间距"参数值，THE GridSystem SHALL 在 200 毫秒内根据新值重新计算并重绘 12 列栅格线，并保持当前已吸附 shape 的相对位置关系。

### Requirement 8: 百分比约束布局

**User Story:** 作为电商运营人员，我希望同一份设计在不同尺寸的 Frame 中自动按比例缩放，以便一次设计同时适配多个平台规格。

#### Acceptance Criteria

1. WHEN 一个 ProductImageShape、SmartTextShape 或 AutoLayoutGroup 被放入或拖入一个 frame shape 且鼠标松开后 100 毫秒内，THE LayoutEngine SHALL 为该子 shape 计算并保存 PercentageConstraint，其中 xPercent = 子 shape.x / Frame.width，yPercent = 子 shape.y / Frame.height，widthPercent = 子 shape.width / Frame.width，heightPercent = 子 shape.height / Frame.height。
2. IF 在计算 PercentageConstraint 时 Frame 的 width 或 height 小于等于 0，THEN THE LayoutEngine SHALL 跳过该子 shape 的约束计算，保留子 shape 当前位置与尺寸不变，并在控制台输出一条指示 Frame 尺寸非法的错误信息。
3. WHEN 用户调整 frame shape 的宽度或高度并松开鼠标，THE LayoutEngine SHALL 在 200 毫秒内按 PercentageConstraint 重新计算并应用所有所属子 shape 的 x、y、width、height 数值。
4. WHEN 用户在 Frame 内手动拖动或缩放一个已存在 PercentageConstraint 的子 shape 并松开鼠标后 100 毫秒内，THE LayoutEngine SHALL 以新的位置与尺寸更新该子 shape 的 PercentageConstraint。
5. THE LayoutEngine SHALL 将 xPercent、yPercent、widthPercent、heightPercent 四个数值限制在 [0, 1] 闭区间内，超出区间的值截断为 0 或 1，并保留至少 4 位小数精度。
6. IF 子 shape 被移出其原所属 Frame，THEN THE LayoutEngine SHALL 在移出操作完成后 100 毫秒内删除该子 shape 的 PercentageConstraint，且后续 Frame 尺寸变化不再影响该子 shape。
7. THE LayoutEngine SHALL 仅对 ProductImageShape、SmartTextShape、AutoLayoutGroup 三类自定义 shape 应用 PercentageConstraint，对 tldraw 原生 image shape、text shape 与 frame shape 的位置与尺寸不做任何修改。

### Requirement 9: Typography Engine

**User Story:** 作为电商运营人员，我希望文字字号、行高与换行随画板尺寸自动调整且符合中文排版规范，以便在多个尺寸的 Frame 之间获得稳定的字体表现。

#### Acceptance Criteria

1. THE TypographyEngine SHALL 为每个 SmartTextShape 维护一个 TextRole 字段，取值范围为 {Title, Subtitle, Selling, Body}，默认值为 Body；当 SmartTextShape 创建时未显式指定 TextRole 时，THE TypographyEngine SHALL 将其初始化为 Body。
2. WHEN 一个 SmartTextShape 所属 Frame 的宽或高发生不小于 1 像素的变化，THE TypographyEngine SHALL 按公式 `fontSize = baseSize × sqrt(canvasArea / baseArea)` 重新计算该 SmartTextShape 的字号，其中 canvasArea = Frame.width × Frame.height，baseArea 为 800×800（即 640000），baseSize 由 TextRole 决定：Title=48、Subtitle=32、Selling=24、Body=16，单位为像素。
3. THE TypographyEngine SHALL 将第 2 条计算得到的 fontSize 四舍五入为整数像素，并将其约束在 [10, 200] 像素的闭区间内：若计算结果小于 10，则取 10；若大于 200，则取 200。
4. THE TypographyEngine SHALL 将 SmartTextShape 的行高设置为最终生效字号的 1.4 倍，结果四舍五入为整数像素。
5. WHEN SmartTextShape 的文字内容渲染换行，THE TypographyEngine SHALL 禁止将以下标点出现在行首：`，。！？、；：）」』】`；并禁止将以下标点出现在行尾：`（「『【`；当上述规则被触发时，THE TypographyEngine SHALL 将该标点与相邻字符一并移动至上一行行尾或下一行行首。
6. THE TypographyEngine SHALL 根据 TextRole 提供推荐字数区间（按 Unicode 码点计数，含中英文字符与标点）：Title 为 6 至 16、Subtitle 为 8 至 24、Selling 为 12 至 30、Body 为 50 至 100。
7. IF SmartTextShape 当前文字长度落在其 TextRole 对应的推荐字数区间之外，THEN THE TypographyEngine SHALL 在该 shape 的属性面板中显示一条非模态提示，提示内容包含当前字符数与推荐区间的下限和上限，且不得阻断文字编辑、不得修改文字内容。
8. IF SmartTextShape 所属 Frame 的宽或高小于等于 0，THEN THE TypographyEngine SHALL 跳过字号重算并保留该 SmartTextShape 上一次生效的字号与行高。
9. THE TypographyEngine SHALL 仅作用于 SmartTextShape；对 tldraw 原生 text shape，THE TypographyEngine SHALL 不修改其字号、行高与换行行为。
10. WHEN SmartTextShape 的文字内容在当前字号下超出其容器宽度，THE TypographyEngine SHALL 逐步压缩字符间距（每步 0.5px），最小压缩至 -2px；IF 压缩至 -2px 后文字仍超出容器宽度，THEN THE TypographyEngine SHALL 触发正常换行处理。
10. WHEN SmartTextShape 的文字内容在当前字号下超出其容器宽度，THE TypographyEngine SHALL 逐步压缩字符间距（每步 0.5px），最小压缩至 -2px；IF 压缩至 -2px 后文字仍超出容器宽度，THEN THE TypographyEngine SHALL 触发正常换行处理。

### Requirement 10: Layout Engine 自动排版

**User Story:** 作为电商运营人员，我希望选中一组商品图与文字后由系统自动完成主图、标题、卖点的排版，以便快速生成可用版面。

#### Acceptance Criteria

1. WHILE 一个 frame shape 处于被选中状态且该 Frame 内至少包含 1 个 ProductImageShape 与 1 个 SmartTextShape，THE CanvasStudioLite SHALL 在工具栏中显示可点击状态的"自动排版"操作入口；否则该入口 SHALL 处于不可点击状态。
2. WHEN 用户对一个 frame shape 触发"自动排版"操作，THE LayoutEngine SHALL 将 Frame 内所有可见且未锁定的 ProductImageShape 与 SmartTextShape 重新放置到 Frame 区域内，使每个子 shape 的可见边界完全位于 Frame 的可见边界之内，且按视觉权重由高到低（Title、ProductImageShape、Subtitle、Selling、Body）决定垂直排列顺序，权重高者位于上方。
3. WHEN 自动排版执行重新放置时，THE LayoutEngine SHALL 保证任意两个子 shape 的可见边界之间的最小间距大于等于 16 像素，且任意子 shape 的可见边界与 Frame 内边界之间的最小间距大于等于 24 像素。
4. WHEN 自动排版完成所有子 shape 的位置更新，THE LayoutEngine SHALL 调用 Requirement 8 中定义的逻辑，为每个被重新放置的子 shape 更新 PercentageConstraint。
5. WHEN 自动排版完成，THE Editor SHALL 将本次"自动排版"操作记录为单个可撤销的历史步骤，使用户通过一次 tldraw 原生撤销操作即可将所有被重新放置的子 shape 恢复至排版前的位置与尺寸。
6. IF Frame 内所有待放置子 shape 的可见边界面积之和超过 Frame 可见面积的 80%，或在满足 Acceptance Criterion 3 的间距约束下无法完成放置，THEN THE LayoutEngine SHALL 取消本次自动排版，保持所有子 shape 的原有位置与尺寸不变，并向用户显示指示元素总量过多无法满足间距约束的错误提示。
7. IF 自动排版操作的执行耗时超过 2 秒，THEN THE LayoutEngine SHALL 取消本次自动排版，保持所有子 shape 的原有位置与尺寸不变，并向用户显示指示排版超时的错误提示。

### Requirement 11: 模板系统

**User Story:** 作为电商运营人员，我希望从模板库中挑选一个版式并应用到当前 Frame，以便复用已验证的电商版面结构。

#### Acceptance Criteria

1. THE CanvasStudioLite SHALL 提供模板面板，列出系统预置的模板与用户保存的模板，每条模板展示缩略图（短边不小于 96 像素、长边不大于 256 像素）、名称（最多 50 个字符）与目标 Frame 尺寸（以"宽 × 高 像素"形式呈现），用户保存的模板最多保留 200 条。
2. THE TemplateEngine SHALL 使用 JSON 格式描述每个 Template，必填字段为 id（长度 1 到 64 的字符串）、name（长度 1 到 50 的字符串）、targetFrameSize（包含 width 与 height 的对象，二者均为 16 到 8192 之间的整数）、layoutTree（描述子 shape 类型、TextRole 与 PercentageConstraint 的数组，元素数量 0 到 200）、typographyDefaults（为每个出现过的 TextRole 提供默认 baseSize（8 到 200 之间的数值）与颜色）。
3. WHEN 用户在画布上选中且仅选中一个 frame shape 并对一个模板触发"应用模板"操作，THE TemplateEngine SHALL 在 2 秒内于该 Frame 内按 layoutTree 创建对应的 ProductImageShape、SmartTextShape 与 AutoLayoutGroup，并按 typographyDefaults 初始化 SmartTextShape 的字号与颜色。
4. IF 用户在未选中任何 frame shape 或同时选中多个 shape 时触发"应用模板"操作，THEN THE TemplateEngine SHALL 拒绝执行该操作，不修改任何画布内容，并显示提示说明需要选中单个 Frame。
5. WHEN 用户对一个 frame shape 触发"保存为模板"操作并输入合法模板名称（长度 1 到 50 个字符且与现有用户模板名称不重复），THE TemplateEngine SHALL 将当前 Frame 内的子 shape 序列化为 layoutTree，连同 targetFrameSize 与 typographyDefaults 写入 IndexedDB 并在 1 秒内出现在模板面板中。
6. IF 用户输入的模板名称为空、超过 50 个字符或与现有用户模板名称重复，THEN THE TemplateEngine SHALL 拒绝保存并显示包含具体校验失败原因的错误提示，不写入 IndexedDB。
7. IF 模板的 targetFrameSize 与当前 Frame 尺寸在宽度或高度上的差异超过 1 像素，THEN THE TemplateEngine SHALL 在应用前向用户显示包含双方尺寸数值的差异提示，并在用户确认后使用 PercentageConstraint 将 layoutTree 中的子 shape 按比例适配到当前 Frame。
8. IF 模板 JSON 缺少任意必填字段、字段类型不符合第 2 条的定义或字段取值越界，THEN THE TemplateEngine SHALL 拒绝加载该模板并显示包含校验失败字段名与失败原因的错误提示，不在模板面板中显示该模板。

### Requirement 12: 智能 Shape

**User Story:** 作为电商运营人员，我希望使用专门的商品图、文字与容器 Shape，以便获得圆角、投影、自动字号与流式布局等结构化能力。

#### Acceptance Criteria

1. WHEN Editor 初始化完成，THE CanvasStudioLite SHALL 向 tldraw ShapeUtil 注册四类自定义 shape：ProductImageShape、SmartTextShape、AutoLayoutGroup、MockupShape，并使其在 shape 工具栏中可被创建。
2. THE ProductImageShape SHALL 提供以下属性：cropRect（裁切矩形，x、y、width、height 均为非负数值且不超过原图尺寸）、cornerRadius（圆角半径，取值范围 0 至 256 像素，默认 0）、shadow（包含 offsetX 与 offsetY 取值范围 -64 至 64 像素、blur 取值范围 0 至 64 像素、color 为带透明度的颜色值的对象，默认 offsetX=0、offsetY=0、blur=0）、maintainAspectRatio（布尔值，默认 true）。
3. WHILE ProductImageShape 的 maintainAspectRatio 为 true 且用户拖动其角部缩放手柄，THE Editor SHALL 按 cropRect 的原始宽高比例进行等比缩放，使缩放后宽高比与原始宽高比的偏差不超过 0.5%。
4. WHILE ProductImageShape 的 maintainAspectRatio 为 false 且用户拖动其角部缩放手柄，THE Editor SHALL 允许宽与高独立变化，不强制比例约束。
5. THE SmartTextShape SHALL 在 tldraw 原生 text shape 的属性基础上增加 role（TextRole 枚举，取值为 Title、Subtitle、Selling、Body 之一，默认 Body）与 autoFontSize（布尔值，默认 true）两个属性，并将其样式渲染委托给 TypographyEngine。
6. THE AutoLayoutGroup SHALL 提供 direction（枚举，取值 Row 或 Column，默认 Row）、gap（间距，取值范围 0 至 128 像素，默认 8）、padding（内边距，取值范围 0 至 128 像素，默认 0）三个属性。
7. WHEN AutoLayoutGroup 的子 shape 增减、子 shape 尺寸变化或自身宽高变化，THE AutoLayoutGroup SHALL 在同一渲染帧内沿 direction 方向以 gap 为间距、padding 为四周内边距依序重排所有子 shape。
8. IF 用户为任意自定义 shape 属性输入超出上述取值范围的值，THEN THE Editor SHALL 拒绝该输入、保留属性原有值，并在属性面板上给出指示输入越界的视觉反馈。
9. WHEN 用户选中任一自定义 shape，THE Editor SHALL 在 500 毫秒内显示与该 shape 类型匹配的属性面板，并在用户提交属性变更后的 100 毫秒内将变更反映到画布渲染结果。

### Requirement 13: 四角透视贴图

**User Story:** 作为电商运营人员，我希望把设计稿贴到产品照片的指定区域，并通过拖动四个角点把贴图调整为正确的透视角度，以便制作茶叶包装、瓶身标签等贴图效果。

#### Acceptance Criteria

1. THE CanvasStudioLite SHALL 提供"创建 Mockup"入口，允许用户从图片库中选择一张已上传的位图图片（PNG 或 JPEG，最大尺寸 4096×4096 像素，单文件不超过 20MB）作为贴图源、一张满足相同格式与尺寸约束的已上传图片作为产品照片，并在 Canvas 上创建一个 MockupShape。
2. WHEN 用户选中一个 MockupShape 并进入 Mockup 编辑模式，THE MockupEngine SHALL 在产品照片之上显示四个可拖动的角点控制器，初始位置为产品照片矩形的四个角，且每个控制器的可点击命中半径不小于 8 CSS 像素。
3. WHEN 用户拖动任意一个角点控制器，THE MockupEngine SHALL 在每次指针位置更新后的 16 毫秒内重新计算贴图源到四个角点构成的四边形的透视变换矩阵，并按该矩阵对贴图源执行 PerspectiveWarp 后绘制到产品照片之上。
4. IF 拖动操作导致四个角点构成的四边形不是简单凸四边形（存在边自相交、任一内角不在 (0°, 180°) 区间内、或任意两个角点之间的距离小于 4 CSS 像素），THEN THE MockupEngine SHALL 拒绝该次更新，将贴图源的渲染回退至最近一次合法的凸四边形配置，并在编辑模式 UI 中持续显示当前角点配置非法的提示，直到用户调整为合法配置。
5. WHEN 用户退出 Mockup 编辑模式，THE Editor SHALL 隐藏角点控制器，并将当前四个角点坐标与透视参数持久化到该 MockupShape 上，使下次进入编辑模式或重新加载工程时恢复完全一致的渲染结果。
6. WHERE 当前运行环境支持 WebGL，THE MockupEngine SHALL 使用基于 WebGL 或 PixiJS Mesh 的 GPU 加速渲染执行 PerspectiveWarp 计算。
7. IF 当前运行环境不支持 WebGL，THEN THE MockupEngine SHALL 阻止进入 Mockup 编辑模式，并向用户显示当前环境不支持 Mockup 功能的提示。

### Requirement 14: 网格变形

**User Story:** 作为电商运营人员，我希望对贴图进行更细致的曲面变形，以便贴合曲面瓶身、包装袋褶皱等非平面产品。

#### Acceptance Criteria

1. WHILE MockupShape 处于 Mockup 编辑模式且用户切换到"网格变形"子模式，THE MockupEngine SHALL 在贴图区域上叠加 10 行 10 列共 121 个可拖动顶点构成的 MeshWarp 控制网格，且顶点初始位置按贴图区域宽高均匀分布，每个顶点以边长不小于 12 像素的可点击热区呈现。
2. WHEN 用户拖动 MeshWarp 中任一顶点至贴图区域边界外接矩形向外扩展不超过贴图区域宽高 50% 的范围内的任意位置，THE MockupEngine SHALL 以该顶点为控制点重新计算并应用基于双线性插值的网格变形，仅更新与该顶点相邻的 4 个网格单元，并保持其他 120 个顶点位置不变。
3. IF 用户拖动 MeshWarp 顶点至上述允许范围之外，THEN THE MockupEngine SHALL 将该顶点位置约束在允许范围的边界上，并继续按受约束后的位置重新计算网格变形。
4. THE MockupEngine SHALL 在 MeshWarp 中保留 PerspectiveWarp 的输出作为输入，使两者按"先透视、后网格"的顺序叠加，且当 PerspectiveWarp 输出发生变化时同步更新 MeshWarp 的输入而不重置已被用户调整的顶点偏移量。
5. WHEN 用户触发 CanvasStudioLite 提供的"重置网格"操作，THE MockupEngine SHALL 在 500 毫秒内将 MeshWarp 的所有 121 个顶点恢复至 PerspectiveWarp 输出范围内的均匀分布位置，并重新渲染贴图。
6. WHILE 用户正在拖动 MeshWarp 顶点，THE MockupEngine SHALL 保持渲染帧率不低于 30 FPS；IF 实时帧率低于 30 FPS 持续超过 1 秒，THEN THE MockupEngine SHALL 在拖动期间切换至降采样比例不低于 50% 的预览渲染，并在拖动结束后 200 毫秒内切回完整精度渲染。

### Requirement 15: 蒙版与光影融合

**User Story:** 作为电商运营人员，我希望贴图严格限制在产品表面区域，并保留产品照片本身的高光与阴影，以便贴图效果看起来真实。

#### Acceptance Criteria

1. THE MockupShape SHALL 引用一个蒙版资产（PNG 灰度图，灰度值范围 0 到 255），且蒙版的像素宽度与高度必须分别等于所引用产品照片的像素宽度与高度。
2. IF 引用的蒙版资产分辨率与产品照片分辨率不一致，THEN THE MockupEngine SHALL 拒绝加载该蒙版，保留 MockupShape 的上一次有效渲染结果，并在属性面板中显示错误提示，指明分辨率不匹配。
3. WHEN MockupEngine 渲染 MockupShape，THE MockupEngine SHALL 仅在蒙版灰度值大于 0 的像素范围内绘制经 PerspectiveWarp 与 MeshWarp 处理后的贴图，并将该像素的蒙版灰度值除以 255 后作为输出像素不透明度的乘数（范围 0.0 到 1.0）。
4. THE MockupShape SHALL 提供 BlendMode 属性，其取值范围限定为 Multiply、Overlay、SoftLight 三者之一，默认值为 Multiply。
5. WHEN MockupEngine 合成贴图与产品照片，THE MockupEngine SHALL 按 BlendMode 指定的标准混合公式将贴图像素与产品照片像素逐像素融合，使产品照片中原有的高光与阴影像素在最终输出中保留可见。
6. IF MockupShape 缺少蒙版资产引用，THEN THE MockupEngine SHALL 使用与产品照片同尺寸、全像素灰度值为 255 的隐式默认蒙版进行渲染，并在属性面板中显示提示信息，指明未指定蒙版。
7. THE MockupEngine SHALL 将 PerspectiveWarp、MeshWarp、Mask、BlendMode 四个步骤的输出分别缓存，且仅当某步骤的输入参数发生变化时，才重新计算该步骤及其之后所有步骤的结果。
8. WHEN MockupShape 的 BlendMode 属性值发生变化，THE MockupEngine SHALL 在 200 毫秒内完成重新合成并刷新画布显示。
