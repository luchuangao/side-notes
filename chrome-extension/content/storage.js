(function () {
  const Biji = window.Biji;

  const STORE_KEY = "biji_store_v1";
  const UI_KEY = "biji_ui_v1";
  const MAX_NOTE_BYTES = 2 * 1024 * 1024;

  function emptyStore() {
    return { version: 1, notesById: {}, order: [] };
  }

  async function readStore() {
    const res = await chrome.storage.local.get([STORE_KEY]);
    const raw = res?.[STORE_KEY];
    if (!raw || typeof raw !== "object") return emptyStore();
    const notesById = raw.notesById && typeof raw.notesById === "object" ? raw.notesById : {};
    const order = Array.isArray(raw.order) ? raw.order : [];
    return { version: 1, notesById, order };
  }

  async function writeStore(store) {
    await chrome.storage.local.set({ [STORE_KEY]: store });
  }

  function normalizeTags(tags) {
    const list = Array.isArray(tags) ? tags : [];
    const out = [];
    for (const t of list) {
      const s = String(t || "").trim();
      if (!s) continue;
      if (!out.includes(s)) out.push(s);
    }
    return out.slice(0, 20);
  }

  function deriveTitle(content) {
    const lines = String(content || "").split(/\r?\n/).slice(0, 20);
    for (const l of lines) {
      const line = l.trim();
      if (!line) continue;
      const h = line.replace(/^#{1,6}\s+/, "").trim();
      return h.slice(0, 64);
    }
    return "未命名";
  }

  async function ensureAtLeastOneNote() {
    const store = await readStore();
    if (store.order.length > 0) return store;
    const created = await createNote({ content: "" });
    const next = await readStore();
    next.selectedId = created.id;
    return next;
  }

  async function createNote({ content, tags }) {
    const store = await readStore();
    const id = Biji.uuid();
    const ts = Biji.now();
    const text = String(content || "");
    const bytes = Biji.bytesSize(text);
    if (bytes > MAX_NOTE_BYTES) throw new Error("note_too_large");
    const note = {
      id,
      title: deriveTitle(text),
      content: text,
      tags: normalizeTags(tags),
      createdAt: ts,
      updatedAt: ts
    };
    store.notesById[id] = note;
    store.order.unshift(id);
    await writeStore(store);
    return note;
  }

  async function updateNote(id, patch) {
    const store = await readStore();
    const note = store.notesById[id];
    if (!note) throw new Error("note_not_found");
    const next = { ...note };

    if (patch && Object.prototype.hasOwnProperty.call(patch, "content")) {
      next.content = String(patch.content ?? "");
      const bytes = Biji.bytesSize(next.content);
      if (bytes > MAX_NOTE_BYTES) throw new Error("note_too_large");
      next.title = deriveTitle(next.content);
    }
    if (patch && Object.prototype.hasOwnProperty.call(patch, "tags")) {
      next.tags = normalizeTags(patch.tags);
    }

    next.updatedAt = Biji.now();
    store.notesById[id] = next;
    store.order = [id, ...store.order.filter((x) => x !== id)];
    await writeStore(store);
    return next;
  }

  async function deleteNote(id) {
    const store = await readStore();
    if (!store.notesById[id]) return;
    delete store.notesById[id];
    store.order = store.order.filter((x) => x !== id);
    if (store.order.length === 0) {
      await writeStore(store);
      await createNote({ content: "" });
      return;
    }
    await writeStore(store);
  }

  function listNotes(store) {
    const out = [];
    for (const id of store.order) {
      const n = store.notesById[id];
      if (n) out.push(n);
    }
    return out;
  }

  function searchNotes(store, { query, tag, sort }) {
    const q = String(query || "").trim().toLowerCase();
    const t = String(tag || "").trim();
    let notes = listNotes(store);
    if (q) {
      notes = notes.filter((n) => {
        const hay = `${n.title}\n${n.content}\n${(n.tags || []).join(" ")}`.toLowerCase();
        return hay.includes(q);
      });
    }
    if (t) notes = notes.filter((n) => (n.tags || []).includes(t));

    if (sort === "createdAt") notes = notes.slice().sort((a, b) => b.createdAt - a.createdAt);
    else notes = notes.slice().sort((a, b) => b.updatedAt - a.updatedAt);
    return notes;
  }

  async function getUiState() {
    const res = await chrome.storage.local.get([UI_KEY]);
    const raw = res?.[UI_KEY];
    if (!raw || typeof raw !== "object") return { width: 360, isOpen: false, isFullscreen: false };
    return {
      width: typeof raw.width === "number" ? raw.width : 360,
      isOpen: !!raw.isOpen,
      isFullscreen: !!raw.isFullscreen,
      split: raw.split !== false
    };
  }

  async function setUiState(patch) {
    const cur = await getUiState();
    const next = { ...cur, ...(patch || {}) };
    next.width = Biji.clamp(Number(next.width || 360), 200, 600);
    await chrome.storage.local.set({ [UI_KEY]: next });
    return next;
  }

  window.BijiStorage = {
    STORE_KEY,
    UI_KEY,
    MAX_NOTE_BYTES,
    readStore,
    writeStore,
    ensureAtLeastOneNote,
    createNote,
    updateNote,
    deleteNote,
    listNotes,
    searchNotes,
    getUiState,
    setUiState
  };
})();
