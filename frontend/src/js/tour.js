import { TOUR_STEPS, TOUR_STORAGE_KEY } from "./tour-config.js";
import { getActiveView, navigate } from "./router.js";

const PAD = 6;
const VIEWPORT_MARGIN = 12;
const CARD_GAP = 14;

let isOpen = false;
let currentIndex = 0;
let layerEl = null;
let spotlightEl = null;
let cardEl = null;
let stepLabelEl = null;
let titleEl = null;
let textEl = null;
let progressEl = null;
let skipBtn = null;
let backBtn = null;
let nextBtn = null;
let rafId = null;
let settleTimer = null;
let resizeObserver = null;
let observedEl = null;
let previousFocus = null;

export function hasCompletedTour() {
  try {
    return localStorage.getItem(TOUR_STORAGE_KEY) === "done";
  } catch {
    return true;
  }
}

export function markTourCompleted() {
  try {
    localStorage.setItem(TOUR_STORAGE_KEY, "done");
  } catch {
    // Ignore storage errors
  }
}

function getHeaderBottom() {
  const header = document.getElementById("site-header");
  if (!header) return 0;
  const rect = header.getBoundingClientRect();
  return Math.max(0, rect.bottom);
}

function getFooterTop() {
  const footer = document.getElementById("site-footer");
  if (!footer) return window.innerHeight;
  const rect = footer.getBoundingClientRect();
  return Math.min(window.innerHeight, rect.top);
}

function resolveTarget(step) {
  if (!step) return null;
  return (
    (step.sel ? document.querySelector(step.sel) : null) ||
    (step.parent ? document.querySelector(step.parent) : null)
  );
}

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function ensureElements() {
  if (layerEl) return;

  layerEl = document.createElement("div");
  layerEl.className = "tour-layer";
  layerEl.hidden = true;

  spotlightEl = document.createElement("div");
  spotlightEl.className = "tour-spotlight";
  spotlightEl.setAttribute("aria-hidden", "true");

  cardEl = document.createElement("div");
  cardEl.className = "tour-card";
  cardEl.setAttribute("role", "dialog");
  cardEl.setAttribute("aria-modal", "false");
  cardEl.setAttribute("aria-labelledby", "tour-card-title");

  const topRow = document.createElement("div");
  topRow.className = "tour-card-top";

  stepLabelEl = document.createElement("span");
  stepLabelEl.className = "tour-step-label";

  skipBtn = document.createElement("button");
  skipBtn.type = "button";
  skipBtn.className = "tour-skip-btn";
  skipBtn.textContent = "Skip";
  skipBtn.addEventListener("click", () => closeTour(true));

  topRow.append(stepLabelEl, skipBtn);

  titleEl = document.createElement("h2");
  titleEl.id = "tour-card-title";
  titleEl.className = "tour-title";

  textEl = document.createElement("p");
  textEl.className = "tour-text";

  progressEl = document.createElement("div");
  progressEl.className = "tour-progress";
  progressEl.setAttribute("aria-hidden", "true");

  const actionsRow = document.createElement("div");
  actionsRow.className = "tour-actions";

  backBtn = document.createElement("button");
  backBtn.type = "button";
  backBtn.className = "tour-back-btn";
  backBtn.textContent = "Back";
  backBtn.addEventListener("click", () => {
    if (currentIndex > 0) {
      goToStep(currentIndex - 1);
    }
  });

  nextBtn = document.createElement("button");
  nextBtn.type = "button";
  nextBtn.className = "tour-next-btn";
  nextBtn.addEventListener("click", () => {
    if (currentIndex >= TOUR_STEPS.length - 1) {
      closeTour(true);
      navigate("/", { focusMain: false });
    } else {
      goToStep(currentIndex + 1);
    }
  });

  actionsRow.append(backBtn, nextBtn);
  cardEl.append(topRow, titleEl, textEl, progressEl, actionsRow);
  layerEl.append(spotlightEl, cardEl);
  document.body.append(layerEl);

  if (typeof ResizeObserver !== "undefined") {
    resizeObserver = new ResizeObserver(() => schedulePosition());
  }
}

function updateCardContent(step, index) {
  const total = TOUR_STEPS.length;
  stepLabelEl.textContent = `Step ${index + 1} of ${total}`;
  titleEl.textContent = step.title;
  textEl.textContent = step.text;

  backBtn.hidden = index === 0;
  nextBtn.textContent = index === total - 1 ? "Finish & estimate" : "Next";

  progressEl.replaceChildren();
  for (let i = 0; i < total; i += 1) {
    const dot = document.createElement("span");
    dot.className = "tour-dot";
    if (i < index) dot.classList.add("is-done");
    else if (i === index) dot.classList.add("is-current");
    progressEl.append(dot);
  }
}

