"use strict";

const form = document.querySelector("#report-form");
const status = document.querySelector("#report-status");
const schoolImage = document.querySelector("#school-image");
if (schoolImage) schoolImage.addEventListener("error", () => { schoolImage.hidden = true; });

form.addEventListener("submit", async event => {
  event.preventDefault();
  const issue = document.querySelector("#issue").value;
  if (!issue) return;
  const detail = document.querySelector("#detail").value.trim();
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  status.textContent = "Envoi en cours…";
  try {
    if (typeof cloud !== "undefined" && cloud) {
      await cloud.submit(issue, detail);
    } else {
      const response = await fetch("/api/reports", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category: issue, detail })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Envoi impossible.");
    }
    document.querySelector("#detail").value = "";
    status.textContent = "Message envoyé pour validation. Il n’est pas encore public.";
  } catch (error) {
    status.textContent = `Message non envoyé : ${error.message}. Vérifie que le serveur est configuré.`;
  } finally { button.disabled = false; }
});

async function loadReports() {
  const list = document.querySelector("#public-list"), output = document.querySelector("#public-status");
  output.textContent = "Chargement…";
  try {
    let data;
    if (typeof cloud !== "undefined" && cloud) {
      data = await cloud.reports();
    } else {
      const response = await fetch("/api/reports");
      data = await response.json();
      if (!response.ok) throw new Error(data.error || "Chargement impossible.");
    }
    list.replaceChildren();
    for (const report of data.reports) {
      const card = document.createElement("article");
      card.className = "public-report";
      const title = document.createElement("strong"), detail = document.createElement("p"), date = document.createElement("small");
      title.textContent = report.category;
      detail.textContent = report.detail;
      date.textContent = new Date(report.created_at).toLocaleDateString("fr-FR");
      card.append(title, detail, date);
      list.append(card);
    }
    output.textContent = data.reports.length ? `${data.reports.length} message(s) validé(s).` : "Aucun message validé pour le moment.";
  } catch (error) {
    list.replaceChildren();
    output.textContent = `Messages indisponibles : ${error.message}. Vérifie que le serveur est configuré.`;
  }
}
document.querySelector("#refresh-reports").addEventListener("click", loadReports);
loadReports();

document.querySelector("#share-site").addEventListener("click", async () => {
  const shareStatus = document.querySelector("#share-status");
  const fallback = document.querySelector("#share-fallback");
  const link = document.querySelector("#share-link");
  fallback.hidden = true;
  const url = new URL(location.href);
  if (!["http:", "https:"].includes(url.protocol) || url.hostname === "localhost" ||
      url.hostname.endsWith(".localhost") || url.hostname === "[::1]" ||
      /^127\./.test(url.hostname)) {
    shareStatus.textContent = "Ce site est en aperçu local : il faut d’abord le publier pour obtenir un lien partageable.";
    return;
  }
  url.search = "";
  url.hash = "";
  if (navigator.share) {
    try {
      await navigator.share({ title: "Le coin tranquille", url: url.href });
      shareStatus.textContent = "Menu de partage ouvert.";
      return;
    } catch (error) {
      if (error.name === "AbortError") {
        shareStatus.textContent = "Partage annulé.";
        return;
      }
    }
  }
  try {
    if (!navigator.clipboard?.writeText) throw new Error("Presse-papiers indisponible");
    await navigator.clipboard.writeText(url.href);
    shareStatus.textContent = "Lien copié : tu peux le partager.";
  } catch {
    link.value = url.href;
    fallback.hidden = false;
    link.focus();
    link.select();
    shareStatus.textContent = "Copie automatique indisponible : copie le lien ci-dessous.";
  }
});
});
