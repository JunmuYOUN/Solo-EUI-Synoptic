// The ROB L1 inventory is independent of the synoptic archive.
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
let pick, cached, currentTransition, mounted = false;
const motionOff = matchMedia("(prefers-reduced-motion: reduce)");

// Keep the current view usable while the next one loads. Only the DOM commit
// belongs inside a transition, never an HTTP request.
function swap(kind, change, tile) {
  const html = document.documentElement;
  const version = revision;
  const commit = () => { if (revision === version) change(); };
  if (!mounted || motionOff.matches || document.hidden) {
    currentTransition?.skipTransition();
    return commit();
  }
  if (!document.startViewTransition) {
    commit();
    $("#overview").animate?.([{opacity: .65}, {opacity: 1}], {duration: 170});
    return;
  }
  if (tile) {
    const box = $("#overview").getBoundingClientRect();
    const hit = tile.getBoundingClientRect();
    if (box.width && box.height && hit.width) {
      html.style.setProperty("--fsi-pivot",
        100 * (hit.x + hit.width / 2 - box.x) / box.width + "% " +
        100 * (hit.y + hit.height / 2 - box.y) / box.height + "%");
    }
  }
  html.dataset.motion = kind;
  const next = document.startViewTransition(commit);
  currentTransition = next;
  next.ready.catch(() => {}); // Rapid navigation can supersede the snapshot.
  next.finished.finally(() => {
    if (currentTransition === next) {
      currentTransition = null;
      delete html.dataset.motion;
    }
  });
}
const count = t => counts[(t - start) / DAY][mode];

const periods = new Map();
const months = $("#months");
const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const bands = [0, 1, 100, 1000, 3000, 6000];
const number = n => n.toLocaleString("en-US");
const colors = ["#096597", "#80590a", "#a13f2e"];
let drawnMode = -1;

// Aggregate the original daily counts, never the downsampled screen pixels.
// Missing calendar months outside release coverage stay blank.
function collectPeriods() {
  for (let t = start; t <= last; t += DAY) {
    const date = iso(t);
    for (const key of ["all", date.slice(0, 4), date.slice(0, 7)]) {
      if (!periods.has(key)) {
        periods.set(key, {start: t, days: 0, channels: keys.map(() => ({total: 0, days: 0, first: null}))});
      }
      const period = periods.get(key);
      period.days++;
      counts[(t - start) / DAY].forEach((value, i) => {
        if (!value) return;
        const stat = period.channels[i];
        stat.total += value;
        stat.days++;
        stat.first ??= t;
      });
    }
  }
  legend($("#key"), bands);
  legend($("#day-key"), dayBands);
}

function legend(container, levels) {
  levels.forEach((limit, index) => {
    const next = levels[index + 1];
    const title = next === undefined ? number(limit) + "+" :
      limit === 0 ? "0" : number(limit) + "–" + number(next - 1);
    const entry = document.createElement("span");
    const swatch = document.createElement("i");
    swatch.dataset.band = index;
    entry.append(swatch, title);
    container.append(entry);
  });
}

function describe(key) {
  const period = periods.get(key);
  const stat = period.channels[mode];
  const when = key === "all" ? "" : key + " · ";
  return when + label(stat.total) + " · " + number(stat.days) + " / " + number(period.days) + " days";
}

function periodButton(key, isYear) {
  const button = document.createElement("button");
  const stat = periods.get(key).channels[mode];
  button.className = isYear ? "year" : "amount";
  button.dataset.period = key;
  button.setAttribute("aria-label", describe(key));
  if (!isYear) button.dataset.band = bands.filter(n => n <= stat.total).length - 1;
  button.textContent = isYear ? key : number(stat.total);
  button.onclick = () => selectPeriod(key);
  return button;
}

function showGrid() {
  if (drawnMode !== mode) {
    drawnMode = mode;
    root.style.setProperty("--tone", colors[mode]);
    const headings = document.createElement("div");
    headings.className = "names";
    for (const title of ["UTC", ...monthNames, "Total"]) {
      const node = document.createElement("span");
      node.textContent = title;
      headings.append(node);
    }
    months.replaceChildren(headings);
    const years = [...periods.keys()].filter(key => key.length === 4);
    months.style.setProperty("--years", years.length);
    for (const year of years) {
      const row = document.createElement("div");
      row.append(periodButton(year, true));
      for (let m = 1; m <= 12; ++m) {
        const key = year + "-" + String(m).padStart(2, "0");
        row.append(periods.has(key) ? periodButton(key, false) : document.createElement("span"));
      }
      const total = document.createElement("span");
      total.className = "total";
      total.textContent = number(periods.get(year).channels[mode].total);
      row.append(total);
      months.append(row);
    }
  }
  months.querySelector("[aria-current]")?.removeAttribute("aria-current");
  const key = iso(day).slice(0, scale.value === "year" ? 4 : 7);
  if (scale.value !== "all") months.querySelector('[data-period="' + key + '"]').setAttribute("aria-current", "true");
  periodInfo();
  showDays();
}

