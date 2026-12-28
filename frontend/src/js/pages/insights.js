import { fetchInsights } from "../api.js";
import { formatCompactCurrency, formatCurrency, formatNumber } from "../format.js";
import { state } from "../state.js";

function renderHorizontalBars(container, items, { getLabel, getValue, getPercent, formatValue }) {
  container.replaceChildren();
  items.forEach((item) => {
    const row = document.createElement("div");
    row.className = "bar-row";

    const head = document.createElement("div");
    head.className = "bar-row-head";

    const label = document.createElement("span");
    label.className = "bar-row-label";
    label.textContent = getLabel(item);

    const val = document.createElement("span");
    val.className = "bar-row-value";
    val.textContent = formatValue(getValue(item), item);

    head.append(label, val);

    const track = document.createElement("div");
    track.className = "bar-track";

    const fill = document.createElement("div");
    fill.className = "bar-fill";
    fill.style.width = `${Math.max(4, Math.min(100, getPercent(item)))}%`;

    track.append(fill);
    row.append(head, track);
    container.append(row);
  });
}

function renderSvgColumnChart(container, items, { getLabel, getValue, ariaLabel }) {
  container.replaceChildren();
  const ns = "http://www.w3.org/2000/svg";
  const width = 460;
  const height = 220;
  const padTop = 22;
  const padRight = 12;
  const padBottom = 34;
  const padLeft = 48;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxVal = Math.max(...items.map(getValue), 1);
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("class", "column-chart-svg");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", ariaLabel);

  const ticks = 4;
  for (let i = 0; i <= ticks; i += 1) {
    const ratio = i / ticks;
    const y = padTop + plotH - ratio * plotH;

    const line = document.createElementNS(ns, "line");
    line.setAttribute("x1", String(padLeft));
    line.setAttribute("x2", String(width - padRight));
    line.setAttribute("y1", y.toFixed(1));
    line.setAttribute("y2", y.toFixed(1));
    line.setAttribute("stroke", "currentColor");
    line.setAttribute("stroke-opacity", "0.14");
    line.setAttribute("stroke-width", "1");
    svg.append(line);

    const text = document.createElementNS(ns, "text");
    text.setAttribute("x", String(padLeft - 6));
    text.setAttribute("y", (y + 3).toFixed(1));
    text.setAttribute("text-anchor", "end");
    text.setAttribute("fill", "currentColor");
    text.setAttribute("fill-opacity", "0.65");
    text.setAttribute("font-size", "10");
    text.textContent = formatCompactCurrency(maxVal * ratio);
    svg.append(text);
  }

  const slotW = plotW / Math.max(items.length, 1);
  const barW = Math.max(10, Math.min(34, slotW * 0.62));

  items.forEach((item, index) => {
    const val = getValue(item);
    const barH = Math.max(3, (val / maxVal) * plotH);
    const x = padLeft + index * slotW + (slotW - barW) / 2;
    const y = padTop + plotH - barH;

    const rect = document.createElementNS(ns, "rect");
    rect.setAttribute("x", x.toFixed(1));
    rect.setAttribute("y", y.toFixed(1));
    rect.setAttribute("width", barW.toFixed(1));
    rect.setAttribute("height", barH.toFixed(1));
    rect.setAttribute("rx", "4");
    rect.setAttribute("class", "chart-bar-rect");

    const title = document.createElementNS(ns, "title");
    title.textContent = `${getLabel(item)}: ${formatCurrency(val, 0)} (${item.count} homes)`;
    rect.append(title);
    svg.append(rect);

    const label = document.createElementNS(ns, "text");
    label.setAttribute("x", (x + barW / 2).toFixed(1));
    label.setAttribute("y", String(height - 12));
    label.setAttribute("text-anchor", "middle");
    label.setAttribute("fill", "currentColor");
    label.setAttribute("fill-opacity", "0.75");
    label.setAttribute("font-size", items.length > 10 ? "8.5" : "10");
    label.textContent = getLabel(item);
    svg.append(label);
  });

  container.append(svg);
}

