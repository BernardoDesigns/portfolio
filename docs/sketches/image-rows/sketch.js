// Sketch only. Draws three ways to replace and remove an image, in every block's settings menu.
// The menus' shell, rows, fields and glyphs are the editor's own markup and stylesheet (site.css).

const GRIP =
  '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 7h.01M15 7h.01M9 12h.01M15 12h.01M9 17h.01M15 17h.01"></path></svg>';
const CROSS =
  '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"></path></svg>';
const ACCEPT = "image/jpeg,image/png,image/webp,image/avif,image/gif";
const PICS = ["#8d8a80", "#b9b5a8", "#6f6c64", "#a39f93", "#57554f"];

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// The fields each menu keeps under its images: the editor's own, unchanged.
const REST = {
  image:
    '<label>Link<input inputmode="url" placeholder="https://example.com or /work/a-study" type="text" value=""></label>',
  slides: "",
  pair:
    '<label>Before label<input placeholder="Before" type="text" value="Before"></label><label>After label<input placeholder="After" type="text" value="After"></label><label>Slider starts at (%)<input min="0" max="100" type="number" value="50"></label>',
  embed: '<label>Title<input type="text" value="Ask the map"></label>',
};
const FIRST = {
  embed: '<label>Link<input inputmode="url" type="text" value="https://www.figma.com/make/…"></label>',
};

function start() {
  return [
    { id: "image", title: "Image block · Settings", list: false, items: [{ name: "casetext-laptops.png", size: "2560 × 543" }] },
    {
      id: "slides",
      title: "Slide show block · Settings",
      list: true,
      items: [
        { name: "01-first-directions--board-formed.png", size: "2400 × 1500" },
        { name: "01-first-directions--drawing-set.png", size: "2400 × 1500" },
        { name: "01-first-directions--proof-sheet.png", size: "2400 × 1500" },
      ],
    },
    {
      id: "pair",
      title: "Before / after block · Settings",
      list: false,
      order: true,
      items: [
        { role: "Before", name: "2-old-bundle-page.png", size: "2500 × 1745" },
        { role: "After", name: "4-humble-home.png", size: "1200 × 1350" },
      ],
    },
    { id: "embed", title: "Embed block · Settings", list: false, items: [{ role: "Poster", name: "ask-the-map-poster.png", size: "1920 × 1080" }] },
    {
      id: "hard",
      rest: "pair",
      title: "Before / after block · Settings",
      note: "Hardest stop: one side removed",
      list: false,
      order: true,
      items: [
        { role: "Before", name: "2-old-bundle-page.png", size: "2500 × 1745" },
        { role: "After", name: "", size: "" },
      ],
    },
  ].map((b) => ({ ...b, open: -1, on: 0, items: b.items.map((it, i) => ({ ...it, pic: PICS[i % PICS.length] })) }));
}

let blocks = start();
let option = "1";

const label = (it) => (it.role ? `${it.role} · ` : "") + (it.name || "No image");
const what = (it, i) => it.role || `image ${i + 1}`;
const pick = (b, i, words) =>
  `<label class="sk-act"><span class="editor-file-action">${words}</span><input type="file" accept="${ACCEPT}" data-replace="${b.id}:${i}" aria-label="${words}: ${esc(what(b.items[i], i))}"></label>`;
const cross = (b, i) =>
  `<button type="button" class="sk-x" data-remove="${b.id}:${i}" aria-label="Remove ${esc(b.items[i].name)}">${CROSS}</button>`;
const grip = (b, i) =>
  b.list || b.order
    ? `<button type="button" class="editor-slide-grip" aria-label="Move ${esc(what(b.items[i], i))}">${GRIP}</button>`
    : "";
const alt = (it, i) =>
  it.name
    ? `<input aria-label="Alt text for ${esc(what(it, i))} (optional)" placeholder="Alt text (optional): what the image shows" type="text" value="">`
    : "";
const asks = (b) =>
  b.items.some((it) => !it.name) ? '<p role="status">Publish asks for this image.</p>' : "";
