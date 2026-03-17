const MENU_ID_TOGGLE = "biji_toggle_sidebar";
const FULLSCREEN_ORIGIN_KEY = "biji_fullscreen_origin_by_tab_v1";

async function getFullscreenOriginMap() {
  try {
    const { [FULLSCREEN_ORIGIN_KEY]: map } = await chrome.storage.session.get([FULLSCREEN_ORIGIN_KEY]);
    return map && typeof map === "object" ? map : {};
  } catch {
    return {};
  }
}

async function setFullscreenOrigin(fullscreenTabId, originTabId) {
  const map = await getFullscreenOriginMap();
  map[String(fullscreenTabId)] = originTabId;
  await chrome.storage.session.set({ [FULLSCREEN_ORIGIN_KEY]: map });
}

async function popFullscreenOrigin(fullscreenTabId) {
  const map = await getFullscreenOriginMap();
  const key = String(fullscreenTabId);
  const origin = map[key];
  delete map[key];
  await chrome.storage.session.set({ [FULLSCREEN_ORIGIN_KEY]: map });
  return origin;
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ID_TOGGLE,
      title: "打开/关闭 Biji 侧边栏",
      contexts: ["all"]
    });
  });

  if (chrome.sidePanel?.setPanelBehavior) {
    chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
  }

  chrome.alarms.create("biji_backup_reminder", { periodInMinutes: 60 * 24 });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== MENU_ID_TOGGLE) return;
  if (!tab?.id) return;
  if (chrome.sidePanel?.open) {
    chrome.sidePanel.open({ tabId: tab.id });
  } else {
    chrome.tabs.sendMessage(tab.id, { type: "BIJI_TOGGLE_SIDEBAR" });
  }
});

function sendToTabWithRetry(tabId, message, attempt = 0) {
  chrome.tabs.sendMessage(tabId, message, () => {
    const err = chrome.runtime.lastError;
    if (!err) return;
    if (attempt >= 8) return;
    setTimeout(() => sendToTabWithRetry(tabId, message, attempt + 1), 150);
  });
}

chrome.action.onClicked.addListener((tab) => {
  if (!tab?.id) return;
  if (chrome.sidePanel?.open) {
    chrome.sidePanel.open({ tabId: tab.id });
  } else {
    sendToTabWithRetry(tab.id, { type: "BIJI_TOGGLE_SIDEBAR" });
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || typeof message !== "object") return;

  if (message.type === "BIJI_DOWNLOAD") {
    const { filename, url } = message.payload || {};
    if (typeof filename !== "string" || typeof url !== "string") {
      sendResponse({ ok: false, error: "invalid_payload" });
      return;
    }
    chrome.downloads.download(
      {
        filename,
        url,
        saveAs: true
      },
      (downloadId) => {
        if (chrome.runtime.lastError) {
          sendResponse({ ok: false, error: chrome.runtime.lastError.message });
          return;
        }
        sendResponse({ ok: true, downloadId });
      }
    );
    return true;
  }

  if (message.type === "BIJI_TOUCH_BACKUP_REMINDER") {
    const now = Date.now();
    chrome.storage.local.set({ biji_last_backup_at: now }, () => {
      chrome.action.setBadgeText({ text: "" });
      chrome.action.setTitle({ title: "打开笔记侧边栏" });
      sendResponse({ ok: true });
    });
    return true;
  }

  if (message.type === "BIJI_OPEN_FULLSCREEN") {
    let originTabId = Number(message?.payload?.originTabId || 0);
    if (!Number.isFinite(originTabId) || originTabId <= 0) {
      originTabId = sender?.tab?.id; // fallback to sender
    }
    
    if (!originTabId) {
      sendResponse({ ok: false, error: "no_origin_tab" });
      return;
    }

    const url = chrome.runtime.getURL("panel/fullscreen.html");
    chrome.tabs.create({ url }, async (fullscreenTab) => {
      if (chrome.runtime.lastError || !fullscreenTab?.id) {
        sendResponse({ ok: false, error: chrome.runtime.lastError?.message || "open_failed" });
        return;
      }

      try {
        if (chrome.sidePanel?.setOptions) {
          await chrome.sidePanel.setOptions({ tabId: originTabId, enabled: false });
        }
      } catch {}

      try {
        await setFullscreenOrigin(fullscreenTab.id, originTabId);
      } catch {}

      sendResponse({ ok: true, fullscreenTabId: fullscreenTab.id });
    });

    return true;
  }

  if (message.type === "BIJI_EXIT_FULLSCREEN") {
    const fullscreenTabId = Number(message?.payload?.fullscreenTabId || 0);
    if (!Number.isFinite(fullscreenTabId) || fullscreenTabId <= 0) {
      sendResponse({ ok: false, error: "no_fullscreen_tab" });
      return;
    }

    (async () => {
      const originTabId = await popFullscreenOrigin(fullscreenTabId);
      if (originTabId && chrome.sidePanel?.setOptions) {
        try {
          await chrome.sidePanel.setOptions({ tabId: originTabId, enabled: true });
        } catch {}
      }
      if (originTabId && chrome.sidePanel?.open) {
        try {
          await chrome.tabs.update(originTabId, { active: true });
        } catch {}
        try {
          await chrome.sidePanel.open({ tabId: originTabId });
        } catch {}
      }

      try {
        await chrome.tabs.remove(fullscreenTabId);
      } catch {}

      sendResponse({ ok: true });
    })();

    return true;
  }
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== "biji_backup_reminder") return;

  const { biji_last_backup_at } = await chrome.storage.local.get(["biji_last_backup_at"]);
  const last = typeof biji_last_backup_at === "number" ? biji_last_backup_at : 0;
  const days = (Date.now() - last) / (1000 * 60 * 60 * 24);
  if (days < 14) return;

  chrome.action.setBadgeBackgroundColor({ color: "#EF4444" });
  chrome.action.setBadgeText({ text: "备份" });
  chrome.action.setTitle({ title: "Biji：建议立即导出 .json 备份" });
});
