# 🍅 番茄钟 · Pomodoro Desktop

> 一个简洁高效的桌面番茄计时器，基于 Electron 构建，帮助你专注工作、提升效率。

![Platform](https://img.shields.io/badge/platform-Windows-blue)
![Electron](https://img.shields.io/badge/electron-v33-9feaf9)
![License](https://img.shields.io/badge/license-MIT-green)

## ✨ 功能特性

- **🍅 番茄工作法** — 25 分钟专注 + 5 分钟短休息 + 15 分钟长休息，完全可自定义
- **🎨 圆环进度条** — 剩余时间一目了然，颜色随模式变化（专注红 / 休息绿 / 长休息蓝）
- **🔔 系统托盘** — 最小化到托盘，托盘图标实时显示当前进度
- **📢 桌面通知** — 每一轮结束时弹出系统通知提醒
- **📊 数据统计** — 今日/本周/总计完成数，最近 7 天柱状图，历史记录
- **⚙️ 灵活设置** — 自定义时长、长休息间隔、提示音开关、自动开始下一阶段
- **🔒 安全设计** — 启用 `contextIsolation`，通过 `preload.js` 安全暴露 API

## 📸 界面预览

<!-- TODO: 补充应用截图 -->
<!-- ![计时界面](./screenshots/timer.png) -->
<!-- ![统计面板](./screenshots/stats.png) -->
<!-- ![设置面板](./screenshots/settings.png) -->

## 🛠 技术栈

| 技术 | 用途 |
|---|---|
| [Electron](https://www.electronjs.org/) | 桌面应用框架 |
| 原生 HTML / CSS / JavaScript | 界面与逻辑（零前端框架依赖） |
| SVG + Canvas | 圆环进度条 & 托盘图标绘制 |
| Web Audio API | 结束时提示音 |
| localStorage | 设置与统计数据持久化 |
| [electron-builder](https://www.electron.build/) | 打包分发 |

## 📥 下载使用

> **无需安装 Node.js，下载即用！**

1. 前往 [Releases 页面](https://github.com/ccc313/-pomodoro-desktop/releases) 下载最新版 `番茄钟-v1.0.0.zip`
2. 解压后双击 `番茄钟.exe` 即可运行

## 🚀 开发者运行

### 环境要求

- [Node.js](https://nodejs.org/) >= 18
- npm >= 9

### 安装与运行

```bash
# 克隆仓库
git clone https://github.com/ccc313/-pomodoro-desktop.git
cd pomodoro-desktop

# 安装依赖
npm install

# 启动应用
npm start
```

### 打包为 Windows 可执行文件

```bash
npm run pack
```

打包文件生成在 `release/` 目录，压缩后即可分发。

## 📁 项目结构

```
pomodoro-desktop/
├── main.js           # Electron 主进程（窗口管理、托盘、通知）
├── preload.js        # 预加载脚本（安全桥接）
├── index.html        # 主界面布局
├── renderer.js       # 渲染进程（计时逻辑、统计、设置）
├── styles.css        # 样式表
├── package.json      # 项目配置
└── .gitignore
```

## 🎯 使用方法

1. **计时页** — 点击"开始"启动番茄钟，圆环会显示剩余时间
2. **切换模式** — 顶部可切换专注 / 短休息 / 长休息
3. **统计页** — 查看今日、本周、总计的番茄完成数
4. **设置页** — 自定义时长和偏好，点击"保存"生效
5. **系统托盘** — 关闭窗口后应用仍在托盘运行，右键可退出

## 📝 License

MIT © 2025
