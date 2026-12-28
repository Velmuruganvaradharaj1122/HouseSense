export const TOUR_STORAGE_KEY = "housesense_tour_v1";

/**
 * Structured onboarding walkthrough mapped directly to real DOM elements
 * across HouseSense's routes.
 */
export const TOUR_STEPS = [
  {
    view: "estimate",
    sel: "#result-panel",
    parent: ".page-estimate",
    title: "Live appraisal banner",
    text: "See the estimated sale price, ± MAE confidence range, price per sq ft, market percentile, and nearby comparables update live.",
  },
  {
    view: "estimate",
    sel: "#estimate-form",
    parent: ".workbench-grid",
    title: "Configure property specs",
    text: "Drag sliders, type exact numbers, or click any grade (1–10) on the quality scorecard to recalculate instantaneously.",
  },
  {
    view: "estimate",
    sel: "#position-gauge",
    parent: ".context-panel",
    title: "Track market position",
    text: "Compare where the property sits relative to the $35k–$755k Ames range and the $163k historical median.",
  },
  {
    view: "estimate",
    sel: "#save-estimate-btn",
    parent: "#result-panel",
    title: "Bookmark estimates to compare",
    text: "Save any valuation into your browser's local history ledger to filter, sort, reload, or export as CSV later.",
  },
  {
    view: "history",
    sel: "#history-controls",
    parent: ".history-shell",
    title: "Manage your saved ledger",
    text: "Search past valuations, filter by status tag, sort by price or area, and export your comparison list anytime.",
  },
  {
    view: "insights",
    sel: "#feature-importance-card",
    parent: ".insights-grid",
    title: "Inspect what drives prices",
    text: "Explore real feature importances and historical median charts computed directly from the 1,460 Ames housing sales.",
  },
  {
    view: "guide",
    sel: "#tour-replay-btn",
    parent: ".guide-banner",
    title: "Guide & replay anytime",
    text: "Review valid input ranges, model metrics, API endpoints, and shortcuts here. Replay this tour anytime from here, the topbar, or Ctrl+K.",
  },
];
