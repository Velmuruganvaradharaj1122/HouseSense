import { hydrateIcons } from "../icons.js";
import { state } from "../state.js";

export function mountGuidePage(root, { onStartTour }) {
  hydrateIcons(root);

  const metricsEl = root.querySelector("#guide-metrics");
  if (metricsEl && state.config?.metrics) {
    metricsEl.textContent = state.config.metrics;
  }

  const replayBtn = root.querySelector("#tour-replay-btn");
  replayBtn?.addEventListener("click", () => {
    onStartTour?.();
  });
}
