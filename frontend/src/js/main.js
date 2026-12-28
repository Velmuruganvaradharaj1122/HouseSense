import "../styles/tokens.css";
import "../styles/base.css";
import "../styles/layout.css";
import "../styles/pages.css";
import "../styles/footer.css";
import "../styles/palette.css";
import "../styles/tour.css";

import sidebarTemplate from "../components/sidebar.html?raw";
import headerTemplate from "../components/header.html?raw";
import footerTemplate from "../components/footer.html?raw";
import paletteTemplate from "../components/command-palette.html?raw";

import estimateTemplate from "../pages/estimate.html?raw";
import historyTemplate from "../pages/history.html?raw";
import insightsTemplate from "../pages/insights.html?raw";
import guideTemplate from "../pages/guide.html?raw";
import notFoundTemplate from "../pages/not-found.html?raw";

import { fetchConfig } from "./api.js";
import { initCommandPalette } from "./command-palette.js";
import { initFooter } from "./footer.js";
import { initHeader } from "./header.js";
import { applyQuickPresetFromSidebar, mountEstimatePage } from "./pages/estimate.js";
import { mountGuidePage } from "./pages/guide.js";
import { mountHistoryPage } from "./pages/history.js";
import { mountInsightsPage } from "./pages/insights.js";
import { initRouter } from "./router.js";
import { state } from "./state.js";
import { applyTheme, getTheme } from "./theme.js";
import { maybeAutoLaunchTour, startTour } from "./tour.js";

const isPagesPreview = import.meta.env.BASE_URL !== "/";

async function bootstrap() {
  applyTheme(getTheme());

  const sidebarSlot = document.getElementById("sidebar-slot");
  const headerSlot = document.getElementById("header-slot");
  const footerSlot = document.getElementById("footer-slot");
  const paletteSlot = document.getElementById("palette-slot");
  const pageRoot = document.getElementById("page-root");

  if (sidebarSlot) sidebarSlot.innerHTML = sidebarTemplate;
  if (headerSlot) headerSlot.innerHTML = headerTemplate;
  if (footerSlot) footerSlot.innerHTML = footerTemplate;
  if (paletteSlot) paletteSlot.innerHTML = paletteTemplate;

  const triggerTour = () => startTour({ fromAuto: false });

  let headerApi = null;
  const paletteApi = initCommandPalette({
    onStartTour: triggerTour,
    onThemeChange: () => headerApi?.syncThemeIcon(),
  });

  headerApi = initHeader({
    onOpenPalette: () => paletteApi.open(),
    onStartTour: triggerTour,
    onQuickPreset: (presetKey) => applyQuickPresetFromSidebar(presetKey),
  });
  if (isPagesPreview) {
    document.querySelectorAll("[data-start-tour], #topbar-tour-btn").forEach((button) => button.remove());
    const statusTitle = document.querySelector(".model-status-title");
    const statusMetric = document.getElementById("sidebar-metric");
    if (statusTitle) statusTitle.textContent = "Static demo";
    if (statusMetric) statusMetric.textContent = "Backend not connected";
  }
  headerApi.updateBadges(state.history);
  initFooter();

  try {
    state.config = await fetchConfig();
    headerApi.syncModelMeta();
    if (isPagesPreview) {
      const footerNote = document.getElementById("footer-dataset-note");
      if (footerNote) footerNote.textContent = "Static UI preview · FastAPI backend not connected";
    }
  } catch (err) {
    if (pageRoot) {
      const msg = document.createElement("div");
      msg.className = "panel";
      msg.textContent = err.message || "Unable to connect to the local HouseSense backend.";
      pageRoot.append(msg);
    }
    return;
  }

  initRouter({
    root: pageRoot,
    views: {
      estimate: {
        template: estimateTemplate,
        mount: (root) => mountEstimatePage(root),
      },
      history: {
        template: historyTemplate,
        mount: (root) => mountHistoryPage(root),
      },
      insights: {
        template: insightsTemplate,
        mount: (root) => mountInsightsPage(root),
      },
      guide: {
        template: guideTemplate,
        mount: (root) => mountGuidePage(root, { onStartTour: triggerTour }),
      },
      "not-found": {
        template: notFoundTemplate,
      },
    },
    onChange: (_view, path) => {
      headerApi.setActiveRoute(path);
      if (isPagesPreview && !pageRoot.querySelector("[data-pages-preview-note]")) {
        const note = document.createElement("aside");
        note.className = "panel pages-preview-note";
        note.dataset.pagesPreviewNote = "";
        note.setAttribute("role", "note");
        note.textContent = "Static GitHub Pages preview. Price estimates and model insights need the FastAPI backend.";
        pageRoot.prepend(note);
      }
    },
  });

  if (!isPagesPreview) maybeAutoLaunchTour();
}

bootstrap();
