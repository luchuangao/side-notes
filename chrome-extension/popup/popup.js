async function getActiveTabId() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab?.id ?? null;
}

function setStatus(text) {
  const el = document.getElementById("status");
  if (!el) return;
  el.textContent = text;
}

async function sendToTab(message) {
  const tabId = await getActiveTabId();
  if (!tabId) return { ok: false, error: "no_active_tab" };
  try {
    await chrome.tabs.sendMessage(tabId, message);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: String(err?.message || err) };
  }
}

document.getElementById("toggle")?.addEventListener("click", async () => {
  const res = await sendToTab({ type: "BIJI_TOGGLE_SIDEBAR" });
  setStatus(res.ok ? "已发送切换指令" : `发送失败：${res.error}`);
});

document.getElementById("fullscreen")?.addEventListener("click", async () => {
  const res = await sendToTab({ type: "BIJI_TOGGLE_FULLSCREEN" });
  setStatus(res.ok ? "已发送全屏指令" : `发送失败：${res.error}`);
});

document.getElementById("backup")?.addEventListener("click", async () => {
  const res = await chrome.runtime.sendMessage({ type: "BIJI_TOUCH_BACKUP_REMINDER" });
  setStatus(res?.ok ? "已标记备份时间" : "标记失败");
});



(async () => {
  setStatus("就绪");
})();
