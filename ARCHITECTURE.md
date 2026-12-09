# PPT Skill 架构设计

> 形态：Agent Skill（Claude Code / Codex 可用）
> 产出：HTML 为唯一源，PDF / PPTX / PNG 为一键衍生物
> 风格：锁定设计系统 + Design Token 主题
> 许可：MIT（方法论参考归藏系项目，代码与模板不复用其 AGPL 内容）

## 1. 核心命题

四个标杆项目（guizang-ppt-skill 21.5k★、huashu-design 21.5k★、html-ppt-skill 7.2k★、guizang-social-card-skill 5.1k★）验证了同一条公理：

**LLM 生成视觉内容的质量下限，由约束系统决定，而非模型能力决定。**

本项目的差异化定位：**在锁定设计系统的前提下，把 PPTX 导出做成一等公民**——这是归藏（明确不做）和 html-ppt-skill（完全没有）的集体空白，花叔虽有但依赖通用 HTML→PPTX 翻译（自由 HTML 通过率 <30%）。

### 关键架构洞察：封闭词汇表 × 测量驱动导出的组合红利

因为每页只能使用封闭的版式集合（`data-layout`）与封闭的元素词汇表（`[data-shape]` / `img` / `h1–h3` / `p`），PPTX 导出器**不需要**做通用 HTML→PPTX 翻译（难、脆、不可维护），甚至不需要逐版式映射函数——只需**在浏览器里实测每个注册元素的渲染几何与计算样式，按固定比例换算成 pptxgenjs 调用**：

```
measureDeck(): box + font + color + runs → px÷96→in、px×0.75→pt → addText / addShape / addImage
```

新增版式因此零导出成本：只要骨架遵守元素词汇表，导出自动正确。约束换来的不只是视觉稳定，还有导出的可靠性。这是本项目最重要的一条设计决策。

同一条洞察让**风格库**成立：几何随风格任意变化都不影响导出，因为导出器测的是渲染结果而不是版式编号。每种风格因此可以有自己独立的版式集（§5）；导出器、校验器、动画层只认骨架上的声明属性（`data-role / data-merge / data-anim / data-source …`），不认任何风格的 class 名。

## 2. 三大支柱（从标杆项目继承）

| 支柱 | 来源 | 落地方式 |
|---|---|---|
| 种子模板 + 注入区 | 归藏 | AI 禁止从零写 HTML，只能向 `<!-- SLIDES_HERE -->` 注入注册版式的骨架副本 |
| 版式注册制 + 机器校验 | 归藏 + social-card | 每页声明 `data-layout`，Playwright 校验器执行量化规则（溢出/密度/字号/间距） |
| Token 化主题系统 | html-ppt-skill | `base.css` 定义全部 token，主题文件只覆写 token，slide 标记内禁止裸色值 |

辅以花叔的四条流程纪律：交付格式先于第一行代码确认、≥5 页先出 2 页语法样张、真实资产优先（logo/数据/图片不许编造）、渲染后视觉自检而非只读代码。

## 3. 双档位模型（解决"视觉自由 vs PPTX 可转换"的冲突）

用户在需求澄清的**第一个问题**选定档位，之后不可切换（花叔实证：中途切换成本 2-3 小时，事前确认成本 5 分钟）：

| | Web 档 | Office 档 |
|---|---|---|
| 交付物 | HTML（+ PDF / PNG） | HTML + 可编辑 PPTX（+ PDF） |
| 动画 | 语义动画配方（每页 ≤1 种） | 无（或仅导出时剥离的入场动画） |
| 装饰层 | 允许 canvas 背景、纹理层 | 禁止渐变 / 复杂 SVG / 背景图文字 |
| 文字约束 | 无 | 所有文字必须在 `<p>` / `<h*>` 内，装饰属性只挂 wrapper div |
| 版式集 | 全部注册版式 | 标记为 `pptx-safe` 的版式子集 |

两档共用同一套版式骨架和 token 主题。Office 档不是另一套模板，而是同一版式库的约束子集——版式骨架本身按 pptx-safe 结构编写，Web 档在其上叠加增强层（动画、canvas 背景），导出 PPTX 时增强层自动剥离。