function periodInfo(button = months.querySelector("[aria-current]")) {
  $("#period-info").textContent = button ? describe(button.dataset.period) : "Select a year or month to zoom in";
}

months.addEventListener("pointerover", e => periodInfo(e.target.closest("button") || undefined));
months.addEventListener("pointerleave", () => periodInfo());
months.addEventListener("focusin", e => periodInfo(e.target));
months.addEventListener("focusout", () => periodInfo());

const dayBands = [0, 1, 6, 48, 120, 240];
const hourBands = [0, 1, 3, 6, 10, 20];
const two = n => String(n).padStart(2, "0");
const utcHour = row => new Date(row[0].t).getUTCHours();
let hour = null;

function tile(name, total, limits, title, action, wholeCell = false) {
  const button = document.createElement("button");
  const heading = document.createElement("span");
  const value = document.createElement("span");
  heading.textContent = name;
  if (total === null) {
    button.disabled = true;
    title += " · Outside release";
  } else {
    const colored = wholeCell ? button : value;
    colored.dataset.band = limits.filter(min => min <= total).length - 1;
    value.textContent = number(total);
    title += " · " + label(total);
    button.onclick = action;
  }
  button.title = title;
  button.setAttribute("aria-label", title);
  button.append(heading, value);
  return button;
}

function showDays() {
  const calendar = open || scale.value === "month";
  $("#month-panel").hidden = calendar;
  $("#day-panel").hidden = !calendar;
  $("#scope").textContent = calendar ? "Daily totals" : "Monthly totals";
  const key = iso(day).slice(0, 7);
  const period = periods.get(calendar ? key : "all");
  const stat = period.channels[mode];
  $("#mission").textContent = label(stat.total) + " · " + number(stat.days) + " / " + number(period.days) + " days";
  $("#span-dates").textContent = iso(period.start) + " – " + iso(period.start + (period.days - 1) * DAY) + " UTC";
  if (!calendar) return;
  const first = Date.parse(key + "-01");
  const date = new Date(first);
  const length = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  const grid = $("#days");
  $("#day-title").textContent = date.toLocaleString("en-US", {month:"long", year:"numeric", timeZone:"UTC"});
  $("#day-unit").textContent = (mode ? "Frames" : "Pairs") + " / day (UTC)";
  $("#prev-month").disabled = first <= start;
  $("#next-month").disabled = first + length * DAY > last;
  if (grid.dataset.month !== key || grid.dataset.channel !== keys[mode]) {
    grid.dataset.month = key;
    grid.dataset.channel = keys[mode];
    const tiles = [];
    for (const name of ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]) {
      const heading = document.createElement("span");
      heading.textContent = name;
      tiles.push(heading);
    }
    for (let d = 1; d <= length; ++d) {
      const t = first + DAY * (d - 1);
      const n = t < start || t > last ? null : count(t);
      const cell = tile(String(d), n, dayBands, iso(t) + " UTC", () => {
        selectDay(t);
        if ($("#axis").getBoundingClientRect().top < 0) {
          root.scrollIntoView({block: "start", behavior: motionOff.matches ? "instant" : "smooth"});
        }
      }, true);
      if (d === 1) cell.style.gridColumnStart = date.getUTCDay() + 1;
      cell.dataset.date = iso(t);
      tiles.push(cell);
    }
    grid.replaceChildren(...tiles);
  }
  grid.querySelector("[aria-current]")?.removeAttribute("aria-current");
  if (open) grid.querySelector('[data-date="' + iso(day) + '"]').setAttribute("aria-current", "date");
  dateInfo();
}

function dateInfo(button) {
  const selected = $("#days [aria-current]");
  $("#date-info").textContent = selected?.title || button?.title || "Select a day for hourly counts";
}

$("#days").addEventListener("pointerover", e => dateInfo(e.target.closest("button") || undefined));
$("#days").addEventListener("pointerleave", () => dateInfo());
$("#days").addEventListener("focusin", e => dateInfo(e.target));
$("#days").addEventListener("focusout", () => dateInfo());

function changeMonth(offset) {
  const d = new Date(day);
  const month = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + offset, 1);
  const key = iso(month).slice(0, 7);
  if (periods.has(key)) selectPeriod(key);
}

