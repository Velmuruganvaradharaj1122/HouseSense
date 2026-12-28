const HISTORY_KEY = "housesense_history_v1";
const listeners = new Set();

export const state = {
  config: null,
  insights: null,
  pendingInputs: null,
  lastPrediction: null,
  history: loadHistory(),
};

function loadHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistHistory() {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(state.history));
  } catch {
    // Ignore storage quota errors
  }
}

export function subscribeHistory(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function notifyHistory() {
  listeners.forEach((fn) => fn(state.history));
}

export function addHistoryEntry(entry) {
  state.history.unshift(entry);
  persistHistory();
  notifyHistory();
}

export function updateHistoryStatus(id, status) {
  const target = state.history.find((item) => item.id === id);
  if (!target) return;
  target.status = status;
  persistHistory();
  notifyHistory();
}

export function removeHistoryEntry(id) {
  state.history = state.history.filter((item) => item.id !== id);
  persistHistory();
  notifyHistory();
}

export function clearHistory() {
  state.history = [];
  persistHistory();
  notifyHistory();
}