**画布规格**：逻辑画布固定 1280×720 px（JS letterbox 缩放适配窗口，禁用 vw/vh 布局），px→pt 映射为 ×0.75，正好得到 PowerPoint 标准 16:9 的 960×540 pt。

## 4. 目录结构

```
ppt-skill/
├── SKILL.md                     # 薄路由：工作流 + 硬约束，≤400 行
├── README.md / README.en.md
├── LICENSE                      # MIT
├── references/                  # 按需加载，SKILL.md 只放索引
│   ├── roles.md                 # 角色表 + 内容形状→角色 + 骨架声明属性 + R16
│   ├── layouts.md               # legacy 版式注册表：L01–L24 骨架 + DATUM 铺装 + 段内强调 + 微调规则
│   ├── narratives.md            # 路演/汇报/宣传三套叙事页序模板
│   ├── themes.md                # 主题与设计系统目录（受众→主题映射表）
│   ├── authoring.md             # 写作规范：密度上限、CJK 字号表、中英混排规则
│   ├── pptx-export.md           # Office 档约束全文 + 导出排错表 + 维护铁律
│   ├── animations.md            # 语义动画配方（数字→count-up、点→弹入、线→拉出）
│   ├── failures.md              # 实战失败案例库（现象→根因→修法→已固化到）
│   └── checklist.md             # P0–P3 分级质检清单
├── assets/
│   ├── base.css                 # 所有风格共用底座：默认 token、slide 外壳、元素契约、段内强调、形状原语、运行时 chrome
│   ├── legacy/                  # 风格库之前的设计层：L01–L24 base.css、themes/、textures/、seed、class 版 enhance.js（systems/ 已随 editorial、swiss 退役）
│   ├── fonts-src/               # 完整字体源（思源黑 VF/思源宋/JetBrains Mono，gitignore，fetch-fonts 拉取）
│   ├── runtime.js               # 演示导航（横向推屏、Esc 总览、data-step 逐条点亮、--fx 氛围画布、B 静态）+ 深链 #/N + 演讲者控制台（BroadcastChannel 双窗同步）
│   └── enhance.js               # Web 档语义动画层：data-anim 配方 + data-media 钩子（?flat=1 与导出通道自动跳过）
├── styles/<id>/                 # 风格包：style.css（token + 字体 + 全部版式几何）、layouts.md（骨架）、
│                                # manifest.json（角色登记 + 字体映射）、资产目录、golden/ 金样 deck
├── templates/seed.html          # 风格库种子：base.css + styles/__STYLE__/style.css + <!-- SLIDES_HERE -->
├── docs/styles/                 # 风格画廊（style-gallery.mjs 生成：封面图 + 分组卡片页 + 拼图）
├── tests/                       # node --test 单测：测量、导出原语、校验器、脚手架、动画、配图生成
├── scripts/                     # 全部基于 Playwright，跨平台
│   ├── lib/deck.mjs             # 测量器：flat 模式实测每页元素的几何/样式/runs/声明属性
│   ├── lib/style.mjs            # 识别 style / legacy 模式，加载风格 manifest
│   ├── lib/snapshot.mjs         # 单元素隔离截图（导出时烘焙 PPTX 画不出的元素）
│   ├── new-deck.mjs             # deck 脚手架（--style / legacy --theme / --refresh）
│   ├── check-style.mjs          # 风格包自检：核心角色覆盖、金样↔注册表一致、骨架 class 已定义
│   ├── gen-art.mjs              # 确定性抽象配图（金样用，零版权）
│   ├── style-gallery.mjs        # 风格画廊生成
│   ├── regress.mjs              # 全部金样像素回归
│   ├── fetch-fonts.mjs          # 一次性拉取字体源（~80MB，SIL OFL）
│   ├── subset-fonts.mjs         # 按 deck 实际字符裁切 woff2 子集 → <deck>/assets/fonts/
│   ├── check-pptx.mjs           # 产物门：OOXML 包完整性/关系/图表 XML
│   ├── import-theme.mjs         # 企业模板 theme1.xml → token 品牌主题（含对比度报告）
│   ├── baseline.mjs             # 基线重录闸门（金样必须先过校验器）
│   ├── sync-skill.mjs           # 同步/漂移检查安装副本（--check）
│   ├── validate.mjs             # 校验器 R1–R16（规则见 §6）
│   ├── export-pptx.mjs          # 测量结果 → pptxgenjs 确定性映射（含 --native-charts）
│   ├── export-pdf.mjs           # 矢量 PDF
│   ├── render-png.mjs           # 逐页截图
│   └── diff.mjs                 # 像素回归比对器（pixelmatch）
├── baselines/                   # 金样渲染基线：legacy examples 各一份 + styles/<id>/
└── examples/                    # legacy 金样 deck：showcase / media（随风格交付逐个退役）
```

