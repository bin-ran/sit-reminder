# 久坐提醒

基于 Electron + Vue 3 + Vite 的 Windows 托盘常驻久坐提醒与桌面健康伴侣。

## 功能

- **多节奏预设**：内置「标准久坐 45/5」「番茄专注 25/5」「深度心流 60/8」「20-20-20 护眼 20/1」及自定义工作/休息时长
- **三档休息引导**：支持「置顶呼吸小窗」「全屏沉浸模式」与「系统锁屏（10 秒缓冲倒计时）」，内置 10 秒呼吸节拍光环与肩颈/护眼/拉伸/补水动作引导，支持「我休息好了」「稍后提醒」与快捷饮水打卡
- **微习惯提醒**：独立的 20-20-20 护眼远眺提醒与定时喝水提醒，支持每日饮水目标进度追踪
- **多样柔和提示音**：基于 Web Audio API 合成「清风风铃」「空灵颂钵」「清晨水滴」「轻柔提示」四种音效并支持试听
- **智能暂停与快捷键**：系统空闲或锁屏自动暂停、跨午夜免打扰时段、全局快捷键（`Alt+Shift+P` 暂停/继续、`Alt+Shift+B` 立即休息）
- **健康统计洞察**：连续健康天数、休息完成率、今日对比昨日、近 7 天趋势图与 24 小时时段久坐分布图
- **自动更新与托盘**：支持通过 GitHub Releases 自动检查、下载并重启安装新版本；自定义无边框标题栏，支持温润浅色 / 静谧深色 / 跟随系统主题；托盘常驻一键暂停、上下班打卡、喝水打卡、切换预设与开机自启
- **本地存储**：所有设置与统计仅保存在本地（`userData/sit-reminder.json`）

## 技术栈

- Electron、Vue 3、Vite、TypeScript
- Pinia、Vue Router（文件路由）、UnoCSS、VueUse

## 快速开始

```bash
pnpm install
pnpm electron:dev
```

首次安装如果 Electron 二进制缺失，可执行：

```bash
ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/ node node_modules/electron/install.js
```

## 构建与打包

```bash
# 类型检查 + 构建 + 打包安装程序（NSIS）
pnpm electron:build

# 仅打包（复用已有构建产物）
pnpm electron:preview

# 推送 tag 触发 GitHub Actions 自动构建并发布到 Releases
git tag v0.1.1
git push origin v0.1.1

pnpm type-check
pnpm lint
```

## 项目结构

```
├── electron/          # 主进程
│   ├── main.ts        # 生命周期、单实例
│   ├── app.ts         # IPC、通知、音频触发、托盘与快捷键协调
│   ├── timer.ts       # 计时状态机（绝对时间戳 + 护眼/饮水子计时）
│   ├── updater.ts     # GitHub Releases 自动更新与下载状态管理
│   ├── store.ts       # 设置与每日/分时段统计持久化
│   ├── shortcuts.ts   # 全局快捷键管理
│   ├── windows.ts     # 无边框主窗口 / 悬浮与全屏休息窗
│   ├── tray.ts        # 托盘菜单与状态
│   └── preload.ts     # contextBridge API
├── shared/            # 主进程与渲染层共享类型与预设
├── src/               # 渲染进程
│   ├── components/    # 标题栏、侧边栏、概览/统计/设置视图
│   ├── pages/
│   │   ├── index.vue  # 主面板壳层
│   │   └── break.vue  # 休息引导窗
│   ├── stores/app.ts  # Pinia 状态与主题同步
│   └── utils/         # 时间格式化与 Web Audio 音效合成
└── public/            # 图标等静态资源
```

## 说明

- 计时逻辑全部在主进程，渲染层只做展示，窗口关掉也不影响计时。
- 关闭主窗口等于收进托盘；从托盘菜单「退出」才会真正退出。
- 开机自启仅在打包后生效。
