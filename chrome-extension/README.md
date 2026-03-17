# Biji 侧边栏笔记（Chrome 插件）

一个在任意网页右侧打开的浮动笔记侧边栏，支持 Markdown 写作、分屏预览、标签检索、导入导出与一键复制为微信公众号排版 HTML。

## 项目结构

- [manifest.json](file:///Users/gaoluchuan/Documents/trae_projects/biji/chrome-extension/manifest.json)：MV3 配置与权限声明
- [background.js](file:///Users/gaoluchuan/Documents/trae_projects/biji/chrome-extension/background.js)：service worker（右键菜单、备份提醒徽标）
- popup/
  - [popup.html](file:///Users/gaoluchuan/Documents/trae_projects/biji/chrome-extension/popup/popup.html)：插件入口
  - [popup.js](file:///Users/gaoluchuan/Documents/trae_projects/biji/chrome-extension/popup/popup.js)：向当前标签页发送切换消息
- content/
  - [contentScript.js](file:///Users/gaoluchuan/Documents/trae_projects/biji/chrome-extension/content/contentScript.js)：消息监听与触发侧边栏
  - [ui.js](file:///Users/gaoluchuan/Documents/trae_projects/biji/chrome-extension/content/ui.js)：侧边栏 UI（拖拽调宽、全屏写作、编辑器、导入导出）
  - [storage.js](file:///Users/gaoluchuan/Documents/trae_projects/biji/chrome-extension/content/storage.js)：chrome.storage.local 笔记存储与限制（单条最大 2MB）
  - [markdown.js](file:///Users/gaoluchuan/Documents/trae_projects/biji/chrome-extension/content/markdown.js)：Markdown 渲染与微信公众号 HTML 转换
  - [ns.js](file:///Users/gaoluchuan/Documents/trae_projects/biji/chrome-extension/content/ns.js)：工具函数与安全处理
- vendor/
  - CodeMirror 5（编辑器）
  - Marked（Markdown 解析）
- tools/
  - [stress.html](file:///Users/gaoluchuan/Documents/trae_projects/biji/chrome-extension/tools/stress.html)：压力测试页

## 安装与使用

见 [docs/INSTALL.md](file:///Users/gaoluchuan/Documents/trae_projects/biji/chrome-extension/docs/INSTALL.md) 与 [docs/USAGE.md](file:///Users/gaoluchuan/Documents/trae_projects/biji/chrome-extension/docs/USAGE.md)。

## 测试与验收

见 [docs/TESTING.md](file:///Users/gaoluchuan/Documents/trae_projects/biji/chrome-extension/docs/TESTING.md)（包含 Chrome 90+ 兼容性检查与 50+ 笔记压力测试步骤）。

