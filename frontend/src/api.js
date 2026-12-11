import { getCurrentSession } from "./auth/cognito";

const DEFAULT_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "https://heq6vw2ep7.execute-api.ap-southeast-2.amazonaws.com").replace(/\/+$/, "");
const STORAGE_KEY_URL = "campusloop_api_base_url";
const STORAGE_KEY_MODE = "campusloop_env_mode";

export function getApiConfig() {
  if (import.meta.env.PROD) {
    return { mode: "aws", baseUrl: DEFAULT_BASE_URL, defaultBaseUrl: DEFAULT_BASE_URL };
  }
  const inferredMode = DEFAULT_BASE_URL.includes("amazonaws.com") ? "aws" : "dev";
  const mode = localStorage.getItem(STORAGE_KEY_MODE) || inferredMode;
  const savedUrl = localStorage.getItem(STORAGE_KEY_URL);
  const baseUrl = (savedUrl || DEFAULT_BASE_URL).replace(/\/+$/, "");
  return { mode, baseUrl, defaultBaseUrl: DEFAULT_BASE_URL };
}

export function saveApiConfig({ mode, baseUrl }) {
  localStorage.setItem(STORAGE_KEY_MODE, mode);
  if (mode === "dev") {
    localStorage.setItem(STORAGE_KEY_URL, "http://localhost:8000");
  } else if (baseUrl) {
    localStorage.setItem(STORAGE_KEY_URL, baseUrl.trim().replace(/\/+$/, ""));
  }
}

export function resetApiConfig() {
  localStorage.removeItem(STORAGE_KEY_MODE);
  localStorage.removeItem(STORAGE_KEY_URL);
}

async function request(path, options = {}, { auth = true } = {}) {
  const { baseUrl } = getApiConfig();
  const url = `${baseUrl}${path}`;
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  if (auth) {
    const session = await getCurrentSession();
    if (!session?.accessToken) {
      throw new Error("Your session has expired. Please sign in again.");
    }
    headers.Authorization = `Bearer ${session.accessToken}`;
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const msg = data?.error || data?.message || `Request failed with status ${res.status}`;
    throw new Error(msg);
  }
  return data;
}

export const api = {
  get baseUrl() {
    return getApiConfig().baseUrl;
  },
  health: () => request("/health", {}, { auth: false }),
  getMe: () => request("/me"),
  updateMe: (payload) => request("/me", { method: "POST", body: JSON.stringify(payload) }),
  getListings: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== "" && v !== "All")
    ).toString();
    return request(`/listings${qs ? `?${qs}` : ""}`);
  },
  getListingDetail: (id) => request(`/listings/${encodeURIComponent(id)}`),
  createListing: (payload) =>
    request("/listings", { method: "POST", body: JSON.stringify(payload) }),
  updateListing: (id, payload) =>
    request(`/listings/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify(payload) }),
  matchRequirement: (payload) =>
    request("/match", { method: "POST", body: JSON.stringify(payload) }),
  getRequests: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== "")
    ).toString();
    return request(`/requests${qs ? `?${qs}` : ""}`);
  },
  createRequest: (payload) =>
    request("/requests", { method: "POST", body: JSON.stringify(payload) }),
  getNotifications: () => request("/notifications"),
  markNotificationsRead: (payload) =>
    request("/notifications/read", { method: "POST", body: JSON.stringify(payload) }),
  getConnections: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== "")
    ).toString();
    return request(`/connections${qs ? `?${qs}` : ""}`);
  },
  createConnection: (payload) =>
    request("/connections", { method: "POST", body: JSON.stringify(payload) }),
  unlockConnection: (payload) =>
    request("/connections/unlock", { method: "POST", body: JSON.stringify(payload) }),
  rejectConnection: (payload) =>
    request("/connections/reject", { method: "POST", body: JSON.stringify(payload) }),
  getStats: () => request("/stats"),
};
