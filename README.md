# Side Notes · 边栏笔记

简单、好用的浏览器侧边栏与全屏笔记扩展。随时记录灵感、分屏预览 Markdown、支持粘贴图片、导入导出与本地存储。无需登录，离线可用。

## 主要能力
- 侧边栏与全屏两种模式，内容保持一致
- Markdown 编辑与分屏实时预览
- 直接粘贴图片或图片链接，自动插入并显示
- 支持微信排版复制（生成可粘贴到公众号编辑器的 HTML）
- 标签筛选、搜索、最近更新排序
- 导入 `.md/.txt` 与整库备份/恢复 `.json`
- 本地存储，离线可用；定时保存与状态提示

## 全屏与侧边栏
- 侧边栏：固定在浏览器右侧，支持拖拽调宽
- 全屏：独立标签页，支持分屏预览与编辑区域拉伸
- 两端监听存储变化，保持内容实时一致

## 图片粘贴
- 从剪贴板粘贴图片或图片 URL，自动插入为 `<img src="...">` 并在预览中显示
- 为降低体积，粘贴图片会等比压缩至最长边不超过 1600px、质量约 0.85
- 单条笔记最大 2MB，如超限会提示并暂停保存

## 安装
1. 打开 Chrome，访问 `chrome://extensions/`
2. 打开右上角「开发者模式」
3. 点击「加载已解压的扩展程序」
4. 选择 `chrome-extension/` 目录
5. 点击工具栏图标或右键菜单打开侧边栏

## 使用
- 顶部工具栏支持：分屏预览、删除、复制为公众号 HTML、标签编辑
- 侧边栏可拖拽调整宽度；全屏分屏中间拖拽调整编辑区宽度
- 选择列表中的笔记进行编辑，自动保存与状态提示
- 搜索与标签在左侧列表中可快速过滤

## 权限说明
- `activeTab, tabs`：在当前页面打开、控制侧边栏与全屏页
- `storage`：本地存储笔记与 UI 状态
- `downloads`：备份/导出文件
- `clipboardWrite`：复制公众号 HTML
- `sidePanel, alarms`：侧边栏与定时提醒

## 路线图
- 拖拽图片到编辑区自动插入
- 工具栏快捷格式按钮与快捷键提示
- 预览目录锚点与长文导航
- 更丰富主题与暗色模式细节

## English · Side Notes
Side Notes is a lightweight Chrome extension for note-taking in a right-hand side panel or fullscreen tab. It supports Markdown split preview, image pasting, WeChat-friendly HTML copy, import/export and local storage.

### Highlights
- Side panel and fullscreen modes with synchronized content
- Markdown editor with live split preview
- Paste images or image URLs and show them directly
- Copy WeChat-ready HTML for easy publishing
- Import `.md/.txt` and full-library `.json` backup/restore
- Local storage, offline-ready, auto-save and status indicators

### Install
1. Open `chrome://extensions/`
2. Turn on Developer mode
3. Click “Load unpacked”
4. Select the `chrome-extension/` folder
5. Use the toolbar icon or context menu to open the side panel

### Roadmap
- Drag-and-drop images into editor
- Toolbar formatting shortcuts and hotkey hints
- Preview TOC anchors and long-form navigation
- Better theming and dark mode refinements