## 5. 风格包与角色层

每种风格是 `styles/<id>/` 下的一个自包含包，拥有**独立的版式集**（版式 id 形如 `swiss/kpi`），彼此不共享几何。deck 链接 `assets/base.css` + 一个 `assets/styles/<id>/style.css`（可选再加只改 token 的 `assets/brand.css`）。

- **角色层**：每个版式声明 `data-role`，取值来自固定的 20 个角色（cover / agenda / section / statement / kpi / compare / points / process / timeline / image / image-text / closing 为 12 个核心角色，另有 bars / table / gallery / cycle / matrix / system / video / audio）。`status: ready` 的风格必须覆盖全部核心角色（check-style 把关）。选版式分两步：内容形状 → 角色（`references/roles.md`）→ 当前风格 `layouts.md` 里该角色的版式。
- **骨架声明**：文本框合并（`data-merge`）、动画（`data-anim`）、出处（`data-source`）、条形数值（`data-value / data-label`）、单独截图（`data-raster`）都写在骨架上，工具链因此不认识任何具体风格。
- **两种模式并存**：`scripts/lib/style.mjs` 按 deck 的 `<link>` 判定 style / legacy 模式；legacy deck（链接 themes/ 或 systems/）沿用下表的 L01–L24 与旧规则，直到对应风格交付后退役。
- 风格清单与分期见 `docs/superpowers/specs/2026-10-08-style-library-design.md`；已交付风格见 `docs/styles/index.html`。

### 附：legacy 版式注册表（24 个，全部 pptx-safe）

| 编号 | 版式 | 叙事角色 |
|---|---|---|
| L01 | 封面 | 开场钩子 |
| L02 | 目录/议程 | 结构预告 |
| L03 | 章节分隔 | 节奏切换 |
| L04 | 观点陈述（大字） | 单点强调 |
| L05 | 双栏对比 | 方案/前后对比 |
| L06 | 三点论证 | 并列论据 |
| L07 | KPI 数据大字 | 数据冲击（要求真实数据） |
| L08 | 时间线 | 演进叙事 |
| L09 | 图片主视觉 | 情绪/产品展示 |
| L10 | 正文加要点 | 常规内容页 |
| L11 | 台账行 | 结构化信息 |
| L12 | 流程步骤 | 过程说明 |
| L13 | 结尾/CTA | 收束 |
| L14 | 图文半幅 | 宣传类内容页 |
| L15 | 条形对比图 | 数据对比（条长与数值成正比，校验器核对；可导出原生图表） |
| L16 | 图片网格 2×2 | 多图并列 |
| L17 | 视频主视觉 | 全幅动态开场/氛围（poster 锁帧） |
| L18 | 视频半幅 | 视频作论据，讲解与画面同屏（可镜像） |
| L19 | 音频页 | 播客/音乐/访谈片段，设计化播放卡片 |
| L20 | 环形流程 | 闭环过程（有回路才用，区别于 L12 的线性四步） |
| L21 | 矩阵盘点 | 8–12 项清单收束到一个总数巨字 |
| L22 | 规格表 | 参数/规格逐条对照（要求真实数值 + 出处） |
| L23 | 纵向时间线 | 演进叙事的高容量版本，每节点带一句说明 |
| L24 | 同心圆系统 | 层级嵌套：越往外越可替换 |

