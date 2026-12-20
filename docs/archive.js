"use strict";

const byId = id => document.getElementById(id);
const descriptions = {
  AIA_synoptic: "EUV maps from AIA and FSI · 7 wavelengths",
  EM: "Emission measure · 4 temperature intervals",
  EUI: "Solar Orbiter FSI · Level 1 observations",
  Weighted_Temperature: "DEM-weighted temperature · MK",
};
const folderIcon = '<svg viewBox="0 0 26 22" aria-hidden="true"><path fill="#e99a23" d="M1 4Q1 2 3 2H10L13 5H23Q25 5 25 7V18H1Z"/><rect x="1" y="7" width="24" height="13" rx="2" fill="#ffc250"/></svg>';
const fileIcon = '<svg viewBox="0 0 20 24" aria-hidden="true"><path d="M3 2h9l5 5v15H3zM12 2v6h5M6 13h8M6 17h5"/></svg>';
const count = new Intl.NumberFormat("en-US");
const pageSize = 50;
let catalog, downloadBase, path = "", query = "", page = 0, sortBy = "name", direction = 1;
let selected = [];

function size(n) {
  return n >= 1e9 ? (n / 1e9).toFixed(2) + " GB" : (n / 1e6).toFixed(2) + " MB";
}
function summary(items) {
  const bytes = items.reduce((sum, f) => sum + f.bytes, 0);
  return { bytes, count: items.length };
}
function element(tag, text, className = "") {
  const el = document.createElement(tag);
  el.textContent = text;
  el.className = className;
  return el;
}
function notify(message) {
  byId("notice").textContent = message;
  byId("notice").hidden = !message;
}
function linkTo(target, title) {
  const link = element("a", title);
  link.href = "#/" + target;
  return link;
}
function breadcrumbs() {
  const trail = byId("path");
  trail.replaceChildren();
  let current = "";
  for (const name of ["Archive", ...(path ? path.split("/") : [])]) {
    if (name !== "Archive") {
      trail.append(element("span", "/"));
      current = current ? current + "/" + name : name;
    }
    trail.append(current === path ? element("strong", name) : linkTo(current, name));
  }
}
function folderRows() {
  const groups = new Map();
  for (const item of selected) {
    const name = item.folder.split("/")[path ? 1 : 0];
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(item);
  }
  return [...groups].map(([name, files]) => ({
    name, ...summary(files), folder: path ? path + "/" + name : name,
    desc: path === "EM" ? "Integrated emission measure" :
      path === "EUI" ? "FSI " + Number(name) + " Å observations" :
      path ? "Synoptic EUV · " + Number(name) + " Å" : descriptions[name],
  }));
}
function heading(key, title, className) {
  const th = element("th", "", className);
  if (!key) {
    th.textContent = title;
    return th;
  }
  const sorted = key === sortBy;
  const button = element("button", title + (sorted ? (direction > 0 ? " ↑" : " ↓") : ""));
  if (sorted) th.setAttribute("aria-sort", direction > 0 ? "ascending" : "descending");
  button.onclick = () => {
    direction = sorted ? -direction : 1;
    sortBy = key;
    page = 0;
    render();
  };
  th.append(button);
  return th;
}
function fileRow(item) {
  const row = element("tr", "", "file");
  const cell = element("td", "");
  const label = element(downloadBase ? "a" : "span", item.name, "label");
  if (downloadBase) label.href = downloadBase + "/" + item.key;
  label.insertAdjacentHTML("afterbegin", fileIcon);
  cell.append(label);
  const hashCell = element("td", "", "num digest");
  const button = element("button", item.digest.slice(0, 10) + "…", "checksum");
  button.title = "Copy SHA-256: " + item.digest;
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(item.digest);
      button.textContent = "Copied";
      setTimeout(() => { button.textContent = item.digest.slice(0, 10) + "…"; }, 1400);
    } catch {
      window.prompt("SHA-256", item.digest);
    }
  };
  hashCell.append(button);
  row.append(cell, element("td", item.folder, "desc"), element("td", size(item.bytes), "num"), hashCell);
  return row;
}
function folderRow(item) {
  const row = document.createElement("tr");
  const cell = element("td", "");
  const link = linkTo(item.folder, item.name + "/");
  link.className = "label";
  link.insertAdjacentHTML("afterbegin", folderIcon);
  cell.append(link);
  row.append(cell, element("td", item.desc, "desc"), element("td", count.format(item.count), "num"),
    element("td", size(item.bytes), "num"));
  return row;
}
function render() {
  selected = Object.entries(catalog)
    .filter(([folder]) => !path || folder === path || folder.startsWith(path + "/"))
    .flatMap(([,items]) => items)
    .filter(f => !query || f.key.toLowerCase().includes(query));
  const files = Boolean(query || Object.hasOwn(catalog, path));
  const items = files ? selected : folderRows();
  const head = document.createElement("tr");
  head.append(heading("name", "Name"), heading(null, files ? "Folder" : "Description", "desc"));
  if (!files) head.append(heading("count", "Files", "num"));
  head.append(heading("bytes", "Size", "num"));
  if (files) head.append(heading(null, "SHA-256", "num digest"));
  byId("columns").replaceChildren(head);
  const collator = new Intl.Collator("en", {numeric: true});
  items.sort((a,b) => direction * (sortBy === "name" ? collator.compare(a.name, b.name) : a[sortBy] - b[sortBy]));
  const first = page * pageSize;
  const last = Math.min(first + pageSize, items.length);
  byId("rows").replaceChildren(...items.slice(first, last).map(files ? fileRow : folderRow));
  byId("empty").hidden = items.length > 0;
  byId("manifest").disabled = !selected.length;
  byId("pagination").hidden = items.length <= pageSize;
  byId("range").textContent = (first+1) + "–" + last + " of " + count.format(items.length);
  byId("prev").disabled = page === 0;
  byId("next").disabled = last >= items.length;
}
function navigate() {
  const target = location.hash.slice(2);
  path = Object.hasOwn(catalog, target) || Object.hasOwn(descriptions, target) ? target : "";
  query = byId("search").value = "";
  page = 0;
  sortBy = "name";
  direction = 1;
  breadcrumbs();
  render();
}
function fileList() {
  const fields = downloadBase ? "path,bytes,sha256,url" : "path,bytes,sha256";
  const records = selected.map(f => {
    const info = [f.key, f.bytes, f.digest];
    if (downloadBase) info.push(downloadBase + "/" + f.key);
    return info.join(",");
  });
  const blob = new Blob([[fields, ...records].join("\r\n") + "\r\n"], {type:"text/csv"});
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = (path || "Solo_synoptic").replaceAll("/", "_") + "_files.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
async function readJson(name) {
  const response = await fetch(name, {cache:"no-cache"});
  if (!response.ok) throw Error(name);
  return response.json();
}
async function start() {
  const [data, config] = await Promise.all([readJson("catalog.json"), readJson("config.json")]);
  downloadBase = config.downloadBase;
  if (downloadBase && new URL(downloadBase).protocol !== "https:") throw Error("HTTPS required");
  if (!downloadBase) notify("Catalog preview · File lists are available. Public FITS downloads are pending.");
  catalog = {};
  for (const [folder, rows] of Object.entries(data)) {
    catalog[folder] = rows.map(([name, bytes, digest]) => ({name, folder, bytes, digest, key:folder + "/" + name}));
  }
  const all = Object.values(catalog).flat();
  const total = summary(all);
  const dates = all.map(f => f.name.match(/[0-9]{8}(?=T)/)[0]).sort();
  const month = d => new Date(Date.UTC(+d.slice(0,4), +d.slice(4,6)-1, 1))
    .toLocaleDateString("en-US", {month:"short",year:"numeric",timeZone:"UTC"});
  byId("stats").replaceChildren(...[count.format(total.count) + " FITS files", size(total.bytes),
    month(dates[0]) + " – " + month(dates.at(-1))].map(t => element("span", t)));
  const search = byId("search");
  search.disabled = false;
  search.oninput = () => {
    query = search.value.trim().toLowerCase().replace(/(\d{4})-(\d{2})-(\d{2})/g, "$1$2$3");
    page = 0;
    if (sortBy === "count") sortBy = "name";
    render();
  };
  byId("manifest").onclick = fileList;
  for (const [id, delta] of [["prev",-1],["next",1]]) {
    byId(id).onclick = () => {
      page += delta;
      render();
      byId("path").scrollIntoView({block:"start"});
    };
  }
  window.addEventListener("hashchange", navigate);
  navigate();
}
byId("guide").onclick = () => byId("guide-panel").showModal();
start().catch(() => {
  byId("stats").textContent = "Catalog unavailable";
  notify("Could not load the archive. Refresh to try again.");
});
