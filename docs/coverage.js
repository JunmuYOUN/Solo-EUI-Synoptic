// One time axis for the ROB L1 inventory, independent of the synoptic archive.
const root = document.querySelector("#fsi");
const $ = selector => root.querySelector(selector);
const canvas = $("canvas");
const modes = [...root.querySelectorAll(".modes button")];
const scale = $("select");
const picker = $("input");
const events = $("#events");
const tip = $("#hover");
const DAY = 86400000;
const keys = ["both", "174", "304"];
const release = "https://data.observatory.be/science/solo/eui/releases/202606_release_7.0/L1/";
const iso = t => new Date(t).toISOString().slice(0, 10);
const clock = t => new Date(t).toISOString().slice(11, 23);
const stamp = t => new Date(t).toISOString().replace(/[-:.Z]/g, "");
const delta = row => (Math.abs(row[1].t - row[0].t) / 1000) + " s";
const label = n => n.toLocaleString("en-US") + (mode ? (n === 1 ? " frame" : " frames") : (n === 1 ? " pair" : " pairs"));
let start, last, counts, day, rows = [], mode = 0, active = -1, open = false, revision = 0;
let pick, cached;
const count = t => counts[(t - start) / DAY][mode];

async function load(path) {
  const response = await fetch("coverage/" + path + ".json");
  if (!response.ok) throw new Error("Unavailable observation list");
  return response.json();
}

async function dayRows(date, channel) {
  const month = iso(date).slice(0, 7);
  if (cached?.month !== month) cached = {month, data: load(month)};
  let data;
  try { data = (await cached.data)[iso(date)]; }
  catch (error) { cached = null; throw error; }
  const frame = (w, [ms, v]) => ({w, t: date + ms, v});
  if (channel) return data[keys[channel]].map(item => [frame(keys[channel], item)]);
  return data.both.map(([i, t, v]) => [frame("174", data["174"][i]), frame("304", [t, v])]);
}

function draw() {
  const width = canvas.clientWidth;
  if (!width) return;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * ratio);
  canvas.height = 38 * ratio;
  const ctx = canvas.getContext("2d");
  ctx.scale(ratio, ratio);
  ctx.fillStyle = "#ebedef";
  ctx.fillRect(0, 2, width, 18);
  ctx.font = "12px Arial";
  let labelEdge = -1;
  function tick(x, text) {
    const left = Math.max(0, Math.min(width - ctx.measureText(text).width, x));
    if (left < labelEdge) return;
    ctx.fillStyle = "#777";
    ctx.fillRect(Math.min(width - 1, Math.round(x)), 20, 1, 4);
    ctx.fillStyle = "#555";
    ctx.fillText(text, left, 36);
    labelEdge = left + ctx.measureText(text).width + 6;
  }
  const color = ["#146c97", "#92701b", "#af4333"][mode];
  if (scale.value === "day") {
    const x = row => (row[0].t - day) / DAY * width;
    ctx.fillStyle = color;
    for (const row of rows) ctx.fillRect(Math.floor(x(row)), 2, 1.6, 18);
    if (active >= 0) {
      ctx.fillStyle = "#222";
      ctx.fillRect(Math.min(width - 2, Math.max(0, x(rows[active]) - 1)), 0, 3, 23);
    }
    for (let h = 0; h <= 24; h += width < 480 ? 6 : 3) tick(width * h / 24, h ? h + "h" : "00 UTC");
    pick = pos => {
      if (!rows.length) return null;
      let i = 0;
      for (let j = 1; j < rows.length; ++j) if (Math.abs(x(rows[j]) - pos) < Math.abs(x(rows[i]) - pos)) i = j;
      if (Math.abs(x(rows[i]) - pos) > 4) {
        const at = day + Math.floor(pos / width * (DAY - 1));
        return {text: clock(at).slice(0, 5) + " UTC · No observation here"};
      }
      const text = rows[i].map(f => clock(f.t)).join(" / ") + (mode ? " UTC" : " · " + delta(rows[i]));
      return {i, text};
    };
    return;
  }
  let lo = start, hi = last + DAY;
  const y = new Date(day).getUTCFullYear(), m = new Date(day).getUTCMonth();
  if (scale.value === "year") {
    lo = Math.max(lo, Date.UTC(y, 0));
    hi = Math.min(hi, Date.UTC(y + 1, 0));
  } else if (scale.value === "month") {
    lo = Math.max(lo, Date.UTC(y, m));
    hi = Math.min(hi, Date.UTC(y, m + 1));
  }
  // At mission scale several days can share one pixel. Make its densest
  // visible day clickable, and preserve true gaps at finer scales.
  const n = (hi - lo) / DAY;
  const bins = Math.min(n, width);
  const days = Array.from({length: bins}, (_, i) => lo + Math.ceil(i * n / bins) * DAY);
  for (let j = 0; j < n; ++j) {
    const i = Math.floor(j * bins / n), t = lo + j * DAY;
    if (count(t) > count(days[i])) days[i] = t;
  }
  ctx.fillStyle = color;
  days.forEach((t, i) => {
    const value = count(t);
    if (!value) return;
    ctx.globalAlpha = Math.min(1, 0.32 + Math.log1p(value) / 8);
    const gap = width / bins > 7 ? 1 : 0;
    ctx.fillRect(Math.floor(i * width / bins), 2, Math.floor((i + 1) * width / bins) - Math.floor(i * width / bins) - gap, 18);
  });
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#222";
  ctx.fillRect(Math.max(0, Math.min(width - 2, (day - lo + DAY/2) / (hi - lo) * width - 1)), 0, 2, 22);
  for (let t = lo; t < hi; t += DAY) {
    const date = new Date(t);
    const x = (t - lo) / (hi - lo) * width;
    if (scale.value === "all") {
      if (t === lo || iso(t).endsWith("01-01")) tick(x, String(date.getUTCFullYear()));
    } else if (scale.value === "year") {
      if (t === lo || date.getUTCDate() === 1) tick(x, date.toLocaleString("en", {month:"short", timeZone:"UTC"}));
    } else tick(x, String(date.getUTCDate()));
  }
  pick = pos => {
    const date = days[Math.min(bins - 1, Math.floor(pos * bins / width))];
    return {date, text: iso(date) + " UTC · " + label(count(date))};
  };
}