每个版式在 `layouts.md` 中登记骨架、密度区间与适用场景。扩展新版式必须四处同步：base.css 骨架样式 + layouts.md 注册 + 校验器（若涉及新规则）+ 金样重跑回归（归藏同款纪律）。测量驱动的导出器对遵守元素词汇表的新版式零成本。

**每页密度纪律**（花叔）：1 个核心信息 + 3–4 个支撑点 + 1 个视觉主角，超出即拆页；相邻页不得重复同一版式。

## 6. 质量管线（三道门）

**第一道：机器校验 `validate.mjs`**（量化规则 R1–R16；error exit 1 阻断交付，warn 放行）。style 模式下：R1 以风格 manifest 为注册表并核对 `data-role`；R2 白名单 = base.css + 风格 style.css（+ brand.css）；R6 另放行 `rotate`；R8 按角色检查（kpi / bars / table 需 `data-source`，bars 条长对 `data-value`）；R12 只许 base.css + 一个风格文件 + 可选 brand.css；R3 / R5 / R9 按旋转后外框计算。

| 规则 | 级别 | 检查内容 |
|---|---|---|
| R1 | error | 每页 `data-layout` 必须在注册表内（L01–L24） |
| R2 | error | class 白名单：所有元素（含 shape/img 与段内 span）不得使用 base.css 未定义的 class |
| R3 | error | 溢出：任何元素不得超出 1280×720 画布；文字不得水平溢出自身槽位 |
| R4 | error | 字号下限：读的文字 ≥16px；风格 manifest `metaClasses` 登记的元数据类（页眉、页脚、页码、图注、出处）≥12px |
| R5 | warn | 密度带：内容包围盒占画布 25%–97%（全幅图页豁免上限） |
| R6 | error | 行内样式白名单：所有元素只许 `top/left/width/height/font-size/line-height` 参数化数值——裸色值/字体声明无处可写 |
| R7 | error | 文字容器契约：h1/h2/h3/p 之外的裸文字、段内非 strong/em/span 标签或嵌套，一律拦截 |
| R8 | error | 数据诚实：L07/L15 必须有来源标注（footnote 或 DATUM 图签栏 SOURCE）；L15 条长与解析数值的比例偏差 >max(4px, 2%) 即报错 |
| R9 | error | 文本碰撞：两个不透明文本重叠超过较小者面积 4%（透明度 <0.2 的鬼影字豁免） |
| R10 | error | 可访问性：内容图必须有 alt，装饰图必须声明 aria-hidden |
| R11 | warn | 对比度下限：文字对其实际所在表面（含半透明 shape 叠色）<3:1 预警；图上文字跳过，交目检 |
| R12 | error | 文档卫生：禁 `<style>` 标签、只允许 base.css + 一个主题/系统文件、Office 档禁远程图片 |
| R13 | error | 媒体/资产契约：视频必带 poster（确定性静止帧）、媒体禁远程 URL、图片必须真实加载（裂图报错）、cover 裁切损失 >45% 预警 |
| R14 | error/warn | 内容就绪：占位文本（TODO/lorem/待补充…）拦截；讲稿覆盖多数页却有遗漏时预警 |
| R16 | error | 导出一致性（style 模式）：chevron / pentagon 的 `--tip` 必须等于短边一半；描边四边一致；阴影单层；禁 `transform`（旋转用 `rotate`）；文字槽位不得自带背景 / 描边 / 阴影 / 内边距 |
| R15 | warn | 节奏：相邻两页同 `data-layout` 逐对预警；连续同一明暗状态（light/dark，按实测页背景相对亮度 0.35 分档）风格库 deck ≥4 页、legacy deck ≥7 页报页码区间。全幅内容图/视频（≥25% 画布，装饰纹理层不计）算 bleed，只打断连续段、自身不成段 |

R3 报错按溢出量分档给修复建议（≤40px 收紧文案 → ≤120px 行内降档 → 更大换版式），降低返工轮次。