export async function mountInsightsPage(root) {
  const kpiGrid = root.querySelector("#insights-kpis");
  const metricsChip = root.querySelector("#insights-metrics-chip");
  const fiChart = root.querySelector("#feature-importance-chart");
  const qualityChart = root.querySelector("#quality-chart");
  const areaChart = root.querySelector("#area-chart");
  const decadeChart = root.querySelector("#decade-chart");
  const garageChart = root.querySelector("#garage-chart");
  const errorEl = root.querySelector("#insights-error");

  try {
    const data = state.insights || (await fetchInsights());
    state.insights = data;
    if (!document.body.contains(kpiGrid)) return;

    errorEl.hidden = true;
    metricsChip.textContent = data.metrics;

    const s = data.summary;
    const kpis = [
      {
        label: "Historical sales",
        value: formatNumber(s.total_sales),
        sub: `${s.year_min} – ${s.year_max} built range`,
      },
      {
        label: "Median sale price",
        value: formatCurrency(s.median_price, 0),
        sub: `Mean ${formatCurrency(s.mean_price, 0)}`,
      },
      {
        label: "Price range",
        value: `${formatCompactCurrency(s.min_price)} – ${formatCompactCurrency(s.max_price)}`,
        sub: `Median area ${formatNumber(s.median_area)} sq ft`,
      },
      {
        label: "Model error (MAE)",
        value: formatCurrency(s.mae, 0),
        sub: "20% hold-out test split",
      },
    ];

    kpiGrid.replaceChildren();
    kpis.forEach((item) => {
      const card = document.createElement("div");
      card.className = "kpi-card";
      const label = document.createElement("span");
      label.className = "kpi-label";
      label.textContent = item.label;
      const value = document.createElement("strong");
      value.className = "kpi-value";
      value.textContent = item.value;
      const sub = document.createElement("span");
      sub.className = "kpi-sub";
      sub.textContent = item.sub;
      card.append(label, value, sub);
      kpiGrid.append(card);
    });

    const maxImportance = Math.max(...data.feature_importance.map((x) => x.importance), 1);
    renderHorizontalBars(fiChart, data.feature_importance, {
      getLabel: (item) => item.label,
      getValue: (item) => item.importance,
      getPercent: (item) => (item.importance / maxImportance) * 100,
      formatValue: (val) => `${val.toFixed(1)}%`,
    });

    const maxAreaPrice = Math.max(...data.by_area.map((x) => x.median_price), 1);
    renderHorizontalBars(areaChart, data.by_area, {
      getLabel: (item) => `${item.label} sq ft`,
      getValue: (item) => item.median_price,
      getPercent: (item) => (item.median_price / maxAreaPrice) * 100,
      formatValue: (val, item) => `${formatCurrency(val, 0)} (${item.count})`,
    });

    renderSvgColumnChart(qualityChart, data.by_quality, {
      getLabel: (item) => `Q${item.quality}`,
      getValue: (item) => item.median_price,
      ariaLabel: "Median sale price by overall quality tier",
    });

    renderSvgColumnChart(decadeChart, data.by_decade, {
      getLabel: (item) => item.decade.slice(0, 4),
      getValue: (item) => item.median_price,
      ariaLabel: "Median sale price by decade built",
    });

    if (garageChart && Array.isArray(data.by_garage)) {
      garageChart.replaceChildren();
      data.by_garage.forEach((item) => {
        const tile = document.createElement("div");
        tile.className = "garage-tile";
        const lbl = document.createElement("span");
        lbl.className = "garage-tile-label";
        lbl.textContent = `${item.spaces} ${item.spaces === 1 ? "stall" : "stalls"}`;
        const val = document.createElement("strong");
        val.className = "garage-tile-val";
        val.textContent = formatCurrency(item.median_price, 0);
        const cnt = document.createElement("span");
        cnt.className = "garage-tile-count";
        cnt.textContent = `${formatNumber(item.count)} sales`;
        tile.append(lbl, val, cnt);
        garageChart.append(tile);
      });
    }
  } catch (err) {
    if (!errorEl) return;
    errorEl.textContent = err.message || "Could not load insights from local backend.";
    errorEl.hidden = false;
  }
}