function showHours() {
  // The first frame is 174 in Both mode, including pairs crossing UTC midnight.
  const histogram = Array(24).fill(0);
  for (const row of rows) ++histogram[utcHour(row)];
  const unit = mode ? "Frames per hour (UTC)" : "Pairs per hour (174 Å UTC)";
  $("#hour-title").textContent = iso(day) + " · " + unit + " · " + label(rows.length);
  $("#hours").replaceChildren(...histogram.map((n, h) => {
    const cell = tile(two(h), n, hourBands, two(h) + ":00–" + two(h) + ":59 UTC",
      () => selectHour(hour === h ? null : h));
    cell.dataset.hour = two(h);
    return cell;
  }));
  $("#hour-panel").hidden = false;
}

function dayHash(h, date = day, channel = mode) {
  return "#" + keys[channel] + "_" + iso(date).replaceAll("-", "") + (h === null ? "" : "T" + two(h));
}

function selectHour(h) {
  ++revision;
  root.removeAttribute("aria-busy");
  swap("hour", () => {
    setHour(h);
    history.replaceState(null, "", dayHash(h));
    setActive(-1);
  });
}

function setHour(h) {
  hour = h;
  const filtered = hour !== null;
  $("#hours").querySelector("[aria-current]")?.removeAttribute("aria-current");
  if (filtered) $("#hours").children[h].setAttribute("aria-current", "true");
  $("#all-hours").hidden = !filtered;
  $("#details").classList.toggle("filtered", filtered);
  let visible = 0;
  rows.forEach((row, i) => {
    const show = !filtered || utcHour(row) === h;
    events.children[i + 1].hidden = !show;
    if (show) ++visible;
  });
  events.hidden = !visible;
  events.scrollTop = 0;
  const range = filtered ? " " + two(h) + ":00–" + two(h) + ":59" : "";
  $("#summary").textContent = iso(day) + range + " UTC · " + label(visible) + (visible ? "" : " in this selection.");
}
function selectPeriod(key, channel = mode) {
  const period = periods.get(key);
  const date = iso(day).startsWith(key) && counts[(day - start) / DAY][channel]
    ? day : period.channels[channel].first ?? period.start;
  if (key.length === 7 && period.channels[channel].total) {
    // A failed prefetch will be retried when the user selects a day.
    monthRecords(key).catch(() => {});
  }
  render({date, channel, zoom: key.length === 4 ? "year" : "month",
    target: "#" + keys[channel] + "_" + key.replace("-", "")});
}
async function load(path) {
  const response = await fetch("coverage/" + path + ".json");
  if (!response.ok) throw new Error("Unavailable observation list");
  return response.json();
}

function monthRecords(month) {
  if (cached?.month !== month) {
    const data = load(month).catch(error => {
      if (cached?.data === data) cached = null;
      throw error;
    });
    cached = {month, data};
  }
  return cached.data;
}