R15 把"同明暗最多连续 3 页"这条人肉纪律机器化（legacy 主题按自身设计保留 7 页）。2026-12-09 从 7 页收紧到 4 页时，其余 11 套风格金样中有 10 套共 14 条 R15b 记为欠账（`baselines/r15-debt.json`），CI 只许减少。样张型 deck（`examples/showcase` 一页一版式地陈列全部版式）会因为版式顺序固定而必然触发一条 R15b，属于已知且接受的预警——样张的职责是覆盖版式，不是示范节奏；真实交付 deck 出现 R15 必须改节奏而不是放宽规则。

**产物门 `check-pptx.mjs`**（导出后，exit 1 阻断）：HTML 侧校验器看不到损坏的 .pptx——此门检查 OOXML 包完整性（content types 覆盖、关系目标存在、全部 XML 良构、slide/notes 接线、图表 XML 的已知损坏模式）。`--embed-fonts` 的嵌入结构同样由它守。

R2 + R6 + R12 合围出"颜色只能经 token"的机器保证：deck 内除白名单类与参数化几何外没有任何样式通道。

**第二道：P0–P3 视觉自检**（渲染截图后执行，不是只读代码）
P0 = 文字溢出/遮挡/对比度不足；P1 = 版式误用/密度失衡；P2 = 主题不一致/间距失谐；P3 = 打磨项。P0/P1 必须修复。

**第三道：导出验证**（Office 档）
PPTX 导出后重新截图与 HTML 逐页比对，字体回退导致的溢出逐页确认。

**回归基线**：`baselines/` 存两套金样的逐页渲染；`npm run regress` 像素比对（同机），`npm run baseline` 在设计有意变更时重录。

## 7. Skill 工作流（SKILL.md 主流程）

```
1. 需求澄清（一次性 ≤5 问）
   Q1 交付格式 → 定档位（Web / Office）   ← 不可后置
   Q2 受众与场合 → 给用户看风格画廊，按场合推荐 2–3 种风格
   Q3 页数/时长
   Q4 已有素材（大纲/文档/数据/图片/logo）
   Q5 硬性约束（品牌色仅在用户有明确品牌规范时接受）
2. 资产先行：真实 logo（svgl → simpleicons → favicon 链）、真实图片、真实数据；
   涉及真实产品的事实必须先核实再写入
3. `scripts/new-deck.mjs --style <id>` 脚手架建 deck 目录（种子 + 共用运行时 + 风格包）
4. 大纲 + 2 页语法样张（封面 + 最典型内容页）→ 用户确认后才批量生产
5. 逐页填充：内容形状 → 角色 → 风格版式 → 复制骨架 → 只替换内容 → 密度自查
6. node scripts/validate.mjs → 修复循环直至通过
7. 渲染截图 → P0–P3 视觉自检
8. 交付 HTML；按档位追加 PPTX / PDF / PNG
```

## 8. 里程碑（M1–M17 已全部落地，12 套风格库全量交付）

