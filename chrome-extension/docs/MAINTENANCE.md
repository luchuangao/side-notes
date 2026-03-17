# 维护与扩展文档

## 数据模型

存储于 `chrome.storage.local`：

- `biji_store_v1`
  - `version`: 1
  - `notesById`: `{ [id]: { id, title, content, tags, createdAt, updatedAt } }`
  - `order`: `id[]`（最近编辑优先）
- `biji_ui_v1`
  - `width`: 侧边栏宽度（200–600）
  - `isOpen`: 是否打开
  - `isFullscreen`: 是否全屏写作
  - `split`: 是否分屏预览

## 关键模块

- UI：Shadow DOM 隔离，避免污染网页样式
- 全屏写作：给 `html` 添加 `biji-fullscreen` 类并隐藏 `body` 其他元素
- Markdown：
  - `Marked`：`renderToHtml`
  - `renderToWechatHtml`：内联样式模板化输出，适配公众号编辑器
- 编辑器：CodeMirror 5（支持快捷键与 Markdown 列表续行）

## 常见扩展点

- **同步**：可加 WebDAV / GitHub Gist / 自建 API，同步层建议放在 `background.js` 通过消息与 content script 通信
- **富文本模板**：在 `markdown.js` 中扩展样式映射或引入主题选择
- **索引优化**：当前为轻量检索，可加入分词/倒排索引（注意存储配额与性能）

