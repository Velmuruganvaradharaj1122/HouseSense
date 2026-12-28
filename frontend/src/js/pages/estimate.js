import { runPrediction } from "../api.js";
import { formatCompactCurrency, formatCurrency, formatNumber, showToast } from "../format.js";
import { hydrateIcons } from "../icons.js";
import { addHistoryEntry, state } from "../state.js";

const DEFAULT_BOUNDS = [
  { min: 100, max: 10000 },
  { min: 1, max: 10 },
  { min: 1800, max: 2026 },
  { min: 0, max: 10 },
];

const PRESETS = {
  starter: { label: "Starter home", values: [1050, 5, 1978, 1] },
  sample: { label: "Sample home", values: [1600, 6, 1998, 2] },
  family: { label: "Family home", values: [2250, 7, 2006, 2] },
  custom: { label: "Custom build", values: [3100, 9, 2018, 3] },
};

let activeApplyPreset = null;

export function applyQuickPresetFromSidebar(presetKey) {
  const preset = PRESETS[presetKey];
  if (!preset) return;
  if (activeApplyPreset) {
    activeApplyPreset(presetKey);
  } else {
    state.pendingInputs = [...preset.values];
  }
}

export async function mountEstimatePage(root) {
  hydrateIcons(root);
  const cfg = state.config;
  if (!cfg) return;

  const titleEl = root.querySelector("#estimate-title");
  const fieldsEl = root.querySelector("#estimate-fields");
  const formEl = root.querySelector("#estimate-form");
  const formError = root.querySelector("#form-error");
  const metricsInline = root.querySelector("#model-metrics-inline");
  const sourceNote = root.querySelector("#source-note");
  const outputEl = root.querySelector("#result-output");
  const statusPill = root.querySelector("#result-status-pill");
  const bandEl = root.querySelector("#result-band");
  const bandLowEl = root.querySelector("#band-low");
  const bandHighEl = root.querySelector("#band-high");
  const statsEl = root.querySelector("#result-stats");
  const statPpsf = root.querySelector("#stat-ppsf");
  const statPercentile = root.querySelector("#stat-percentile");
  const statVsMedian = root.querySelector("#stat-vs-median");
  const statComps = root.querySelector("#stat-comps");
  const notesEl = root.querySelector("#result-notes");
  const saveBtn = root.querySelector("#save-estimate-btn");
  const resetBtn = root.querySelector("#reset-sample-btn");
  const predictBtn = root.querySelector("#predict-btn");
  const gaugeEl = root.querySelector("#position-gauge");
  const gaugePin = root.querySelector("#gauge-pin");
  const gaugeMedianTick = root.querySelector("#gauge-median-tick");
  const gaugeMinLabel = root.querySelector("#gauge-min-label");
  const gaugeMedianLabel = root.querySelector("#gauge-median-label");
  const gaugeMaxLabel = root.querySelector("#gauge-max-label");
  const specGrid = root.querySelector("#spec-summary-grid");
  const presetButtons = [...root.querySelectorAll(".preset-chip")];

  if (titleEl) titleEl.textContent = cfg.title;
  if (metricsInline) metricsInline.textContent = cfg.metrics;
  if (sourceNote) sourceNote.textContent = cfg.source;

  const bounds =
    Array.isArray(cfg.bounds) && cfg.bounds.length === cfg.fields.length
      ? cfg.bounds
      : DEFAULT_BOUNDS;

  PRESETS.sample.values = [...cfg.sample];

  const initialValues = state.pendingInputs
    ? [...state.pendingInputs]
    : [...cfg.sample];
  state.pendingInputs = null;

  const values = initialValues.map(Number);
  const numberInputs = new Array(cfg.fields.length);
  const rangeInputs = new Array(cfg.fields.length);
  let qualityButtons = [];
  let debounceTimer = null;

  function renderSpecSummary() {
    if (!specGrid) return;
    const [area, quality, year, garage] = values;
    const age = Math.max(0, 2026 - Number(year || 0));
    const specs = [
      { label: "Living area", value: `${formatNumber(area)} sq ft` },
      { label: "Quality grade", value: `${quality} / 10` },
      { label: "Year built", value: `${year} (${age} yrs)` },
      { label: "Garage stalls", value: `${garage} ${Number(garage) === 1 ? "car" : "cars"}` },
    ];
    specGrid.replaceChildren();
    specs.forEach((s) => {
      const tile = document.createElement("div");
      tile.className = "spec-tile";
      const lbl = document.createElement("span");
      lbl.className = "spec-tile-label";
      lbl.textContent = s.label;
      const val = document.createElement("strong");
      val.className = "spec-tile-value";
      val.textContent = s.value;
      tile.append(lbl, val);
      specGrid.append(tile);
    });
  }

  function clearActivePreset() {
    presetButtons.forEach((btn) => btn.classList.remove("active"));
  }

  function scheduleLiveEstimate() {
    window.clearTimeout(debounceTimer);
    debounceTimer = window.setTimeout(() => {
      if (document.body.contains(formEl)) {
        submitEstimate(true);
      }
    }, 180);
  }

  fieldsEl.replaceChildren();
  cfg.fields.forEach((labelText, index) => {
    const { min, max } = bounds[index] || { min: 0, max: 10000 };
    const startVal = values[index] ?? cfg.sample[index];

    const group = document.createElement("div");
    group.className = "field-group";

    const labelRow = document.createElement("div");
    labelRow.className = "field-label-row";

    const label = document.createElement("label");
    label.className = "field-label";
    label.setAttribute("for", index === 1 ? "quality-hidden-input" : `field-num-${index}`);
    label.textContent = labelText;

    const hint = document.createElement("span");
    hint.className = "field-range-hint";
    hint.textContent = `${formatNumber(min)} – ${formatNumber(max)}`;
    labelRow.append(label, hint);
    group.append(labelRow);

    // Interactive 1–10 Scorecard for Overall Quality (index 1)
    if (index === 1 && min === 1 && max === 10) {
      const picker = document.createElement("div");
      picker.className = "quality-picker";
      picker.setAttribute("role", "radiogroup");
      picker.setAttribute("aria-label", "Overall quality rating from 1 to 10");

      const hiddenNum = document.createElement("input");
      hiddenNum.type = "hidden";
      hiddenNum.id = "quality-hidden-input";
      hiddenNum.value = String(startVal);
      numberInputs[index] = hiddenNum;

      qualityButtons = [];
      for (let score = 1; score <= 10; score += 1) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `quality-btn${Number(startVal) === score ? " is-active" : ""}`;
        btn.textContent = String(score);
        btn.setAttribute("role", "radio");
        btn.setAttribute("aria-checked", String(Number(startVal) === score));
        btn.setAttribute("aria-label", `Quality ${score} out of 10`);
        btn.addEventListener("click", () => {
          values[index] = score;
          hiddenNum.value = String(score);
          qualityButtons.forEach((b, idx) => {
            const active = idx + 1 === score;
            b.classList.toggle("is-active", active);
            b.setAttribute("aria-checked", String(active));
          });
          clearActivePreset();
          renderSpecSummary();
          scheduleLiveEstimate();
        });
        qualityButtons.push(btn);
        picker.append(btn);
      }

      const scaleLabels = document.createElement("div");
      scaleLabels.className = "quality-scale-labels";
      scaleLabels.innerHTML = "<span>Basic (1)</span><span>Average (5–6)</span><span>Luxury (10)</span>";

      group.append(picker, scaleLabels, hiddenNum);
    } else {
      const controls = document.createElement("div");
      controls.className = "field-controls";

      const range = document.createElement("input");
      range.type = "range";
      range.className = "range-input";
      range.min = String(min);
      range.max = String(max);
      range.step = index === 0 ? "10" : "1";
      range.value = String(Math.min(max, Math.max(min, Number(startVal) || min)));
      range.setAttribute("aria-label", `${labelText} slider`);

      const num = document.createElement("input");
      num.type = "number";
      num.id = `field-num-${index}`;
      num.className = "number-input";
      num.min = String(min);
      num.max = String(max);
      num.step = "1";
      num.required = true;
      num.value = String(startVal);

      range.addEventListener("input", () => {
        num.value = range.value;
        values[index] = Number(range.value);
        clearActivePreset();
        renderSpecSummary();
        scheduleLiveEstimate();
      });

      num.addEventListener("input", () => {
        const parsed = Number(num.value);
        values[index] = parsed;
        if (Number.isFinite(parsed)) {
          range.value = String(Math.min(max, Math.max(min, parsed)));
        }
        clearActivePreset();
        renderSpecSummary();
        scheduleLiveEstimate();
      });

      rangeInputs[index] = range;
      numberInputs[index] = num;
      controls.append(range, num);
      group.append(controls);
    }

    fieldsEl.append(group);
  });

  function applyValues(nextValues, presetKey = null) {
    nextValues.forEach((val, i) => {
      const { min, max } = bounds[i];
      values[i] = Number(val);
      if (numberInputs[i]) numberInputs[i].value = String(val);
      if (rangeInputs[i]) {
        rangeInputs[i].value = String(Math.min(max, Math.max(min, Number(val))));
      }
      if (i === 1 && qualityButtons.length) {
        qualityButtons.forEach((b, idx) => {
          const active = idx + 1 === Number(val);
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-checked", String(active));
        });
      }
    });
    presetButtons.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.preset === presetKey);
    });
    if (formError) formError.hidden = true;
    renderSpecSummary();
  }

  let currentResult = null;

  function renderResult(data, inputsSnapshot) {
    currentResult = { data, inputs: inputsSnapshot };
    state.lastPrediction = currentResult;

    outputEl.textContent = formatCurrency(data.estimate, 0);
    statusPill.textContent = "Live estimate";

    bandEl.hidden = false;
    bandLowEl.textContent = formatCurrency(data.range_low, 0);
    bandHighEl.textContent = formatCurrency(data.range_high, 0);

    statsEl.hidden = false;
    statPpsf.textContent = `${formatCurrency(data.price_per_sqft, 0)}/ft²`;
    statPercentile.textContent = `${Math.round(data.percentile)}th`;
    const sign = data.vs_median_pct > 0 ? "+" : "";
    statVsMedian.textContent = `${sign}${data.vs_median_pct.toFixed(1)}%`;
    statComps.textContent = `${data.comparable_count} homes`;

    if (gaugeEl && gaugePin) {
      const minPrice = Number.isFinite(data.min_price) ? data.min_price : 34900;
      const maxPrice = Number.isFinite(data.max_price) ? data.max_price : 755000;
      const medianPrice = Number.isFinite(data.median_price) ? data.median_price : 163000;
      const span = Math.max(1, maxPrice - minPrice);

      gaugeEl.hidden = false;
      const pct = ((data.estimate - minPrice) / span) * 100;
      gaugePin.style.left = `${Math.max(2, Math.min(98, pct)).toFixed(1)}%`;

      if (gaugeMedianTick) {
        const medianPct = ((medianPrice - minPrice) / span) * 100;
        gaugeMedianTick.style.left = `${Math.max(2, Math.min(98, medianPct)).toFixed(1)}%`;
        gaugeMedianTick.title = `Ames median (${formatCompactCurrency(medianPrice)})`;
      }
      if (gaugeMinLabel) gaugeMinLabel.textContent = `${formatCompactCurrency(minPrice)} low`;
      if (gaugeMedianLabel) gaugeMedianLabel.textContent = `Median ${formatCompactCurrency(medianPrice)}`;
      if (gaugeMaxLabel) gaugeMaxLabel.textContent = `${formatCompactCurrency(maxPrice)} high`;
    }

    notesEl.replaceChildren();
    (data.notes || []).forEach((line) => {
      const p = document.createElement("p");
      p.textContent = line;
      notesEl.append(p);
    });

    saveBtn.disabled = false;
  }

  async function submitEstimate(silent = false) {
    formError.hidden = true;
    const rawValues = numberInputs.map((input) => input.value.trim());

    for (let i = 0; i < rawValues.length; i += 1) {
      const { min, max } = bounds[i];
      const val = Number(rawValues[i]);
      if (!rawValues[i] || !Number.isInteger(val) || val < min || val > max) {
        formError.textContent = `${cfg.fields[i]} must be a whole number between ${formatNumber(min)} and ${formatNumber(max)}.`;
        formError.hidden = false;
        statusPill.textContent = "Check input";
        return;
      }
    }

    predictBtn.disabled = true;
    statusPill.textContent = "Updating…";

    try {
      const data = await runPrediction(rawValues);
      if (!document.body.contains(outputEl)) return;
      renderResult(data, rawValues.map(Number));
      if (!silent) {
        showToast(`Estimated ${formatCurrency(data.estimate, 0)}`);
      }
    } catch (err) {
      if (!document.body.contains(outputEl)) return;
      statusPill.textContent = "Error";
      formError.textContent = err.message || "Could not estimate sale price.";
      formError.hidden = false;
      outputEl.textContent = "Unable to estimate";
      saveBtn.disabled = true;
    } finally {
      predictBtn.disabled = false;
    }
  }

  activeApplyPreset = (key) => {
    const preset = PRESETS[key];
    if (!preset || !document.body.contains(formEl)) return;
    applyValues(preset.values, key);
    submitEstimate(true);
  };

  presetButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.preset;
      const preset = PRESETS[key];
      if (!preset) return;
      applyValues(preset.values, key);
      submitEstimate(true);
    });
  });

  resetBtn?.addEventListener("click", () => {
    applyValues(cfg.sample, "sample");
    submitEstimate(true);
  });

  formEl?.addEventListener("submit", (event) => {
    event.preventDefault();
    submitEstimate(false);
  });

  saveBtn?.addEventListener("click", () => {
    if (!currentResult) return;
    const [area, quality, year, garage] = currentResult.inputs;
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      label: `${formatNumber(area)} sq ft · Q${quality} · ${year}`,
      livingArea: area,
      quality,
      yearBuilt: year,
      garageSpaces: garage,
      estimate: currentResult.data.estimate,
      rangeLow: currentResult.data.range_low,
      rangeHigh: currentResult.data.range_high,
      pricePerSqft: currentResult.data.price_per_sqft,
      status: "Shortlisted",
      createdAt: new Date().toISOString(),
    };
    addHistoryEntry(entry);
    showToast("Saved estimate to history");
  });

  renderSpecSummary();
  if (
    state.lastPrediction &&
    JSON.stringify(state.lastPrediction.inputs) === JSON.stringify(values)
  ) {
    renderResult(state.lastPrediction.data, state.lastPrediction.inputs);
  } else {
    submitEstimate(true);
  }
}
