// The filename remains a regular link for new tabs and non-scripted clients.
(() => {
  const table = document.querySelector("tbody");
  const selector = 'a[href$=".png"]';
  const flatRevision = new URL(document.currentScript.src).searchParams.get("flat");
  const dialog = document.createElement("dialog");
  dialog.id = "png-preview";
  dialog.setAttribute("aria-labelledby", "png-title");
  dialog.innerHTML = `
    <header>
      <span id="png-title"></span>
      <button type="button" aria-label="Close preview" title="Close (Esc)" autofocus>×</button>
    </header>
    <div class="png-stage">
      <img alt="" hidden>
      <div role="status"><span></span> <button type="button" hidden>Retry</button></div>
    </div>
    <footer>
      <div>
        <button type="button" id="png-prev" title="Previous image (←)">‹ Previous</button>
        <span id="png-position" aria-live="polite"></span>
        <button type="button" id="png-next" title="Next image (→)">Next ›</button>
      </div>
      <div>
        <a id="png-open" target="_blank" rel="noopener">Open original</a>
        <a id="png-save" aria-disabled="true">Download PNG</a>
      </div>
    </footer>`;
  document.body.append(dialog);
  const get = s => dialog.querySelector(s);
  const image = get("img");
  const status = get('[role="status"]');
  const save = get("#png-save");
  const prev = get("#png-prev");
  const next = get("#png-next");
  let links = [], index = 0, request, objectURL;
  const hashFor = link => "#preview=" + encodeURIComponent(link.textContent);

  function release() {
    request?.abort();
    image.hidden = true;
    image.removeAttribute("src");
    save.removeAttribute("href");
    save.setAttribute("aria-disabled", "true");
    if (objectURL) URL.revokeObjectURL(objectURL);
    objectURL = null;
  }

  async function show(i) {
    if (!links[i]) return;
    index = i;
    const link = links[i];
    const name = link.textContent;
    release();
    const controller = new AbortController();
    request = controller;
    get("#png-title").textContent = name;
    const source = new URL(link.href);
    if (flatRevision && source.pathname.includes("/png/EUI/")) {
      source.searchParams.set("flat", flatRevision);
    }
    get("#png-open").href = source.href;
    get("#png-position").textContent = (i + 1) + " / " + links.length;
    prev.disabled = i === 0;
    next.disabled = i === links.length - 1;
    status.hidden = false;
    get('[role="status"] span').textContent = "Loading image…";
    get('[role="status"] button').hidden = true;
    if (!dialog.open) dialog.showModal();
    if (location.hash !== hashFor(link)) history.replaceState(history.state, "", hashFor(link));
    try {
      const response = await fetch(source.href, {signal: controller.signal});
      if (!response.ok || response.headers.get("Content-Type")?.split(";")[0] !== "image/png") {
        throw new Error("Invalid image response");
      }
      const blob = await response.blob();
      if (controller.signal.aborted) return;
      objectURL = URL.createObjectURL(blob);
      image.alt = name;
      image.src = objectURL;
      await image.decode();
      if (controller.signal.aborted) return;
      save.href = objectURL;
      save.download = name;
      save.removeAttribute("aria-disabled");
      status.hidden = true;
      image.hidden = false;
    } catch {
      if (controller.signal.aborted) return;
      get('[role="status"] span').textContent = "Could not load this image.";
      get('[role="status"] button').hidden = false;
    }
  }

  function sync() {
    if (location.hash.startsWith("#preview=")) {
      // Resolve the fragment against the sorted listing, never as a remote URL.
      links = Array.from(table.querySelectorAll(selector));
      const i = links.findIndex(link => hashFor(link) === location.hash);
      if (i >= 0) return show(i);
    }
    if (dialog.open) dialog.close();
  }

  table.addEventListener("click", event => {
    const link = event.target.closest(selector);
    if (!link || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    history.pushState({preview: true}, "", hashFor(link));
    sync();
  });
  prev.onclick = () => show(index - 1);
  next.onclick = () => show(index + 1);
  get('[role="status"] button').onclick = () => show(index);
  get("header button").onclick = () => dialog.close();
  dialog.addEventListener("keydown", event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === "ArrowLeft") show(index - 1);
    if (event.key === "ArrowRight") show(index + 1);
  });
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right ||
        event.clientY < r.top || event.clientY > r.bottom) dialog.close();
  });
  dialog.addEventListener("close", () => {
    if (dialog.open) return;
    release();
    links = [];
    if (!location.hash.startsWith("#preview=")) return;
    if (history.state?.preview) history.back();
    else history.replaceState(null, "", location.pathname + location.search);
  });
  window.addEventListener("hashchange", sync);
  sync();
})();
