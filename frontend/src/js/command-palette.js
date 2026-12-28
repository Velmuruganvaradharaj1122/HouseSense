import { getIconSvg, hydrateIcons } from "./icons.js";
import { navigate } from "./router.js";
import { toggleTheme } from "./theme.js";

export function initCommandPalette({ onStartTour, onThemeChange }) {
  const backdrop = document.getElementById("palette-backdrop");
  const input = document.getElementById("palette-input");
  const list = document.getElementById("palette-list");
  if (!backdrop || !input || !list) {
    return { open() {}, close() {} };
  }

  hydrateIcons(backdrop);

  const commands = [
    {
      id: "go-estimate",
      title: "Estimate a home price",
      desc: "Open the main valuation calculator (/)",
      icon: "home",
      keywords: "home estimate predict calculator price",
      run: () => navigate("/"),
    },
    {
      id: "go-history",
      title: "Saved estimates history",
      desc: "Compare, filter, or export saved homes (/history)",
      icon: "history",
      keywords: "history saved ledger compare export csv",
      run: () => navigate("/history"),
    },
    {
      id: "go-insights",
      title: "Market & model insights",
      desc: "View Ames distributions and feature importances (/insights)",
      icon: "chart",
      keywords: "insights charts analytics model features ames",
      run: () => navigate("/insights"),
    },
    {
      id: "go-guide",
      title: "Guide & methodology",
      desc: "Input ranges, API reference, and shortcuts (/guide)",
      icon: "book",
      keywords: "guide docs help api methodology ranges",
      run: () => navigate("/guide"),
    },
    {
      id: "start-tour",
      title: "Start guided tour",
      desc: "Launch the step-by-step spotlight walkthrough",
      icon: "compass",
      keywords: "tour onboarding walkthrough spotlight replay help",
      run: () => onStartTour?.(),
    },
    {
      id: "toggle-theme",
      title: "Toggle light / dark theme",
      desc: "Switch interface appearance",
      icon: "moon",
      keywords: "theme dark light mode appearance",
      run: () => {
        toggleTheme();
        onThemeChange?.();
      },
    },
    {
      id: "open-github",
      title: "Open Velmurugan V on GitHub",
      desc: "Visit @Velmuruganvaradharaj1122 profile",
      icon: "github",
      keywords: "github author profile velmurugan",
      run: () =>
        window.open(
          "https://github.com/Velmuruganvaradharaj1122",
          "_blank",
          "noopener,noreferrer"
        ),
    },
  ];

  let filtered = [...commands];
  let selectedIndex = 0;

  const renderList = () => {
    list.replaceChildren();
    if (!filtered.length) {
      const empty = document.createElement("li");
      empty.className = "palette-empty";
      empty.textContent = "No matching commands found.";
      list.append(empty);
      return;
    }

    filtered.forEach((cmd, idx) => {
      const li = document.createElement("li");
      li.setAttribute("role", "option");
      li.setAttribute("aria-selected", String(idx === selectedIndex));

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `palette-item${idx === selectedIndex ? " is-selected" : ""}`;

      const left = document.createElement("span");
      left.className = "palette-item-left";

      const icon = document.createElement("span");
      icon.className = "palette-item-icon";
      icon.innerHTML = getIconSvg(cmd.icon);

      const textWrap = document.createElement("span");
      const title = document.createElement("span");
      title.className = "palette-item-title";
      title.textContent = cmd.title;

      const desc = document.createElement("span");
      desc.className = "palette-item-desc";
      desc.textContent = cmd.desc;

      textWrap.append(title, desc);
      left.append(icon, textWrap);
      btn.append(left);

      btn.addEventListener("mouseenter", () => {
        selectedIndex = idx;
        renderList();
      });
      btn.addEventListener("click", () => {
        close();
        cmd.run();
      });

      li.append(btn);
      list.append(li);
    });
  };

  const open = () => {
    backdrop.hidden = false;
    input.value = "";
    filtered = [...commands];
    selectedIndex = 0;
    renderList();
    window.setTimeout(() => input.focus(), 10);
  };

  const close = () => {
    backdrop.hidden = true;
  };

  input.addEventListener("input", () => {
    const query = input.value.trim().toLowerCase();
    filtered = query
      ? commands.filter((cmd) =>
          `${cmd.title} ${cmd.desc} ${cmd.keywords}`.toLowerCase().includes(query)
        )
      : [...commands];
    selectedIndex = 0;
    renderList();
  });

  input.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (filtered.length) {
        selectedIndex = (selectedIndex + 1) % filtered.length;
        renderList();
      }
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (filtered.length) {
        selectedIndex = (selectedIndex - 1 + filtered.length) % filtered.length;
        renderList();
      }
    } else if (event.key === "Enter") {
      event.preventDefault();
      const active = filtered[selectedIndex];
      if (active) {
        close();
        active.run();
      }
    } else if (event.key === "Escape") {
      event.preventDefault();
      close();
    }
  });

  backdrop.addEventListener("click", (event) => {
    if (event.target === backdrop) {
      close();
    }
  });

  document.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      if (backdrop.hidden) open();
      else close();
    } else if (event.key === "Escape" && !backdrop.hidden) {
      close();
    }
  });

  return { open, close };
}
