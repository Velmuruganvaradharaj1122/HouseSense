export async function fetchConfig() {
  const response = await fetch("/config", {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error("Could not load model configuration.");
  }
  return response.json();
}

export async function runPrediction(values) {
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
  const response = await fetch("/api/insights", {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error("Could not load dataset insights.");
  }
  return response.json();
}
