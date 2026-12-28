import { csvEscape, formatCurrency, formatNumber, formatShortDate, showToast } from "../format.js";
import { getIconSvg, hydrateIcons } from "../icons.js";
import { navigate } from "../router.js";
import {
  clearHistory,
  removeHistoryEntry,
  state,
  subscribeHistory,
  updateHistoryStatus,
} from "../state.js";

const STATUS_OPTIONS = ["Shortlisted", "Compared", "Archived"];

export function mountHistoryPage(root) {
  hydrateIcons(root);

  const kpiGrid = root.querySelector("#history-kpis");
  const searchInput = root.querySelector("#history-search");
  const statusFilter = root.querySelector("#history-status-filter");
  const sortSelect = root.querySelector("#history-sort");
  const summaryEl = root.querySelector("#history-summary");
  const listEl = root.querySelector("#history-list");
  const emptyEl = root.querySelector("#history-empty");
  const exportBtn = root.querySelector("#export-csv-btn");
  const clearBtn = root.querySelector("#clear-history-btn");

  const getFiltered = () => {
    const query = (searchInput?.value || "").trim().toLowerCase();
    const status = statusFilter?.value || "all";
    const sortBy = sortSelect?.value || "newest";

    let items = [...state.history];
    if (status !== "all") {
      items = items.filter((item) => item.status === status);
    }
    if (query) {
      items = items.filter((item) =>
        `${item.label} ${item.status} ${item.yearBuilt} ${item.livingArea}`
          .toLowerCase()
          .includes(query)
      );
    }

    switch (sortBy) {
      case "price-desc":
        items.sort((a, b) => b.estimate - a.estimate);
        break;
      case "price-asc":
        items.sort((a, b) => a.estimate - b.estimate);
        break;
      case "area-desc":
        items.sort((a, b) => b.livingArea - a.livingArea);
        break;
      default:
        items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }
    return items;
  };

  const renderKpis = (all) => {
    if (!kpiGrid) return;
    kpiGrid.replaceChildren();
    const avg = all.length
      ? all.reduce((sum, item) => sum + Number(item.estimate || 0), 0) / all.length
      : 0;
    const min = all.length ? Math.min(...all.map((i) => Number(i.estimate || 0))) : 0;
    const max = all.length ? Math.max(...all.map((i) => Number(i.estimate || 0))) : 0;

    const cards = [
      {
        label: "Saved valuations",
        value: String(all.length),
        sub: all.length ? `${all.filter((i) => i.status === "Shortlisted").length} shortlisted` : "Stored locally",
      },
      {
        label: "Average estimate",
        value: all.length ? formatCurrency(avg, 0) : "—",
        sub: "Across all saved entries",
      },
      {
        label: "Valuation spread",
        value: all.length ? `${formatCurrency(min, 0)} – ${formatCurrency(max, 0)}` : "—",
        sub: "Lowest to highest saved",
      },
    ];

    cards.forEach((c) => {
      const card = document.createElement("div");
      card.className = "kpi-card";
      const lbl = document.createElement("span");
      lbl.className = "kpi-label";
      lbl.textContent = c.label;
      const val = document.createElement("strong");
      val.className = "kpi-value";
      val.textContent = c.value;
      const sub = document.createElement("span");
      sub.className = "kpi-sub";
      sub.textContent = c.sub;
      card.append(lbl, val, sub);
      kpiGrid.append(card);
    });
  };

  const render = () => {
    const allCount = state.history.length;
    const filtered = getFiltered();
    renderKpis(state.history);

    exportBtn.disabled = allCount === 0;
    clearBtn.disabled = allCount === 0;

    if (allCount === 0) {
      summaryEl.hidden = true;
      listEl.replaceChildren();
      emptyEl.hidden = false;
      return;
    }

    emptyEl.hidden = true;
    summaryEl.hidden = false;

    const avgPrice = filtered.length
      ? filtered.reduce((sum, item) => sum + Number(item.estimate || 0), 0) / filtered.length
      : 0;
    const highest = filtered.length
      ? Math.max(...filtered.map((item) => Number(item.estimate || 0)))
      : 0;

    summaryEl.replaceChildren();
    [
      `Showing ${filtered.length} of ${allCount}`,
      filtered.length ? `Filtered avg ${formatCurrency(avgPrice, 0)}` : "No matching entries",
      filtered.length ? `High ${formatCurrency(highest, 0)}` : null,
    ]
      .filter(Boolean)
      .forEach((text) => {
        const span = document.createElement("span");
        span.textContent = text;
        summaryEl.append(span);
      });

    listEl.replaceChildren();
    if (filtered.length === 0) {
      const p = document.createElement("p");
      p.className = "empty-copy";
      p.textContent = "No saved estimates match your current filter.";
      listEl.append(p);
      return;
    }

    filtered.forEach((item) => {
      const row = document.createElement("article");
      row.className = "history-row";

      const main = document.createElement("div");
      main.className = "history-main";

      const title = document.createElement("h2");
      title.className = "history-title";
      title.textContent = item.label;

      const meta = document.createElement("p");
      meta.className = "history-meta";
      meta.textContent =
        `${formatNumber(item.livingArea)} sq ft · Quality ${item.quality}/10 · Built ${item.yearBuilt} · ${item.garageSpaces} garage · ${formatShortDate(item.createdAt)}`;

      main.append(title, meta);

      const price = document.createElement("div");
      price.className = "history-price";
      price.textContent = formatCurrency(item.estimate, 0);

      const select = document.createElement("select");
      select.className = "select-input history-status-select";
      select.setAttribute("aria-label", `Status for ${item.label}`);
      STATUS_OPTIONS.forEach((optVal) => {
        const opt = document.createElement("option");
        opt.value = optVal;
        opt.textContent = optVal;
        if (optVal === item.status) opt.selected = true;
        select.append(opt);
      });
      select.addEventListener("change", () => {
        updateHistoryStatus(item.id, select.value);
        showToast(`Marked as ${select.value}`);
      });

      const actions = document.createElement("div");
      actions.className = "history-row-actions";

      const reloadBtn = document.createElement("button");
      reloadBtn.type = "button";
      reloadBtn.className = "icon-btn";
      reloadBtn.title = "Load in estimator";
      reloadBtn.setAttribute("aria-label", `Load ${item.label} in estimator`);
      reloadBtn.innerHTML = `<span class="icon-slot">${getIconSvg("refresh")}</span>`;
      reloadBtn.addEventListener("click", () => {
        state.pendingInputs = [
          item.livingArea,
          item.quality,
          item.yearBuilt,
          item.garageSpaces,
        ];
        navigate("/");
      });

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "icon-btn";
      deleteBtn.title = "Remove entry";
      deleteBtn.setAttribute("aria-label", `Delete ${item.label}`);
      deleteBtn.innerHTML = `<span class="icon-slot">${getIconSvg("trash")}</span>`;
      deleteBtn.addEventListener("click", () => {
        removeHistoryEntry(item.id);
        showToast("Removed saved estimate");
      });

      actions.append(reloadBtn, deleteBtn);
      row.append(main, price, select, actions);
      listEl.append(row);
    });
  };

  searchInput?.addEventListener("input", render);
  statusFilter?.addEventListener("change", render);
  sortSelect?.addEventListener("change", render);

  exportBtn?.addEventListener("click", () => {
    if (!state.history.length) return;
    const header = [
      "Label",
      "Status",
      "Estimate (USD)",
      "Living Area (sq ft)",
      "Overall Quality",
      "Year Built",
      "Garage Spaces",
      "Price per sq ft",
      "Saved At",
    ];
    const rows = state.history.map((item) => [
      item.label,
      item.status,
      item.estimate,
      item.livingArea,
      item.quality,
      item.yearBuilt,
      item.garageSpaces,
      item.pricePerSqft,
      item.createdAt,
    ]);
    const csv = [header, ...rows]
      .map((line) => line.map(csvEscape).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "housesense-estimates.csv";
    document.body.append(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("Exported housesense-estimates.csv");
  });

  clearBtn?.addEventListener("click", () => {
    if (!state.history.length) return;
    if (window.confirm("Remove all saved estimates from this browser?")) {
      clearHistory();
      showToast("Cleared all saved estimates");
    }
  });

  const unsubscribe = subscribeHistory(() => {
    if (document.body.contains(listEl)) render();
    else unsubscribe();
  });

  render();
}
