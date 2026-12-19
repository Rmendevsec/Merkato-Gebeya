const BASE = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const R = "mk_refresh";
const A = "mk_access";

let access = null;
let refreshing = null;   // promise lock for concurrent 401s

export const session = {
  set({ accessToken, refreshToken }) {
    access = accessToken;
    if (accessToken) localStorage.setItem(A, accessToken);
    if (refreshToken) localStorage.setItem(R, refreshToken);
  },
  clear() {
    access = null;
    localStorage.removeItem(R);
    localStorage.removeItem(A);
  },
  get hasRefresh() { return !!localStorage.getItem(R); },
  get refresh() { return localStorage.getItem(R); },
  get access() { return access || localStorage.getItem(A); },
};

export class ApiErr extends Error {
  constructor(status, body) {
    super(body?.message || body?.details?.[0]?.message || "Request failed");
    this.status = status;
    this.code = body?.code;
    this.details = body?.details;
  }
}

async function tryRefresh() {
  if (!session.hasRefresh) return false;
  if (refreshing) return refreshing;

  refreshing = (async () => {
    try {
      const res = await fetch(BASE + "/auth/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken: session.refresh }),
      });
      if (!res.ok) return false;
      const data = await res.json();
      if (!data?.accessToken) return false;
      session.set(data);
      return true;
    } catch {
      return false;
    } finally {
      refreshing = null;
    }
  })();

  return refreshing;
}

export async function api(
  path,
  { method = "GET", body, form, headers = {}, raw = false, skipAuth = false } = {}
) {
  const send = async () => {
    const token = skipAuth ? null : session.access;
    const opts = {
      method,
      headers: {
        ...(body && !form ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: form || (body ? JSON.stringify(body) : undefined),
    };
    return fetch(BASE + path, opts);
  };

  let r = await send();

  // 401 → try refresh once, then retry
  if (r.status === 401 && !skipAuth && session.hasRefresh) {
    const ok = await tryRefresh();
    if (ok) r = await send();
  }

  // Permanent auth failure → clear session, redirect
  if (r.status === 401 && !skipAuth) {
    session.clear();
    if (!window.location.pathname.startsWith("/auth")) {
      window.location.replace("/auth");
    }
  }

  if (raw && r.ok) return r;

  const data = r.status === 204 ? null : await r.json().catch(() => null);
  if (!r.ok) throw new ApiErr(r.status, data);
  return data;
}

export const money = (m) =>
  `ETB ${Number(m || 0).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

export const homeFor = (role) =>
  ({
    CUSTOMER: "/shop",
    MERCHANT: "/merchant",
    DRIVER: "/driver",
    ADMIN: "/admin",
  }[String(role).toUpperCase()] || "/shop");

export const uploadUrl = (path) => {
  if (!path) return "";
  if (path.startsWith("http")) return path;
  return (import.meta.env.VITE_UPLOAD_URL || "http://localhost:5000") + path;
};