function positionElements(snap = false) {
  if (!isOpen || !spotlightEl || !cardEl) return;

  if (snap) {
    spotlightEl.classList.add("is-snapping");
    cardEl.classList.add("is-snapping");
  }

  const step = TOUR_STEPS[currentIndex];
  const target = resolveTarget(step);
  const headerBottom = getHeaderBottom();
  const footerTop = getFooterTop();
  const safeTop = headerBottom + VIEWPORT_MARGIN;
  const safeBottom = footerTop - VIEWPORT_MARGIN;

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const cardWidth = Math.min(390, vw - VIEWPORT_MARGIN * 2);
  cardEl.style.width = `${cardWidth}px`;
  const cardHeight = cardEl.offsetHeight || 200;

  if (!target) {
    spotlightEl.style.opacity = "0";
    spotlightEl.style.top = `${vh / 2}px`;
    spotlightEl.style.left = `${vw / 2}px`;
    spotlightEl.style.width = "0px";
    spotlightEl.style.height = "0px";

    const centeredLeft = Math.max(VIEWPORT_MARGIN, (vw - cardWidth) / 2);
    const centeredTop = Math.max(
      safeTop,
      Math.min((vh - cardHeight) / 2, safeBottom - cardHeight)
    );
    cardEl.style.left = `${centeredLeft}px`;
    cardEl.style.top = `${centeredTop}px`;
    return;
  }

  const raw = target.getBoundingClientRect();
  // Clamp spotlight ring within viewport horizontally and between sticky header and fixed footer
  const ringTop = Math.max(headerBottom + 4, raw.top - PAD);
  const ringBottom = Math.min(footerTop - 4, raw.bottom + PAD);
  const ringLeft = Math.max(4, raw.left - PAD);
  const ringRight = Math.min(vw - 4, raw.right + PAD);
  const ringHeight = Math.max(24, ringBottom - ringTop);
  const ringWidth = Math.max(24, ringRight - ringLeft);

  spotlightEl.style.opacity = "1";
  spotlightEl.style.top = `${ringTop}px`;
  spotlightEl.style.left = `${ringLeft}px`;
  spotlightEl.style.width = `${ringWidth}px`;
  spotlightEl.style.height = `${ringHeight}px`;

  // Smartly position floating card:
  // 1) Below if room allows, 2) Above if room allows,
  // 3) Right or Left side for tall desktop panels so the highlighted element stays 100% visible,
  // 4) Fallback clamped cleanly within [safeTop, safeBottom - cardHeight].
  const spaceBelow = safeBottom - (ringBottom + CARD_GAP);
  const spaceAbove = ringTop - CARD_GAP - safeTop;
  const spaceRight = vw - VIEWPORT_MARGIN - (ringRight + CARD_GAP);
  const spaceLeft = ringLeft - CARD_GAP - VIEWPORT_MARGIN;

  let cardTop;
  let cardLeft;

  if (spaceBelow >= cardHeight) {
    cardTop = ringBottom + CARD_GAP;
    cardLeft = Math.max(VIEWPORT_MARGIN, Math.min(ringLeft, vw - cardWidth - VIEWPORT_MARGIN));
  } else if (spaceAbove >= cardHeight) {
    cardTop = ringTop - CARD_GAP - cardHeight;
    cardLeft = Math.max(VIEWPORT_MARGIN, Math.min(ringLeft, vw - cardWidth - VIEWPORT_MARGIN));
  } else if (spaceRight >= cardWidth) {
    cardLeft = ringRight + CARD_GAP;
    const idealTop = ringTop + Math.min(28, Math.max(0, (ringHeight - cardHeight) / 2));
    cardTop = Math.max(safeTop, Math.min(idealTop, safeBottom - cardHeight));
  } else if (spaceLeft >= cardWidth) {
    cardLeft = ringLeft - CARD_GAP - cardWidth;
    const idealTop = ringTop + Math.min(28, Math.max(0, (ringHeight - cardHeight) / 2));
    cardTop = Math.max(safeTop, Math.min(idealTop, safeBottom - cardHeight));
  } else {
    cardTop =
      spaceBelow >= spaceAbove
        ? safeBottom - cardHeight
        : safeTop;
    cardLeft = Math.max(VIEWPORT_MARGIN, Math.min(ringLeft, vw - cardWidth - VIEWPORT_MARGIN));
  }

  cardTop = Math.max(safeTop, Math.min(cardTop, Math.max(safeTop, safeBottom - cardHeight)));
  cardLeft = Math.max(VIEWPORT_MARGIN, Math.min(cardLeft, Math.max(VIEWPORT_MARGIN, vw - cardWidth - VIEWPORT_MARGIN)));

  cardEl.style.top = `${Math.round(cardTop)}px`;
  cardEl.style.left = `${Math.round(cardLeft)}px`;

  if (snap) {
    void spotlightEl.offsetHeight;
    spotlightEl.classList.remove("is-snapping");
    cardEl.classList.remove("is-snapping");
  }
}