- **M1 · 最小闭环**：seed.html + base.css + 3 套 token 主题 + 版式骨架 + runtime.js + validate.mjs + 金样 deck。
- **M2 · 差异化卖点**：export-pptx.mjs 测量驱动导出 + Office 档规则 + pptx-export.md + Office 档金样。
- **M3 · 完整交付链**：export-pdf.mjs、render-png.mjs、enhance.js 语义动画、原生备注/原生图表导出。
- **M4 · 体验补强**：设计系统 02「墨韵」、DATUM 制图铺装、演讲者模式（BroadcastChannel 双窗同步 + 讲稿 + 计时器）、L14–L16 版式。
- **M5 · 质量闭环**：new-deck 脚手架、校验器全元素覆盖（R1–R12：数据比例诚实、对比度预警、文档卫生）、段内强调 text runs 导出、像素回归基线（baselines/ + regress）。
- **M6 · 排印升级**：确定性字体子集管线（思源黑 VF/思源宋/JetBrains Mono → 每 deck 约 800KB woff2，三端一致）、CJK 排印细节（halt 标点挤压、短槽位 balance 断行、正文 justify、标题 700）、构图修缮（L02 引导线+页码列、L12 垂直居中、封面鬼影数字平衡）。display/数字/mono 走子集字体，正文保持系统字体以维持 HTML↔PPTX 换行一致。
- **M8 · 竞品机制吸收**（调研驱动）：产物侧 OOXML 结构门（check-pptx）、注册制文本框合并（连续槽位组 → 单框多段落 + 精确段距）、实验性 `--embed-fonts` 字体嵌入、企业模板→品牌主题提取（import-theme）、基线重录闸门（baseline.mjs 先过校验器）、安装副本漂移检查（sync-skill --check）、R14 占位符/讲稿完整性、R3 分档修复建议、R13 裂图与裁切损失、`?edit=1` 槽内编辑模式（版式锁定+下载）、演讲台转场提示高亮。
- **M7 · 媒体版式**：`<video>/<audio>` 进入元素契约（测量/校验/导出全链路）——L17 视频主视觉、L18 视频半幅、L19 音频页、L14/L18 镜像变体；poster 锁定静止帧保证确定性，enhance.js 驱动播放语义（进页自动静音播放、点击切换、音频进度线），PPTX 用 addMedia 原生嵌入（封面为浏览器实际渲染截图），PDF 将视频替换为 poster；媒体金样 examples/media 进 CI 与回归基线。
- **M9 · 数据叙事与纪律机器化**：版式扩容到 24（L20 环形闭环、L21 矩阵盘点、L22 规格表、L23 纵向时间线、L24 同心圆系统）并配「内容形状 → 版式」决策表，让选版式从审美判断变成形状匹配；节奏纪律机器化为 R15（相邻同版式 + 连续同明暗段）；新增实战回流库 `references/failures.md`（现象→根因→修法→已固化到，交付后强制回填）；enhance.js 补齐新版式的语义动效配方（条形生长、环形顺时针点亮、矩阵逐格、纵轴自顶拉出、同心圆由外向内）。

