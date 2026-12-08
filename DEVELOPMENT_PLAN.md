# 个人工作生活专属 App — 开发计划

> 依据：`PRD.md`（v1.0）
> 目标：桌面程序，双击 exe 运行，本地独立数据文件，无登录/联网/云/部署/手机端
> 环境：Node v22.22.2、npm 10.9.7、Windows
> 日期：2026-12-07

---

## 0. 技术选型与理由

### 选型：Electron + 原生 HTML/CSS/JS + 本地 JSON 文件

| 决策 | 选择 | 理由 |
|---|---|---|
| 桌面外壳 | Electron | 满足「双击 exe、不用浏览器」；主进程可直接用 Node `fs` 读写本地文件，正好满足「数据落在本机独立文件」 |
| 界面技术 | 原生 HTML/CSS/JS，不引前端框架 | 界面结构已在 PRD 中确定，原生足够；减少依赖、体积小、启动快、无构建链复杂度 |
| 数据存储 | 单个 JSON 文件，主进程 `fs` 读写 | 可读、可拷贝、可备份，符合用户「独立文件」要求 |
| 打包 | electron-builder 生成 Windows x64 exe | 一条命令产出可双击的安装/绿色包 |
| 图标 | 内联 SVG / CSS 形状 | 保持界面清爽，不依赖图标库 |

### 明确排除

- 不用 React/Vue/TypeScript（第一版无必要）
- 不用 Tauri（需 Rust + MSVC 构建环境，当前环境未验证，风险高）
- 不用任何数据库（低性能需求，JSON 文件足够）
- 不用任何联网依赖；**开发阶段安装依赖需联网，成品运行时完全离线**

### 数据文件位置

采用**绿色便携方式**：exe 放在 `D:\李慧的App\`，数据文件固定在同目录 `D:\李慧的App\data\worklife.json`。
好处：路径直观、方便「打开所在文件夹」、用户可直接拷贝整个目录备份；与 PRD 示例路径一致。
注意：不要装到 `C:\Program Files`（无写权限）。

---

## 1. 项目结构与依赖

### 目录结构

```
D:/李慧的App/
├── PRD.md                        # 需求依据（已完成）
├── DEVELOPMENT_PLAN.md           # 本计划
├── package.json
├── package-lock.json
├── electron-builder.yml          # 打包配置
├── src/
│   ├── main/
│   │   ├── index.js              # 主进程入口：窗口创建、应用生命周期
│   │   ├── store.js              # 数据读写：加载、原子写入、路径管理
│   │   └── ipc.js                # IPC 处理器：读写/备份/恢复/打开文件夹/清空
│   ├── preload/
│   │   └── index.js              # 安全桥接：向页面暴露有限的 API
│   └── renderer/
│       ├── index.html            # 应用外壳（侧边栏 + 内容容器）
│       ├── styles/
│       │   ├── base.css          # CSS 变量、重置、通用组件
│       │   └── app.css           # 布局与各模块样式
│       └── js/
│           ├── app.js            # 路由切换、初始化
│           ├── state.js          # 内存状态与订阅更新
│           ├── api.js            # 封装 preload 暴露的 API
│           ├── utils.js          # 日期、ID、金额等工具
│           └── modules/
│               ├── dashboard.js  # 首页总览
│               ├── today.js      # 今日计划
│               ├── dev.js        # 开发工作
│               ├── fitness.js    # 健身计划
│               ├── diet.js       # 饮食计划
│               ├── games.js      # 游戏娱乐
│               └── settings.js   # 数据与设置
├── data/                         # 运行时生成，不纳入版本管理
│   └── worklife.json
└── dist/                         # 打包输出
    └── 个人工作台 Setup.exe
