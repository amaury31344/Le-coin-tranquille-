"use strict";

const cloud = (() => {
  const url = "https://kavczstuecnhieprxfpv.supabase.co";
  const key = "sb_publishable_IGFdI45T5K4YEa29OtwazQ_yAsbsEzE";
  const storageKey = "coin-tranquille-session";
  const isLocal = location.hostname === "localhost" || location.hostname === "127.0.0.1" || location.hostname === "[::1]";
  if (isLocal) return null;

  function session() {
    const raw = sessionStorage.getItem(storageKey);
    if (!raw) return null;
    const value = JSON.parse(raw);
    if (!value.access_token || value.expires_at * 1000 <= Date.now()) {
      sessionStorage.removeItem(storageKey);
      return null;
    }
    return value;
  }

  async function send(path, options = {}, token) {
    const response = await fetch(url + path, {
      ...options,
      headers: {
        apikey: key,
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers
      }
    });
    const text = await response.text();
    const result = text ? JSON.parse(text) : null;
    if (!response.ok) throw new Error(result?.message || result?.error_description || "Opération impossible.");
    return result;
  }

  async function reports(admin = false) {
    const current = admin ? session() : null;
    if (admin && !current) throw new Error("Session expirée. Reconnecte-toi.");
    const rows = await send("/rest/v1/reports?select=id,category,detail,created_at,approved&order=id.desc&limit=100",
      {}, current?.access_token);
    return { reports: rows };
  }

  return {
    reports,
    submit(category, detail) {
      return send("/rest/v1/rpc/submit_report", { method: "POST", body: JSON.stringify({ p_category: category, p_detail: detail }) });
    },
    async login(username, email, password) {
      if (!["taofeutry", "amaurydhu"].includes(username)) throw new Error("Identifiants invalides.");
      const result = await send("/auth/v1/token?grant_type=password", {
        method: "POST", body: JSON.stringify({ email, password })
      });
      const allowed = await send("/rest/v1/rpc/is_moderator", {
        method: "POST", body: JSON.stringify({ p_username: username })
      }, result.access_token);
      if (!allowed) throw new Error("Ce compte n’est pas administrateur.");
      sessionStorage.setItem(storageKey, JSON.stringify({
        access_token: result.access_token,
        expires_at: Math.floor(Date.now() / 1000) + result.expires_in,
        username
      }));
    },
    user() { return session()?.username || null; },
    async logout() {
      const current = session();
      if (current) await send("/auth/v1/logout", { method: "POST" }, current.access_token);
      sessionStorage.removeItem(storageKey);
    },
    async moderate(action, id) {
      const current = session();
      if (!current) throw new Error("Session expirée. Reconnecte-toi.");
      const deleting = action === "delete";
      const rows = await send(`/rest/v1/reports?id=eq.${encodeURIComponent(id)}&select=id`, {
        method: deleting ? "DELETE" : "PATCH",
        headers: { Prefer: "return=representation" },
        ...(deleting ? {} : { body: JSON.stringify({ approved: true }) })
      }, current.access_token);
      if (!rows.length) throw new Error("Message introuvable ou accès refusé.");
    }
  };
})();
})();