function fits(frame) {
  const link = document.createElement("a");
  const filename = "solo_L1_eui-fsi" + frame.w + "-image_" + stamp(frame.t) + "_V" + String(frame.v).padStart(2, "0") + ".fits";
  link.href = release + iso(frame.t).replaceAll("-", "/") + "/" + filename;
  link.textContent = (iso(frame.t) === iso(day) ? "" : iso(frame.t) + " ") + clock(frame.t);
  link.title = filename;
  return link;
}

function setActive(i) {
  events.querySelector("[aria-current]")?.removeAttribute("aria-current");
  active = i;
  if (active >= 0) {
    const el = events.children[i + 1];
    el.setAttribute("aria-current", "true");
    events.scrollTop += el.getBoundingClientRect().top - events.getBoundingClientRect().top - events.clientHeight / 2;
  }
  draw();
}

function list(target) {
  const message = iso(day) + " UTC · " + label(rows.length);
  $("#summary").textContent = message + (rows.length ? "" : " in this selection.");
  if (!rows.length) return;
  const head = document.createElement("div");
  const titles = mode ? [keys[mode] + " Å (UTC)", "Link"] : ["174 Å (UTC)", "304 Å (UTC)", "|Δt|", "Link"];
  for (const title of titles) {
    const text = document.createElement("span");
    text.textContent = title;
    head.append(text);
  }
  events.classList.toggle("single", !!mode);
  const fragment = document.createDocumentFragment();
  fragment.append(head);
  let selected = -1;
  rows.forEach((row, i) => {
    const entry = document.createElement("div");
    for (const f of row) entry.append(fits(f));
    if (!mode) {
      const diff = document.createElement("span");
      diff.textContent = delta(row);
      entry.append(diff);
    }
    const link = document.createElement("a");
    link.href = "#" + keys[mode] + "_" + row.map(f => stamp(f.t)).join("_");
    link.textContent = "#";
    link.title = "Permalink to " + row.map(f => clock(f.t)).join(" / ") + " UTC";
    entry.append(link);
    if (target && (link.hash === target || row.some(f => "#fsi" + f.w + "_" + stamp(f.t) === target))) {
      if (selected < 0 || (!mode && Math.abs(row[1].t - row[0].t) < Math.abs(rows[selected][1].t - rows[selected][0].t))) selected = i;
    }
    fragment.append(entry);
  });
  events.append(fragment);
  events.scrollTop = 0;
  setActive(selected);
}