async function dayRows(date, channel) {
  const data = (await monthRecords(iso(date).slice(0, 7)))[iso(date)];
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
  const color = colors[mode];
  if (scale.value === "day") {
    const x = row => (row[0].t - day) / DAY * width;
    if (hour !== null) {
      ctx.fillStyle = "#ffe4a0";
      ctx.fillRect(hour * width / 24, 2, width / 24, 18);
    }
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

function setActive(i, smooth = false) {
  events.querySelector("[aria-current]")?.removeAttribute("aria-current");
  active = i;
  if (active >= 0) {
    const el = events.children[i + 1];
    el.setAttribute("aria-current", "true");
    events.scrollBy({
      top: el.getBoundingClientRect().top - events.getBoundingClientRect().top - events.clientHeight / 2,
      behavior: smooth && !motionOff.matches ? "smooth" : "instant"
    });
  }
  draw();
}

function list(target) {
  if (!rows.length) return -1;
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
  return selected;
}

function paint(target, requestedHour, data) {
  hour = null;
  $("#hour-panel").hidden = !open || !data;
  if (!open || !data) $("#details").classList.remove("filtered");
  tip.hidden = true;
  picker.value = iso(day);
  $("#prev").disabled = day <= start;
  $("#next").disabled = day >= last;
  $("#times").textContent = label(count(day));
  $("#times").setAttribute("aria-expanded", String(open));
  $("#details").hidden = !open;
  $("#criterion").textContent = mode ? keys[mode] + " Å" : "Δt ≤ 60 s";
  modes.forEach((button, i) => button.setAttribute("aria-pressed", String(i === mode)));
  showGrid();
  rows = data || [];
  active = -1;
  events.replaceChildren();
  if (!open || !data) {
    if (!data) $("#summary").textContent = "Unable to load the selected day. Please retry.";
    draw();
    return;
  }
  const selected = list(target);
  showHours();
  setHour(requestedHour);
  setActive(selected);
}

async function render({date = day, channel = mode, zoom = "all", target = "", requestedHour = null, restoreFocus = false} = {}) {
  const id = ++revision;
  const key = iso(date).slice(0, 7);
  const calendar = zoom === "month" || zoom === "day";
  const wasCalendar = !$("#day-panel").hidden;
  let kind = "update";
  if (calendar !== wasCalendar) kind = calendar ? "enter" : "leave";
  else if (calendar && key !== iso(day).slice(0, 7)) kind = date > day ? "next" : "prev";
  const tile = kind === "enter" ? months.querySelector('[data-period="' + key + '"]') : null;
  let data = [];
  if (zoom === "day" && counts[(date - start) / DAY][channel]) {
    root.setAttribute("aria-busy", "true");
    try {
      data = await dayRows(date, channel);
    } catch (error) {
      data = null;
      console.error(error);
    }
  }
  if (id !== revision) return;
  root.removeAttribute("aria-busy");
  swap(kind, () => {
    day = date;
    mode = channel;
    open = zoom === "day";
    scale.value = zoom;
    if (zoom === "month" || zoom === "year") $("#overview").open = true;
    history.replaceState(null, "", target || location.pathname + location.search);
    paint(target, requestedHour, data);
    if (restoreFocus) months.querySelector('[data-period="' + key + '"]').focus({preventScroll:true});
  }, tile);
}

function selectDay(date, channel = mode, target = null, requestedHour = null) {
  const hash = target || dayHash(requestedHour, date, channel);
  return render({date, channel, zoom: "day", target: hash, requestedHour});
}

async function fromLink() {
  const hash = location.hash;
  const period = /^#(both|174|304)_(\d{4})(\d{2})?$/.exec(hash);
  if (period) {
    const key = period[2] + (period[3] ? "-" + period[3] : "");
    if (periods.has(key)) return selectPeriod(key, keys.indexOf(period[1]));
  }
  const match = /^#(both|174|304|fsi174|fsi304)_(\d{4})(\d\d)(\d\d)(T(?:\d{9}|[01]\d|2[0-3]))?(_\d{8}T\d{9})?$/.exec(hash);
  if (!match) return reset();
  const [, name, y, m, d, time] = match;
  const date = Date.UTC(+y, +m - 1, +d);
  if (date < start || date > last || iso(date) !== y + "-" + m + "-" + d) return reset();
  if (!name.startsWith("fsi")) return selectDay(date, keys.indexOf(name), hash, time?.length === 3 ? Number(time.slice(1)) : null);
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
  return render();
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
    if (hour !== null && utcHour(rows[item.i]) !== hour) setHour(null);
    setActive(item.i, true);
    history.replaceState(null, "", events.children[item.i + 1].lastChild.hash);
  }
});
modes.forEach((button, i) => button.addEventListener("click", () => {
  if (i === mode) return;
  if (!open && scale.value !== "all") return selectPeriod(iso(day).slice(0, scale.value === "year" ? 4 : 7), i);
  if (open) return selectDay(day, i, null, hour);
  render({channel: i});
}));
picker.addEventListener("change", () => {
  if (picker.value && picker.validity.valid) selectDay(picker.valueAsNumber);
  else picker.value = iso(day);
});
$("#prev").onclick = () => selectDay(day - DAY);
$("#next").onclick = () => selectDay(day + DAY);
$("#times").onclick = () => open ? selectPeriod(iso(day).slice(0, 7)) : selectDay(day);
$("#close").onclick = () => selectPeriod(iso(day).slice(0, 7));
$("#prev-month").onclick = () => changeMonth(-1);
$("#next-month").onclick = () => changeMonth(1);
$("#overview summary").addEventListener("click", event => {
  event.preventDefault();
  const panel = $("#overview");
  swap("fold", () => { panel.open = !panel.open; });
});
$("#all-months").onclick = () => render({restoreFocus: true});
$("#all-hours").onclick = () => selectHour(null);
scale.addEventListener("change", () => {
  if (scale.value === "day") selectDay(day);
  else if (scale.value === "all") reset();
  else selectPeriod(iso(day).slice(0, scale.value === "year" ? 4 : 7));
});

try {
  const data = await load("days");
  counts = data.counts;
  start = Date.parse(data.start);
  day = last = start + (counts.length - 1) * DAY;
  collectPeriods();
  picker.min = iso(start);
  picker.max = iso(last);
  root.hidden = false;
  new ResizeObserver(() => {
    if (active >= 0) setActive(active);
    else draw();
  }).observe(canvas);
  window.addEventListener("hashchange", fromLink);
  if (location.hash) await fromLink();
  else await render();
  mounted = true;
  // Use the calendar transition for an ordinary home click on this page.
  // The link still works without scripts, in new tabs and in subdirectories.
  document.querySelector("#home")?.addEventListener("click", event => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    $("#overview").open = true;
    render({date: last, channel: 0, target: event.currentTarget.pathname});
  });
} catch (error) {
  console.error(error);
  root.hidden = false;
  root.textContent = "FSI L1 timeline unavailable. Reload to retry.";
}