- **M10 · 风格库平台（P0）**：风格包结构（style.css / layouts.md / manifest.json / golden）与 20 角色层；base.css 瘦身为共用底座，旧设计层迁入 `assets/legacy/`；测量与导出新增圆角、描边、燕尾箭头、旋转、阴影、竖排、单元素隔离截图（顺带修掉 cover 图截图把遮罩文字烤进图片的旧问题）；文本框合并与动画改为骨架声明（`data-merge` / `data-anim`）；校验器 style 模式 + R16 导出一致性；`check-style` / `gen-art` / `style-gallery` / `regress.mjs`；swiss 原样迁成第一个风格包，像素回归 15/15 页 0.00%，PPTX 文本框结构逐页一致；`node --test` 单测进 CI。P1–P3 按 spec 交付其余 11 种风格。
- **M11 · 风格 A 杂志（P1）**：第一个 ready 风格，18 个版式覆盖 12 个核心角色 + matrix / bars / table / gallery / video / audio；12 种风格共用的金样文字 `docs/golden-content.md`；数字改用 Playfair 等高数字（Office 映射 Times New Roman）；导出器补上整段斜体；gen-art 支持 JPEG 输出（金样配图从 MB 级降到几十 KB）。
- **M12 · 风格 B 瑞士重做（P1）**：swiss 按确认样张重做为 17 个版式（12 栏网格、单一克莱因蓝、极细巨字、方块刻度），覆盖 12 个核心角色 + matrix / bars / table / cycle / system，新增蓝页 / 墨页两种页面状态；Inter 进字体源（Office 映射 Segoe UI）；旧 legacy `swiss` 设计系统随之退役。
- **M13 · 风格 H 咨询（P1）**：17 个版式覆盖 12 个核心角色 + matrix / bars / table / cycle / system；每页「追踪标签 → 结论标题 → 图表编号 → 出处」，深海军蓝 + 一处亮蓝，海军蓝页状态；流程与对比用原生燕尾箭头，条形图可导出为原生图表（`--native-charts` 进 CI）。
- **M14 · 风格 G 摄影集（P1）**：18 个版式覆盖 12 个核心角色 + matrix / bars / table / gallery / video / audio；照片占满版面、文字退到图注，界面不用强调色，数字压在照片的半透明压暗条上（原生透明度），暗房页给金句 / 视频 / 结尾；gen-art 新增 light / horizon 两种图类，金样冷暖两组胶片色调交替。P1 四种风格至此全部交付。
- **M15 · 风格 C 发布会（P2）**：18 个版式覆盖 12 个核心角色 + matrix / bars / table / gallery / video / audio；近黑底、一页一个重点、大字居中，暖黄每页最多一处，金句用整页黄底；满版照片的渐变压暗用 `data-raster` 单独截图导出，深色圆角卡导出为原生圆角矩形。
- **M16 · P2 风格收官 + 交互画廊 + 双目录同步（P2 完成）**：一次性交付 P2 剩余三套风格——**D 报刊 · 版面**（`broadsheet`，17 版式，暖报纸双线报头 × 竖分栏线 × 暗红栏目名）、**E 大字报 · 粗野**（`poster`，17 版式，荧光绿/纯黑/米白三色冲撞 × 硬阴影色块）、**F 柔和 · 产品**（`soft`，17 版式，浅灰底白色圆角卡片 × 暖橙强调 × 连线步骤点），全部 0 errors / 0 warnings 并进 CI 与回归基线；`style-gallery.mjs` 升级为带分组筛选、场合搜索、一键复制建稿命令、多页金样灯箱与「同内容跨风格对比」的交互画廊；`sync-skill.mjs` 默认同时同步 `~/.claude/skills` 与 `~/.agents/skills`。
- **M17 · P3 风格库收官（全 12/12 套 `ready` · 207 版式完成）**：一次性交付 P3 全部四套风格——**I 日式 · 极简**（`zen`，17 版式，和纸大留白 × 思源宋体 Light 纯中文竖排 × 单粒朱砂圆点 × Inter 超细数字）、**J 拼贴 · 手账**（`scrapbook`，17 版式，牛皮纸 × 倾斜拍立得 × 半透明彩色和纸胶带 × 便利贴 × 霞鹜文楷）、**K 新中式 · 东方**（`oriental`，17 版式，宣纸双边书框 × 竖排极粗宋体 × 朱砂方圆印章 × 去饱和影像）、**L 工程制图**（`datum`，17 版式，重做的 DATUM 制图语汇 × 裁切角标 × 三格工程图签栏 × 底部锚定与足量配图）；`fetch-fonts.mjs` 补齐 `SourceHanSerifSC-Light` 与 `LXGWWenKai`（SIL OFL 1.1）；全部 12 套风格 + 2 套 legacy 金样共 14 组进入 CI 与像素回归基线。

- **M18 · 演示舞台 + 杂志风格升级**：runtime.js 补上 §3 预留的 Web 档增强层——横向推屏转场、Esc 缩略图总览、`data-step` 逐条点亮（演讲台按 → 同步推进并显示步骤）、风格以 `--fx` 声明的 WebGL 氛围画布（只在演示模式，按页 token 着色，B 冻结），全部在 `?flat=1` 之外，测量 / 校验 / 导出不受影响；magazine 增加 6 个 `-type` 纯排版版式（cover / section / closing / kpi / process / points，无图时不再填抽象图）与 5 套 `data-palette` 配色（`new-deck.mjs --palette`），页眉页脚等宽字降到 12–13px；R4 改为按 `metaClasses` 分层、R15b 风格库收紧到 4 页（旧金样记欠账）；PPTX 烘焙图改为 2 倍截图（failures.md #11）。风格库 213 个注册版式。

## 9. 风险与对策

| 风险 | 对策 |
|---|---|
| PPTX 映射的字体回退错位（花叔已知痛点） | 主题字体栈只选 PowerPoint 常见字体的 webfont 版本；导出后逐页比对是硬性流程 |
| 版式扩展导致三处不同步 | checklist 中设 P0 项；金样 deck 兼作回归基准，改动后必须重跑 validate + 截图比对 |
| SKILL.md 膨胀失控 | 硬上限 400 行，超出即拆入 references/ |
| AGPL 污染 | 只读归藏系项目学思路，任何骨架/CSS/校验规则均独立实现；可复用代码仅取自 MIT 的 html-ppt-skill 与 huashu-design |
