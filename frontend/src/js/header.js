import logoMarkSvg from "../assets/logo-mark.svg?raw";
import { getIconSvg, hydrateIcons } from "./icons.js";
import { navigate } from "./router.js";
import { state, subscribeHistory } from "./state.js";
import { toggleTheme } from "./theme.js";

const ROUTE_LABELS = {
  "/": "Estimate",
  "/history": "History",
  "/insights": "Insights",
  "/guide": "Guide",
};

export function initHeader({ onOpenPalette, onStartTour, onQuickPreset }) {
  const logoSlot = document.getElementById("brand-logo");
  if (logoSlot) {
    logoSlot.innerHTML = logoMarkSvg;
  }

  const sidebar = document.getElementById("site-sidebar");
  const backdrop = document.getElementById("sidebar-backdrop");
  const header = document.getElementById("site-header");
  if (sidebar) hydrateIcons(sidebar);
  if (header) hydrateIcons(header);

  const mobileBtn = document.getElementById("mobile-menu-btn");
  const mobileIcon = document.getElementById("mobile-menu-icon");
  const crumbActive = document.getElementById("topbar-page-label");
  const themeBtn = document.getElementById("theme-toggle-btn");
  const themeIcon = document.getElementById("theme-icon");
  const paletteBtn = document.getElementById("palette-open-btn");
  const tourBtn = document.getElementById("topbar-tour-btn");

  const closeSidebar = () => {
    if (!sidebar || !backdrop || !mobileBtn || !mobileIcon) return;
    sidebar.classList.remove("is-open");
    backdrop.hidden = true;
    mobileBtn.setAttribute("aria-expanded", "false");
    mobileIcon.innerHTML = getIconSvg("menu");
  };

  const toggleSidebar = () => {
    if (!sidebar || !backdrop || !mobileBtn || !mobileIcon) return;
    const isOpen = sidebar.classList.contains("is-open");
    if (isOpen) {
      closeSidebar();
    } else {
      sidebar.classList.add("is-open");
      backdrop.hidden = false;
      mobileBtn.setAttribute("aria-expanded", "true");
      mobileIcon.innerHTML = getIconSvg("close");
    }
  };

  mobileBtn?.addEventListener("click", toggleSidebar);
  backdrop?.addEventListener("click", closeSidebar);

  sidebar?.addEventListener("click", (event) => {
    if (event.target.closest("a[data-route]")) {
      closeSidebar();
    }
    const presetBtn = event.target.closest("[data-quick-preset]");
    if (presetBtn) {
      const key = presetBtn.getAttribute("data-quick-preset");
      closeSidebar();
      if (key) {
        onQuickPreset?.(key);
        if (window.location.pathname !== "/") {
          navigate("/");
        }
      }
    }
  });

  const syncThemeIcon = () => {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    if (themeIcon) {
      themeIcon.innerHTML = getIconSvg(isDark ? "sun" : "moon");
    }
    if (themeBtn) {
      themeBtn.setAttribute(
        "aria-label",
        isDark ? "Switch to light theme" : "Switch to dark theme"
      );
    }
  };

  syncThemeIcon();

  themeBtn?.addEventListener("click", () => {
    toggleTheme();
    syncThemeIcon();
  });

  paletteBtn?.addEventListener("click", () => onOpenPalette?.());
  tourBtn?.addEventListener("click", () => onStartTour?.());

  const updateBadges = (history) => {
    const count = history.length;
    const badge = document.getElementById("nav-history-count");
    if (!badge) return;
    badge.textContent = String(count);
    badge.hidden = count === 0;
  };

  subscribeHistory(updateBadges);

  window.addEventListener(
    "scroll",
    () => {
      header?.classList.toggle("is-scrolled", window.scrollY > 4);
    },
    { passive: true }
  );

  window.addEventListener("resize", () => {
    if (window.innerWidth >= 1024) {
      closeSidebar();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && sidebar?.classList.contains("is-open")) {
      closeSidebar();
    }
  });

  return {
    syncThemeIcon,
    updateBadges,
    syncModelMeta() {
      const metricEl = document.getElementById("sidebar-metric");
      if (metricEl && state.config?.metrics) {
        metricEl.textContent = state.config.metrics.split("•")[0].trim() + " · 60 trees";
      }
      const brandName = document.getElementById("brand-name");
      if (brandName && state.config?.name) {
        brandName.textContent = state.config.name;
      }
    },
    setActiveRoute(path) {
      if (crumbActive) {
        crumbActive.textContent = ROUTE_LABELS[path] || "Not found";
      }
      document.querySelectorAll("#site-sidebar [data-route]").forEach((link) => {
        const isActive = link.getAttribute("data-route") === path;
        link.classList.toggle("is-active", isActive);
        if (isActive) {
          link.setAttribute("aria-current", "page");
        } else {
          link.removeAttribute("aria-current");
        }
      });
      closeSidebar();
    },
  };
}
