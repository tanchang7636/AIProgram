# 项目上下文

「百日跑步·火箭计划」：手机端 H5 打卡应用（375px 视口设计，深色太空主题，中文界面）。用户挑战 100 天跑步打卡，1 公里 = 1000 米爬升高度，累计高度驱动火箭从地面飞向月球（38.4 万公里，8 个里程碑节点）。**前端本地 localStorage 兜底 + 云端同步（Supabase）**：打卡每次变更后异步推送服务器，换浏览器/设备可用 6 位同步码恢复数据（并集合并，不丢记录）。

## 技术栈

- **核心**: Vite 7, TypeScript（Vanilla，无框架）, Express（托管前端 + 云同步 API）
- **云端存储**: Supabase（表 `rocket_records` / `rocket_sync_codes`，服务端 service_role_key 操作，RLS 已启用但无 policy——场景 A）；schema 定义在 `src/storage/database/shared/schema.ts`（Drizzle，CLI 管理：`coze-coding-ai db generate-models` / `db upgrade`）
- **UI**: Tailwind CSS 3 + 自定义 CSS 动画（`src/index.css`）
- **字体**: ZCOOL QingKe HuangYou（标题/.font-display）、Orbitron（数字/.font-num）、Noto Sans SC（正文），经 Google Fonts CN 域引入
- **设计规范**: 见 `DESIGN.md`（深色太空 / 霓虹橙火焰 / 黄铜里程碑徽章），改动 UI 前先读它

## 目录结构

```
├── scripts/            # 构建与启动脚本（勿改）
├── server/             # Express：vite.ts 托管、routes/index.ts（示例接口）、routes/cloud.ts（云同步 API）
│   └── src/storage/database/supabase-client.ts   # Supabase 客户端（模板，勿改）
├── src/
│   ├── index.css       # 全局样式：主题 Token、火箭/星空/粒子和所有动画
│   ├── index.ts        # 客户端入口（调 initApp）
│   ├── main.ts         # App 外壳、底部 3 Tab 导航、首次引导（新建/同步码恢复）、启动后台同步
│   ├── lib/
│   │   ├── cloud.ts    # 云同步客户端：cloudSave/cloudLoad/cloudLink/cloudResolve + mergeData 并集合并 + syncOnBoot
│   │   ├── data.ts     # 8 个里程碑定义（含 img 舷窗照）+ portholeForHeight 高度→风景映射 + 32 条激励文案 + KM_TO_M 换算
│   │   ├── store.ts    # localStorage 数据层（rocket100.v1）与派生计算（含 heightAfterDate）；AppData 含 userKey/syncedAt/syncCode
│   │   └── utils.ts    # 日期与数字格式化
│   ├── ui/
│   │   ├── ctx.ts      # 页面共享上下文 AppCtx（data/today/refresh）
│   │   ├── dom.ts      # DOM 工具：h()、countUp 数字滚动、buildStars、particleBurst、openOverlay
│   │   ├── rocket.ts   # 绘本风 SVG 火箭（分层火焰，CSS 驱动抖动）
│   │   ├── sky.ts      # 随高度分层的天空主题（渐变/星数/云/极光/地球/月球）
│   │   ├── celebrate.ts# 里程碑庆祝卡队列 + 激励 toast
│   │   ├── modals.ts   # 打卡/补录统一录入弹窗（可切日期）+ 欢迎引导（新建/同步码恢复两种模式）
│   │   └── syncModal.ts # 云同步面板：生成同步码、立即同步、输入同步码恢复合并
│   └── pages/
│       ├── home.ts     # 今日飞行：仪表盘 + 火箭场景 + 打卡升空仪式（头部含云同步入口按钮）
│       ├── spacemap.ts # 太空地图：纵向高度轴（对数插值定位火箭，顶=月球 底=地面）
│       └── records.ts  # 百日记录：统计 + 10x10 格子（点击可补录）+ 近30天 SVG 折线图 + 补录
├── DESIGN.md           # 设计规范（改动 UI 前必读）
├── index.html          # 入口 HTML
├── public/porthole/    # 9 张舷窗风景照（AI 生成，0-launch 地面 + 1~8 对应 8 个里程碑层级）
└── vite.config.ts      # Vite 配置（HMR: 6000 端口 /hot/vite-hmr）
```

## 云同步 API（server/routes/cloud.ts）

- `POST /api/cloud/save` — { userKey, data } 整份数据 upsert（`rocket_records`）
- `GET /api/cloud/load?userKey=` — 拉取整份数据
- `POST /api/cloud/link` — { userKey } 生成 6 位同步码（`rocket_sync_codes`，23503 时自动建占位记录）
- `POST /api/cloud/resolve` — { code } 同步码 → userKey + 数据（换设备恢复入口）

**注意**：改 `server/` 下代码后，若 tsx watch 未自动重启（新文件场景），`touch server/server.ts` 触发重启。

## 关键机制

- **localStorage 键**: `rocket100.v1` → `{ startDate, records: {日期: km}, seenMilestones, onboarded, userKey?, syncedAt?, syncCode? }`；同日多次打卡**累加**；修改数据结构需兼容旧数据
- **云同步链路**: 打卡/补录/引导确认后 `void cloudSave(data)` 异步推送（失败静默、本地兜底）；启动时 `syncOnBoot()` 先推后拉并 `mergeData` 并集合并（开始日期取较早、每日公里取较大、里程碑取并集）后写回两端；换设备用 6 位同步码（`cloudResolve`）恢复合并
- **渲染模式**: 无框架，页面 = 模板字符串 innerHTML + querySelector 绑事件；状态变更后调 `ctx.refresh()` 重绘当前 Tab（动画场景除外，用 DOM class 原地驱动）
- **打卡仪式**（home.ts `playLaunch`）: `.launching` class 触发火焰变大/星空下移/屏幕微震 → countUp 滚动数字 → toast → 里程碑卡队列（`seenMilestones` 去重）
- **高度轴定位**（spacemap.ts `rocketY`）: 站点等距 168px，站点间按 `log(h+1)` 插值，覆盖 0 ~ 3.844 亿米的巨大跨度
- **SVG 火焰注意**: `<g transform>` 会被 CSS transform 覆盖，火焰动画必须加在内层 path 上并设 `transform-box: fill-box`

## 包管理规范

**仅允许使用 pnpm**。常用命令：`pnpm add <pkg>` / `pnpm add -D <pkg>` / `pnpm install` / `pnpm remove <pkg>`

## 开发规范

- 使用 Tailwind CSS + 自定义 CSS 类（语义化命名见 index.css 分区注释）
- TypeScript `strict`：禁止隐式 `any`/`as any`；事件对象、解构项显式标注类型；清理未使用导入
- `tsc` lib 为 ES2020：禁用 `replaceAll` 等 ES2021+ API（用 split/join 替代）

## 测试

- 交付前必跑 `pnpm validate`（ts-check + lint + stylelint）；冒烟需覆盖云同步 API：`/api/cloud/save`、`/api/cloud/load`、`/api/cloud/link`、`/api/cloud/resolve`（有效码与无效码路径）
- **注意**：改 `server/` 下代码后 tsx watch 若未重启（新文件），`touch server/server.ts` 触发重启

