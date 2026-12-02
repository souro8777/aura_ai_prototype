/**
 * AURA AI - API client. All calls go through the Express backend (/api).
 */

async function request(path, { method = "GET", body } = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  config: () => request("/config"),
  settings: () => request("/settings"),
  saveSettings: (patch) => request("/settings", { method: "PATCH", body: patch }),

  analyze: (payload) => request("/analyze", { method: "POST", body: payload }),
  chat: (messages) => request("/chat", { method: "POST", body: { messages } }),

  calls: (risks = []) =>
    request(`/calls?risk=${encodeURIComponent(risks.join(","))}&limit=100`),
  securityCalls: () => request("/calls/security"),
  clearCalls: () => request("/calls", { method: "DELETE" }),
  blockCall: (id) => request(`/calls/${id}/block`, { method: "POST" }),

  contacts: () => request("/contacts"),
  addContact: (name, category) =>
    request("/contacts", { method: "POST", body: { name, category } }),
  deleteContact: (id) => request(`/contacts/${id}`, { method: "DELETE" }),
};