function schedulePosition() {
  if (!isOpen) return;
  if (rafId !== null) window.cancelAnimationFrame(rafId);
  rafId = window.requestAnimationFrame(() => {
    rafId = null;
    positionElements(true);
  });
}

function observeTarget(target) {
  if (!resizeObserver) return;
  if (observedEl) {
    resizeObserver.unobserve(observedEl);
    observedEl = null;
  }
  if (target) {
    resizeObserver.observe(target);
    observedEl = target;
  }
}

async function scrollTargetIntoSafeView(target) {
  if (!target) return;
  const headerBottom = getHeaderBottom();
  const footerTop = getFooterTop();
  const rect = target.getBoundingClientRect();

  const isComfortablyVisible =
    rect.top >= headerBottom + 4 && rect.bottom <= footerTop - 4;

  if (!isComfortablyVisible) {
    target.scrollIntoView({
      behavior: "auto",
      block: "center",
      inline: "nearest",
    });
  }
  await new Promise((resolve) => window.requestAnimationFrame(() => window.requestAnimationFrame(resolve)));
}

async function goToStep(index) {
  if (!isOpen) return;
  currentIndex = Math.max(0, Math.min(index, TOUR_STEPS.length - 1));
  const step = TOUR_STEPS[currentIndex];

  if (getActiveView() !== step.view) {
    await navigate(step.view, { focusMain: false, scrollTop: true });
    // Let route reveal animation and async data settle
    await new Promise((resolve) => window.setTimeout(resolve, prefersReducedMotion() ? 20 : 240));
  }

  if (!isOpen) return;
  updateCardContent(step, currentIndex);

  const target = resolveTarget(step);
  observeTarget(target);
  await scrollTargetIntoSafeView(target);

  if (!isOpen) return;
  positionElements(true);

  // Re-measure once more after any late layout/font/chart shifts
  window.clearTimeout(settleTimer);
  settleTimer = window.setTimeout(() => positionElements(true), 260);

  nextBtn?.focus({ preventScroll: true });
}

function handleKeydown(event) {
  if (!isOpen) return;
  if (event.key === "Escape") {
    event.preventDefault();
    event.stopPropagation();
    closeTour(true);
  }
}

export async function startTour({ fromAuto = false } = {}) {
  if (isOpen) return;
  ensureElements();

  previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  isOpen = true;
  currentIndex = 0;
  layerEl.hidden = false;

  document.addEventListener("keydown", handleKeydown, true);
  window.addEventListener("resize", schedulePosition, { passive: true });
  window.addEventListener("scroll", schedulePosition, { passive: true });

  if (fromAuto) {
    // Allow initial render frame & metrics to finish before spotlighting
    await new Promise((resolve) => window.setTimeout(resolve, 350));
    if (!isOpen) return;
  }

  await goToStep(0);
}

export function closeTour(persist = true) {
  if (!isOpen) return;
  isOpen = false;
  window.clearTimeout(settleTimer);
  if (rafId !== null) {
    window.cancelAnimationFrame(rafId);
    rafId = null;
  }
  observeTarget(null);

  document.removeEventListener("keydown", handleKeydown, true);
  window.removeEventListener("resize", schedulePosition);
  window.removeEventListener("scroll", schedulePosition);

  if (layerEl) {
    layerEl.hidden = true;
  }
  if (persist) {
    markTourCompleted();
  }
  previousFocus?.focus?.({ preventScroll: true });
  previousFocus = null;
}

export function isTourOpen() {
  return isOpen;
}

export function maybeAutoLaunchTour() {
  // Only auto-launch once for first-time users on the default home route ("/")
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  if (path !== "/") return;
  if (hasCompletedTour()) return;
  startTour({ fromAuto: true });
}
