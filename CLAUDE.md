# 番茄钟 Pomodoro Desktop

基于 Electron 的桌面番茄工作法计时器。

## 技术栈
- Electron v33
- 原生 HTML/CSS/JavaScript（零前端框架依赖）
- Web Audio API（提示音）
- Canvas（托盘图标）
- localStorage（数据持久化）

## 项目结构
```
main.js      — Electron 主进程（窗口、托盘、通知、IPC）
preload.js   — 预加载脚本（contextBridge 安全桥接）
index.html   — 主界面（计时/统计/设置三个标签页）
renderer.js  — 渲染进程逻辑（计时、统计、设置、动画）
styles.css   — 样式表
```

## 开发命令
- `npm start` — 启动应用
- `npm run build` — 打包为 Windows 安装包（NSIS）
- `npm run pack` — 打包为目录（用于调试）

## 架构要点
- 启用 `contextIsolation: true`，禁用 `nodeIntegration`
- 渲染进程通过 preload.js 暴露的 `window.api` 与主进程通信
- 关闭窗口时隐藏到托盘，不退出进程
- 托盘图标通过 Canvas 实时绘制，反映当前进度
