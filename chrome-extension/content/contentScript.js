(function () {
  function safeToggleSidebar() {
    try {
      window.BijiUI?.toggle?.();
    } catch {}
  }

  function safeToggleFullscreen() {
    try {
      window.BijiUI?.toggleFullscreen?.();
    } catch {}
  }

  chrome.runtime.onMessage.addListener((message) => {
    if (!message || typeof message !== "object") return;
    if (message.type === "BIJI_TOGGLE_SIDEBAR") safeToggleSidebar();
    if (message.type === "BIJI_TOGGLE_FULLSCREEN") safeToggleFullscreen();
  });
})();
