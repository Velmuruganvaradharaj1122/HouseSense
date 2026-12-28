const isPagesPreview = import.meta.env.BASE_URL !== "/";

export async function fetchConfig() {
  const configUrl = isPagesPreview ? `${import.meta.env.BASE_URL}config.json` : "/config";
  const response = await fetch(configUrl, {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error("Could not load model configuration.");
  }
  return response.json();
}

export async function runPrediction(values) {
  if (isPagesPreview) {
    throw new Error("This GitHub Pages preview needs the FastAPI backend before it can estimate prices.");
  }
  const response = await fetch("/run", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(values.map((v) => String(v))),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.detail || "Check input format and valid ranges.");
  }
  return data;
}

export async function fetchInsights() {
  if (isPagesPreview) {
    throw new Error("Model insights need the FastAPI backend, which GitHub Pages cannot run.");
  }
  const response = await fetch("/api/insights", {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error("Could not load dataset insights.");
  }
  return response.json();
}