// Only the daily counts are loaded at first. Changing days discards stale
// month requests so fast navigation never shows another day's timestamps.
async function render(target) {
  const id = ++revision;
  tip.hidden = true;
  picker.value = iso(day);
  $("#prev").disabled = day <= start;
  $("#next").disabled = day >= last;
  $("#times").textContent = label(count(day));
  $("#times").setAttribute("aria-expanded", String(open));
  $("#details").hidden = !open;
  $("#criterion").textContent = mode ? keys[mode] + " Å" : "Δt ≤ 60 s";
  modes.forEach((button, i) => button.setAttribute("aria-pressed", String(i === mode)));
  rows = [];
  active = -1;
  events.replaceChildren();
  draw();
  if (!open) return;
  $("#summary").textContent = "Loading " + iso(day) + " UTC…";
  try {
    const data = count(day) ? await dayRows(day, mode) : [];
    if (revision !== id) return;
    rows = data;
    list(target);
  } catch (error) {
    if (revision === id) $("#summary").textContent = "Unable to load the selected day. Please retry.";
    console.error(error);
  }
}

function selectDay(date, channel = mode, target = null) {
  day = date;
  mode = channel;
  open = true;
  scale.value = "day";
  const hash = target || "#" + keys[mode] + "_" + iso(day).replaceAll("-", "");
  history.replaceState(null, "", hash);
  render(hash);
}

async function fromLink() {
  const hash = location.hash;
  const match = /^#(both|174|304|fsi174|fsi304)_(\d{4})(\d\d)(\d\d)(T\d{9})?(_\d{8}T\d{9})?$/.exec(hash);
  if (!match) return reset();
  const [, name, y, m, d, time] = match;
  const date = Date.UTC(+y, +m - 1, +d);
  if (date < start || date > last || iso(date) !== y + "-" + m + "-" + d) return reset();
  if (!name.startsWith("fsi")) return selectDay(date, keys.indexOf(name), hash);
  if (!time) return selectDay(date, 0, hash);
  const id = ++revision;
  // An external FSI timestamp can name an unpaired observation, or a
  // 304 frame from a pair assigned to an adjacent 174 day.
  const dates = [date];
  if (name === "fsi304" && time.startsWith("T0000")) dates.push(date - DAY);
  if (name === "fsi304" && time.startsWith("T2359")) dates.push(date + DAY);
  for (const t of dates) {
    if (t < start || t > last) continue;
    const data = await dayRows(t, 0);
    if (revision !== id) return;
    if (data.some(row => row.some(f => "#fsi" + f.w + "_" + stamp(f.t) === hash))) return selectDay(t, 0, hash);
  }
  selectDay(date, keys.indexOf(name.slice(3)), hash);
}

function reset() {
  open = false;
  scale.value = "all";
  history.replaceState(null, "", location.pathname + location.search);
  render();
}

function point(e) {
  const rect = canvas.getBoundingClientRect();
  return pick?.(Math.max(0, Math.min(rect.width, e.clientX - rect.left)));
}
canvas.addEventListener("pointermove", e => {
  const item = point(e);
  if (!item) return;
  tip.textContent = item.text;
  tip.hidden = false;
  const x = e.clientX - canvas.getBoundingClientRect().left;
  tip.style.left = Math.max(0, Math.min(canvas.clientWidth - tip.offsetWidth, x - tip.offsetWidth / 2)) + "px";
});
canvas.addEventListener("pointerleave", () => { tip.hidden = true; });
canvas.addEventListener("click", e => {
  const item = point(e);
  if (!item) return;
  tip.hidden = true;
  if (item.date !== undefined) return selectDay(item.date);
  if (open && item.i !== undefined) {
    setActive(item.i);
    history.replaceState(null, "", events.children[item.i + 1].lastChild.hash);
  }
});
modes.forEach((button, i) => button.addEventListener("click", () => {
  if (i === mode) return;
  mode = i;
  if (open) history.replaceState(null, "", "#" + keys[mode] + "_" + iso(day).replaceAll("-", ""));
  render();
}));
picker.addEventListener("change", () => {
  if (picker.value && picker.validity.valid) selectDay(picker.valueAsNumber);
  else picker.value = iso(day);
});
$("#prev").onclick = () => selectDay(day - DAY);
$("#next").onclick = () => selectDay(day + DAY);
$("#times").onclick = () => open ? reset() : selectDay(day);
$("#close").onclick = reset;
scale.addEventListener("change", () => {
  if (scale.value === "day" && !open) selectDay(day);
  else draw();
});

try {
  const data = await load("days");
  counts = data.counts;
  start = Date.parse(data.start);
  day = last = start + (counts.length - 1) * DAY;
  picker.min = iso(start);
  picker.max = iso(last);
  root.hidden = false;
  new ResizeObserver(() => {
    if (active >= 0) setActive(active);
    else draw();
  }).observe(canvas);
  window.addEventListener("hashchange", fromLink);
  render();
  if (location.hash) await fromLink();
} catch (error) {
  console.error(error);
  root.hidden = false;
  root.textContent = "FSI L1 timeline unavailable. Reload to retry.";
}