const more = (b) =>
  b.list
    ? `<div class="editor-field editor-file"><span>Images</span><div class="editor-file-row"><span class="editor-file-action">${b.items.length ? "Add images" : "Choose images"}</span><span class="editor-file-name">${b.items.length} of 12</span><input multiple accept="${ACCEPT}" data-add="${b.id}" type="file" aria-label="Add images"></div><p role="status">${b.items.length < 2 ? "Publish asks for at least 2. You can also drop images on the block." : "Type each caption on the page, under its image."}</p></div>`
    : "";

// 1. One row, everything on it.
function rows1(b) {
  const plain = b.list || b.order ? "" : " data-plain";
  const lis = b.items
    .map((it, i) => {
      const tail = it.name ? pick(b, i, "Replace") + cross(b, i) : pick(b, i, "Choose file") + "<span></span>";
      return `<li class="${it.name ? "" : "sk-empty"}"><div class="editor-slide-row sk-row-1"${plain}>${grip(b, i)}<span class="editor-file-name">${esc(label(it))}</span>${tail}</div>${alt(it, i)}</li>`;
    })
    .join("");
  return `<ol class="editor-slides" aria-label="Images">${lis}</ol>${asks(b)}${more(b)}`;
}

// 2. The row opens.
function rows2(b) {
  const plain = b.list || b.order ? "" : " data-plain";
  const lis = b.items
    .map((it, i) => {
      if (!it.name) {
        return `<li class="sk-empty"><div class="editor-slide-row sk-row-1"${plain}>${grip(b, i)}<span class="editor-file-name">${esc(label(it))}</span>${pick(b, i, "Choose file")}<span></span></div></li>`;
      }
      const open = b.open === i;
      const drawer = open
        ? `<div class="sk-drawer"><div class="editor-field editor-file"><div class="editor-file-row"><span class="editor-file-action">Replace file</span><span class="editor-file-name">${esc(it.size)}</span><input type="file" accept="${ACCEPT}" data-replace="${b.id}:${i}" aria-label="Replace file"></div></div>${alt(it, i)}</div>`
        : "";
      return `<li><div class="editor-slide-row sk-row-2"${plain}>${grip(b, i)}<span class="sk-thumb" style="--sk-pic:${it.pic}"></span><button type="button" class="sk-open" data-open="${b.id}:${i}" aria-expanded="${open}"><span class="editor-file-name">${esc(label(it))}</span></button>${cross(b, i)}</div>${drawer}</li>`;
    })
    .join("");
  return `<ol class="editor-slides" aria-label="Images">${lis}</ol>${asks(b)}${more(b)}`;
}

// 3. Pictures first.
function rows3(b) {
  const on = Math.min(b.on, b.items.length - 1);
  const tiles = b.items
    .map((it, i) => {
      if (!it.name) {
        return `<li class="sk-tile sk-tile-empty"><label class="sk-tile-pic" style="display:grid;place-items:center;position:relative"><span class="editor-file-action">Choose file</span><input type="file" accept="${ACCEPT}" data-replace="${b.id}:${i}" style="position:absolute;inset:0;opacity:0" aria-label="Choose file: ${esc(what(it, i))}"></label><div class="sk-tile-foot"><span class="editor-file-name">${esc(label(it))}</span></div></li>`;
      }
      return `<li class="sk-tile"${i === on ? " data-on" : ""}><button type="button" class="sk-tile-pic" style="--sk-pic:${it.pic}" data-on="${b.id}:${i}" aria-pressed="${i === on}" aria-label="${esc(label(it))}"></button><div class="sk-tile-foot"><span class="editor-file-name">${esc(it.role || (b.list ? String(i + 1) : "Image"))}</span>${cross(b, i)}</div></li>`;
    })
    .join("");
  const add =
    b.list && b.items.length < 12
      ? `<li class="sk-tile sk-tile-empty"><label class="sk-tile-pic" style="display:grid;place-items:center;position:relative"><span class="editor-file-action">Add</span><input type="file" multiple accept="${ACCEPT}" data-add="${b.id}" style="position:absolute;inset:0;opacity:0" aria-label="Add images"></label><div class="sk-tile-foot"><span class="editor-file-name">${b.items.length} of 12</span></div></li>`
      : "";
  const it = b.items[on];
  const chosen =
    it && it.name
      ? `<div class="editor-field editor-file"><span>${esc(it.role ? `${it.role} image` : b.list ? `Image ${on + 1}` : "Image")}</span><div class="editor-file-row"><span class="editor-file-action">Replace file</span><span class="editor-file-name">${esc(it.name)}</span><input type="file" accept="${ACCEPT}" data-replace="${b.id}:${on}" aria-label="Replace file"></div><p role="status">${esc(it.size)}</p></div>${alt(it, on)}`
      : "";
  const count = b.items.length + (add ? 1 : 0);
  return `<ol class="sk-tiles" data-count="${Math.min(count, 3)}" aria-label="Images">${tiles}${add}</ol>${chosen}${asks(b)}`;
}

