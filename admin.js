"use strict";
const login = document.querySelector("#admin-login");
const panel = document.querySelector("#admin-panel");
const adminStatus = document.querySelector("#admin-status");
const list = document.querySelector("#admin-list");
const emailField = document.querySelector("#admin-email-field");
const emailInput = document.querySelector("#admin-email");
if (typeof cloud !== "undefined" && cloud) {
  emailField.hidden = false;
  emailInput.required = true;
}

async function request(path, data) {
  if (typeof cloud !== "undefined" && cloud) {
    if (path === "/api/admin/session") return { user: cloud.user() };
    if (path === "/api/admin/reports") return cloud.reports(true);
    if (path === "/api/admin/login") return cloud.login(data.username, data.email, data.password);
    if (path === "/api/admin/logout") return cloud.logout();
    if (path === "/api/admin/approve") return cloud.moderate("approve", data.id);
    if (path === "/api/admin/delete") return cloud.moderate("delete", data.id);
    throw new Error("Opération inconnue.");
  }
  const response = await fetch(path, data ? {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data)
  } : undefined);
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Opération impossible.");
  return result;
}

async function refresh() {
  const { reports } = await request("/api/admin/reports");
  list.replaceChildren();
  for (const report of reports) {
    const card = document.createElement("article");
    card.className = "public-report";
    const title = document.createElement("strong"), body = document.createElement("p"), info = document.createElement("small");
    title.textContent = report.category;
    body.textContent = report.detail;
    info.textContent = `${new Date(report.created_at).toLocaleString("fr-FR")} · ${report.approved ? "Publié" : "En attente"}`;
    card.append(title, body, info);
    if (!report.approved) {
      const approve = document.createElement("button");
      approve.className = "copy-button";
      approve.textContent = "Valider et publier";
      approve.addEventListener("click", () => act("/api/admin/approve", report.id));
      card.append(approve);
    }
    const remove = document.createElement("button");
    remove.className = "copy-button";
    remove.textContent = "Supprimer";
    remove.addEventListener("click", () => {
      if (confirm("Supprimer définitivement ce message ?")) act("/api/admin/delete", report.id);
    });
    card.append(remove);
    list.append(card);
  }
  adminStatus.textContent = reports.length ? `${reports.length} message(s).` : "Aucun message pour le moment.";
}

async function act(path, id) {
  try { await request(path, { id }); await refresh(); }
  catch (error) { adminStatus.textContent = `Opération impossible : ${error.message}`; }
}

async function session() {
  const { user } = await request("/api/admin/session");
  login.hidden = Boolean(user);
  panel.hidden = !user;
  document.querySelector("#admin-name").textContent = user ? `Connecté : ${user}` : "";
  if (user) await refresh();
}

login.addEventListener("submit", async event => {
  event.preventDefault();
  const button = login.querySelector("button");
  button.disabled = true;
  try {
    await request("/api/admin/login", { username: document.querySelector("#username").value.trim(), email: emailInput.value.trim(), password: document.querySelector("#password").value });
    document.querySelector("#password").value = "";
    await session();
  } catch (error) { adminStatus.textContent = `Connexion impossible : ${error.message}`; }
  finally { button.disabled = false; }
});
document.querySelector("#admin-refresh").addEventListener("click", () => refresh().catch(error => { adminStatus.textContent = error.message; }));
document.querySelector("#admin-logout").addEventListener("click", async () => {
  try { await request("/api/admin/logout", {}); list.replaceChildren(); await session(); adminStatus.textContent = "Déconnecté."; }
  catch (error) { adminStatus.textContent = error.message; }
});
session().catch(() => { adminStatus.textContent = "Serveur indisponible : configure d’abord l’aperçu local."; });
session().catch(() => { adminStatus.textContent = "Serveur indisponible : configure d’abord l’aperçu local."; });