```

### 初始化命令

```bash
cd "D:/李慧的App"
npm init -y
npm install --save-dev electron electron-builder
```

### package.json 关键配置

```json
{
  "name": "worklife-app",
  "version": "1.0.0",
  "main": "src/main/index.js",
  "scripts": {
    "start": "electron .",
    "build": "electron-builder --win --x64",
    "pack": "electron-builder --dir"
  }
}
```

### electron-builder.yml 要点

- `appId`: `com.local.worklife`
- `productName`: `个人工作台`
- `win.target`: `nsis`（生成安装版 exe）或 `portable`（绿色版），第一版建议 `nsis`
- `asar`: true（打包源码）；数据文件在 `data/` 目录，置于 app 之外，不受影响
- `files`: 只包含 `src/**`，排除 `data/`、`dist/`、`*.md`

---

## 2. 数据文件设计

### worklife.json 结构

```json
{
  "version": 1,
  "quickNotes": [
    { "id": "uuid", "text": "记得买蛋白粉", "createdAt": "ISO8601" }
  ],
  "todayTasks": [
    {
      "id": "uuid",
      "title": "完成登录模块重构",
      "date": "YYYY-MM-DD",
      "timeRange": "09:00-11:00",
      "priority": "high|medium|low",
      "module": "dev|fitness|diet|games|",
      "completed": false,
      "repeat": "none|daily|weekly",
      "createdAt": "ISO8601"
    }
  ],
  "dev": {
    "tasks": [
      { "id": "uuid", "title": "优化首页加载", "status": "todo|doing|done", "description": "", "createdAt": "ISO8601" }
    ],
    "notes": [
      { "id": "uuid", "title": "Electron 打包踩坑", "content": "", "createdAt": "ISO8601" }
    ]
  },
  "fitness": {
    "weeklyPlan": [
      { "day": 1, "content": "上肢" }
    ],
    "sessions": [
      {
        "id": "uuid",
        "date": "YYYY-MM-DD",
        "name": "上肢",
        "exercises": [
          { "name": "杠铃卧推", "sets": 4, "reps": 8, "weight": 60 }
        ]
      }
    ]
  },
  "diet": {
    "goals": { "calories": 2000, "water": 8, "gameMinutes": 300 },
    "meals": [
      { "id": "uuid", "date": "YYYY-MM-DD", "type": "breakfast|lunch|dinner|snack", "food": "燕麦鸡蛋", "calories": 420, "note": "" }
    ],
    "water": { "YYYY-MM-DD": 5 },
    "foodTemplates": [
      { "id": "uuid", "name": "鸡胸米饭", "calories": 680 }
    ]
  },
  "games": {
    "list": [
      { "id": "uuid", "name": "艾尔登法环", "status": "notStarted|playing|cleared", "note": "" }
    ],
    "sessions": [
      { "id": "uuid", "gameId": "uuid", "start": "ISO8601", "end": "ISO8601", "minutes": 90 }
    ]
  }
}
```

### 读写规则

- 启动时若文件不存在：用上述默认结构创建并写入。
- 每次数据变更：主进程收到写请求 → 写临时文件 `worklife.json.tmp` → 重命名覆盖 `worklife.json`（原子写入，防止中途断电损坏文件）。
- 前端只通过 `window.api` 调用 IPC，**不直接接触 `fs`**（`contextIsolation: true`，`nodeIntegration: false`）。
- 日期统一用本地时区的 `YYYY-MM-DD`，不用 UTC，避免跨天错位。

---

## 3. 分阶段开发任务

### 阶段 0：技术验证（先跑通最 risky 的部分）

**任务**
1. `npm init`、`npm install electron electron-builder`
2. 写最小 `src/main/index.js`，`npm start` 能弹出一个空白窗口
3. 在 main 进程用 `fs` 写一次 `data/worklife.json`，重启后读回来，确认数据还在
4. 配好 `electron-builder.yml`，执行 `npm run build`，确认 `dist/` 产出 exe
5. 双击 exe，确认能启动且能写数据文件

**完成标志**：空白窗口 + exe 可启动 + 数据文件可读写且重启保留
**为什么先做**：打包和文件权限是最大不确定性，前置验证避免最后返工

---

### 阶段 1：数据层与 IPC 通道

**任务**
1. `src/main/store.js`：实现 `load()`、`save(data)`（原子写入）、`getDataPath()`、`ensureDataFile()`
2. `src/main/ipc.js`：注册通道
   - `data:read` → 返回完整数据
   - `data:write` → 接收完整数据并保存
   - `file:openFolder` → 打开数据文件所在目录
   - `backup:export` → 另存为带时间戳的副本
   - `backup:restore` → 选择文件、校验 JSON 结构后覆盖
   - `data:clear` → 二次确认后重置为空结构
3. `src/preload/index.js`：用 `contextBridge.exposeInMainWorld('api', {...})` 暴露上述能力
4. `src/renderer/js/state.js`：内存状态对象 + `commit(mutator)`（改状态后写盘并通知界面重绘）
5. `src/renderer/js/api.js`：封装 `window.api`

**完成标志**：在开发者工具里调用 API 能读到初始数据、改一次写盘成功、重启后仍在

---

### 阶段 2：应用外壳与路由

**任务**
1. `index.html`：左侧固定侧边栏（七个入口）+ 右侧 `<main>` 容器 + 顶部标题槽
2. `base.css`：CSS 变量、重置、卡片/按钮/输入框等基础组件
3. `app.css`：整体布局与响应式下限（桌面窗口最小尺寸）
4. `app.js`：点击导航切换页面，调用对应模块的 `render(container, state)`；首页为默认页
5. 每个模块文件先放一个 `render()` 占位，保证七页都能打开不报错

**完成标志**：七个入口都能切换，右侧显示对应占位内容，顶栏显示当前页标题

---

### 阶段 3：首页总览

**任务**
1. 顶部：根据当前时间显示问候语 + 日期
2. 今日计划区块：读 `todayTasks` 中当天未完成任务，显示勾选框/标题/优先级/时间段；已完成任务划线置灰；点击「查看全部」跳转今日计划
3. 首页勾选任务 → 更新 `completed` 并 `commit()`
4. 快速备忘：输入框回车 → 追加到 `quickNotes` 并保存；显示最近一条
5. 四张摘要卡：分别计算「开发中任务数」「本周健身完成/计划次数」「今日摄入热量」「待玩游戏数」；点击跳转对应模块

**完成标志**：PRD 第 3 节全部呈现；摘要数字与模块内数据一致；勾选和备忘重启后保留

---

### 阶段 4：今日计划 + 开发工作

**今日计划**
1. 按日期查询任务列表，可切换到其他日期
2. 新增（标题/日期/时间段/优先级/所属模块/重复）、编辑、删除
3. 勾选完成/取消
4. 重复任务：按天或按周自动生成到对应日期

**开发工作**
1. 三列看板（待办 / 进行中 / 完成），每列显示任务卡片和数量
2. 新建任务、编辑、删除
3. 状态切换：用 HTML5 拖放 API 拖动卡片改状态（同时提供按钮方式作为兜底）
4. 踩坑笔记：新增、编辑、删除，显示标题和时间
5. 首页摘要的「进行中任务数」从 `dev.tasks` 中 `status === 'doing'` 计算

**完成标志**：PRD 5.2 / 5.3 的操作全部可用；看板拖动可靠；数据重启保留

---

### 阶段 5：健身计划 + 饮食计划

**健身计划**
1. 周计划：七天格，设置/修改每天训练内容，显示本周完成打卡状态（由 `sessions` 中日期推断）
2. 记录训练：选日期、填训练名、增删动作（名称/组数/次数/重量）
3. 历史训练列表，查看某次明细
4. 简单趋势：对同一动作按日期画出重量或次数变化（可用纯 CSS 条形，不引图表库）
5. 首页摘要：本周已完成次数 / 周计划条目数

**饮食计划**
1. 顶部目标卡：今日摄入合计 vs 热量目标；饮水杯数 vs 目标，点一下加一杯、可回退
2. 三餐记录：新增（餐次/食物/热量/备注）、编辑、删除；按日期分组
3. 食物模板：把常吃食物存为模板，记餐时一键带入
4. 设置每日热量/饮水目标（与设置页共用同一份 `goals`）
5. 首页摘要：今日摄入热量合计

**完成标志**：PRD 5.4 / 5.5 的操作全部可用；热量和饮水数字随记录即时变化

---

### 阶段 6：游戏娱乐 + 数据与设置

**游戏娱乐**
1. 游戏清单：新增（名称/状态/备注）、改状态、删除
2. 随机推荐：从待玩游戏中随机抽一个，点「换一个」重抽（排除刚抽过的）
3. 计时：选中游戏 → 开始（记 `start`）→ 结束（记 `end`，算 `minutes`）；异常关闭时未完成会话不计数
4. 本周合计时长
5. 首页摘要：待玩清单条数

**数据与设置**
1. 显示数据文件完整路径 + 「打开所在文件夹」
2. 备份导出：`backup:export`，文件名带时间戳
3. 恢复：`backup:restore`，选择文件后校验结构再覆盖，前二次确认
4. 每日目标设置（热量/饮水/游戏时长），与饮食、游戏模块共用
5. 清空数据：二次确认弹窗，取消不改动、确认才重置

**完成标志**：PRD 5.6 / 5.7 全部可用；备份文件能在磁盘上找到；恢复后数据正确

---

### 阶段 7：联调、验收与打包

**任务**
1. 按 PRD 第 10 节 15 条验收标准逐条实测，记录结果
2. 修复发现的缺陷，回归验证
3. 最终 `npm run build` 生成 exe
4. 在**断网**环境下双击 exe，完整走一遍主要流程
5. 重启电脑后再打开，确认数据仍在

**完成标志**：15 条验收标准全部通过；exe 可独立运行

---

## 4. 关键技术要点

| 主题 | 做法 |
|---|---|
| 安全 | `contextIsolation: true`，`nodeIntegration: false`，只通过 preload 暴露白名单 API |
| 原子写入 | 写 `.tmp` → `fs.renameSync` 覆盖，避免写一半损坏 |
| 状态更新 | 单一 `state` 对象，所有修改走 `commit()`；`commit` 负责写盘 + 触发当前页重绘 |
| 日期 | 本地时区 `YYYY-MM-DD`，用 `new Date()` 拼接本地年月日，不用 `toISOString().slice(0,10)`（会按 UTC 偏移） |
| 拖拽 | HTML5 drag and drop；`dragstart` 带任务 id，`drop` 改状态；同时提供按钮兜底 |
| 计时 | `Date.now()` 差值，分钟向上取整；跨午夜按实际时长计 |
| ID | `crypto.randomUUID()` |
| 随机推荐 | `Math.random()`，排除上一次结果 |
| 渲染 | 每个模块导出 `render(container, state)` 和必要的事件绑定；切页时重新渲染当前容器 |

---

## 5. 风险与对策

| 风险 | 对策 |
|---|---|
| electron-builder 下载慢 / 失败 | 阶段 0 先验证；必要时配置 npm 镜像或手动下载 Electron 二进制 |
| 打包体积大（约 100MB+） | 用户已知并接受 B 方案；不引前端框架，控制体积 |
| Windows Defender / SmartScreen 提示 | 自签名 exe 可能告警；告知用户属正常现象，可本地添加信任 |
| 数据文件被误删或损坏 | 原子写入 + 自动备份副本 + 恢复功能；启动时校验 JSON，损坏时提示用备份恢复 |
| 中文路径问题 | Node `fs` 支持 UTF-8 路径；测试中全程使用中文目录名验证 |
| 用户误清空数据 | 清空和恢复均需二次确认 |

---

## 6. 最终交付物

1. `dist/个人工作台 Setup.exe` — 可双击安装运行的桌面程序
2. `D:/李慧的App/data/worklife.json` — 本地独立数据文件
3. `PRD.md` + `DEVELOPMENT_PLAN.md` — 需求与开发依据
4. 源码目录 `src/` — 便于后续迭代

---

## 7. 执行顺序速查

```
阶段 0 技术验证 → 阶段 1 数据层 → 阶段 2 外壳路由 → 阶段 3 首页
→ 阶段 4 今日计划+开发 → 阶段 5 健身+饮食 → 阶段 6 游戏+设置
→ 阶段 7 验收打包
```

每个阶段结束都应能独立运行并可演示，不把问题积累到最后。