const DRAW = { 1: rows1, 2: rows2, 3: rows3 };

function draw() {
  const sheet = document.getElementById("sheet");
  const today = document.getElementById("today");
  const showToday = option === "today";
  today.hidden = !showToday;
  sheet.hidden = showToday;
  for (const note of document.querySelectorAll("[data-for]")) note.hidden = note.dataset.for !== option;
  if (showToday) return;
  sheet.innerHTML = blocks
    .map((b) => {
      const kind = b.rest || b.id;
      return `<section class="sk-frame"><h3>${esc(b.note || b.title.replace(" · Settings", ""))}</h3><div role="group" aria-label="${esc(b.title)}" class="editor-surface editor-layer editor-popover"><h2>${esc(b.title)}</h2>${FIRST[kind] || ""}${DRAW[option](b)}${REST[kind]}</div></section>`;
    })
    .join("");
}

const find = (key) => {
  const [id, i] = key.split(":");
  return [blocks.find((b) => b.id === id), Number(i)];
};

document.addEventListener("click", (event) => {
  const el = event.target.closest("[data-remove],[data-open],[data-on],[data-reset],[data-theme-set]");
  if (!el) return;
  if (el.dataset.remove) {
    const [b, i] = find(el.dataset.remove);
    if (b.list) b.items.splice(i, 1);
    else b.items[i] = { ...b.items[i], name: "", size: "" };
    b.open = -1;
  } else if (el.dataset.open) {
    const [b, i] = find(el.dataset.open);
    b.open = b.open === i ? -1 : i;
  } else if (el.dataset.on) {
    const [b, i] = find(el.dataset.on);
    b.on = i;
  } else if (el.dataset.reset !== undefined) {
    blocks = start();
  } else if (el.dataset.themeSet !== undefined) {
    const root = document.documentElement;
    root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
    return;
  }
  draw();
});

document.addEventListener("change", (event) => {
  const el = event.target;
  if (el.name === "option") {
    option = el.value;
    return draw();
  }
  if (el.type !== "file" || !el.files.length) return;
  if (el.dataset.replace) {
    const [b, i] = find(el.dataset.replace);
    b.items[i] = { ...b.items[i], name: el.files[0].name, size: "new file" };
  } else if (el.dataset.add) {
    const b = blocks.find((x) => x.id === el.dataset.add);
    for (const file of el.files) {
      if (b.items.length < 12) b.items.push({ name: file.name, size: "new file", pic: PICS[b.items.length % PICS.length] });
    }
  }
  draw();
});

// Today: the real menus, as the running editor drew them on Dec 30, 2026.
Promise.all(["image", "slide-show", "before-after"].map((name) => fetch(`today-${name}.html`).then((r) => r.text()))).then((parts) => {
  const names = ["Image", "Slide show", "Before / after"];
  document.getElementById("today-frames").innerHTML = parts
    .map((html, i) => `<section class="sk-frame sk-today"><h3>${names[i]} (today, the real menu)</h3>${html}</section>`)
    .join("");
  for (const el of document.querySelectorAll("#today-frames [id]")) el.removeAttribute("id");
  for (const el of document.querySelectorAll("#today-frames [role=dialog]")) el.setAttribute("role", "group");
});

draw();
