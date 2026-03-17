# 安装指南（Chrome 90+）

## 方式一：开发者模式加载（推荐）

1. 打开 Chrome → 访问 `chrome://extensions`
2. 右上角开启「开发者模式」
3. 点击「加载已解压的扩展程序」
4. 选择本项目目录下的 [chrome-extension](file:///Users/gaoluchuan/Documents/trae_projects/biji/chrome-extension/) 文件夹
5. 安装完成后，工具栏出现 Biji 图标（可能在扩展程序菜单里）

## 常见问题

- **点击图标没反应**：确认当前页面不是 Chrome 内置页（如 `chrome://`、Chrome Web Store 等），这些页面无法注入 content script。
- **网页样式被影响**：Biji 使用 Shadow DOM 隔离样式；全屏写作模式会隐藏网页其他元素，退出全屏即可恢复。

