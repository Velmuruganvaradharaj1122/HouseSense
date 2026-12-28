const ROUTE_MAP = new Map([
  ["/", "estimate"],
  ["/history", "history"],
  ["/insights", "insights"],
  ["/guide", "guide"],
]);

const VIEW_TO_PATH = {
  estimate: "/",
  history: "/history",
  insights: "/insights",
  guide: "/guide",
};

const ROUTE_TITLES = {
  estimate: "HouseSense — Appraisal Studio",
  history: "Saved Estimates — HouseSense",
  insights: "Market & Model Insights — HouseSense",
  guide: "Guide & Methodology — HouseSense",
  "not-found": "Page Not Found — HouseSense",
};

let activeView = null;
let onRouteChange = null;
let pageRoot = null;
let viewRegistry = {};

const basePath = import.meta.env.BASE_URL.replace(/\/+$/, "");

export function normalizePath(pathname) {
  let path = pathname || "/";
  if (basePath && (path === basePath || path.startsWith(`${basePath}/`))) {
    path = path.slice(basePath.length) || "/";
  }
  if (!path || path === "/") return "/";
  return path.replace(/\/+$/, "") || "/";
}

function publicPath(path) {
  return basePath ? `${basePath}${path === "/" ? "/" : path}` : path;
}

export function getViewFromPath(pathname = window.location.pathname) {
  return ROUTE_MAP.get(normalizePath(pathname)) || "not-found";
}

export function getPathForView(view) {
  return VIEW_TO_PATH[view] || "/";
}

export function getActiveView() {
  return activeView;
}

export function initRouter({ root, views, onChange }) {
  pageRoot = root;
  viewRegistry = views;
  onRouteChange = onChange;

  document.addEventListener("click", (event) => {
    const link = event.target.closest("a[data-route]");
    if (!link) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return;
    }
    const targetPath = link.getAttribute("data-route");
    if (!targetPath) return;
    event.preventDefault();
    navigate(targetPath);
  });

  window.addEventListener("popstate", () => {
    renderPath(window.location.pathname, { push: false });
  });

  const initialPath = normalizePath(window.location.pathname);
  if (window.location.pathname !== initialPath) {
    window.history.replaceState({ view: getViewFromPath(initialPath) }, "", publicPath(initialPath));
  }
  renderPath(initialPath, { push: false, focusMain: false });
}

export async function navigate(target, options = {}) {
  const path = target.startsWith("/") ? normalizePath(target) : getPathForView(target);
  return renderPath(path, {
    push: options.replace ? false : true,
    replace: Boolean(options.replace),
    focusMain: options.focusMain ?? true,
    scrollTop: options.scrollTop ?? true,
  });
}

async function renderPath(pathname, { push = true, replace = false, focusMain = false, scrollTop = false } = {}) {
  const path = normalizePath(pathname);
  const viewName = getViewFromPath(path);
  const entry = viewRegistry[viewName];
  if (!entry || !pageRoot) return viewName;

  if (push && window.location.pathname !== path) {
    window.history.pushState({ view: viewName }, "", publicPath(path));
  } else if (replace && window.location.pathname !== path) {
    window.history.replaceState({ view: viewName }, "", publicPath(path));
  }

  activeView = viewName;
  document.title = ROUTE_TITLES[viewName] || "HouseSense";
  pageRoot.innerHTML = entry.template;

  if (scrollTop) {
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  if (typeof onRouteChange === "function") {
    onRouteChange(viewName, path);
  }

  if (typeof entry.mount === "function") {
    await entry.mount(pageRoot);
  }

  if (focusMain) {
    pageRoot.focus({ preventScroll: true });
  }

  return viewName;
}
