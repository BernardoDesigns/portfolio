// Generated from a passed walk. Never edit to make it pass. Re-freeze from a new passed walk.
/* eslint-disable */
// @ts-nocheck
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.txt': 'text/plain' };

// Serve the built folder at the walk's origin by route interception, as the walk did, or, with no folder
// (server mode), let the host's own server answer. Either way nothing leaves the origin.
export async function open(page, testInfo, { baseUrl, start, serve, hostRoot }) {
  const origin = new URL(baseUrl).origin;
  const root = serve && path.resolve(testInfo.project.testDir, hostRoot, serve);
  await page.context().route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (!root) return route.continue();
    let rel = decodeURIComponent(url.pathname);
    if (rel.endsWith('/')) rel += 'index.html';
    const file = path.resolve(root, '.' + rel);
    if (file !== root && !file.startsWith(root + path.sep)) return route.fulfill({ status: 403, body: 'forbidden' });
    try {
      const body = await readFile(file);
      return route.fulfill({ status: 200, body, contentType: MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
    } catch {
      return route.fulfill({ status: 404, contentType: 'text/plain', body: 'not found' });
    }
  });
  await page.goto(new URL(start, baseUrl).href);
}

// The walk's own probe (render/src/walk.mjs), copied at freeze time.
const probe = function probe(arg) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const squash = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  const trunc = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
  const CV = { checkOpacity: true, checkVisibilityCSS: true, opacityProperty: true, visibilityProperty: true };
  const SKIP = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'NOSCRIPT', 'HEAD', 'IFRAME', 'OBJECT', 'EMBED']);
  const FIELD = new Set(['INPUT', 'SELECT', 'TEXTAREA']);
  const WIDGETS = new Set([
    'link', 'button', 'checkbox', 'radio', 'switch', 'textbox', 'searchbox', 'combobox', 'listbox', 'slider',
    'spinbutton', 'tab', 'menuitem', 'menuitemcheckbox', 'menuitemradio', 'option', 'treeitem',
  ]);
  const OTHER = new Set(['heading', 'status', 'alert', 'log', 'dialog', 'alertdialog']);
  const INNER = 'a[href],button,input,select,textarea,summary,[role=button],[role=link],[role=checkbox],[role=switch],[role=tab],[role=menuitem],[tabindex]';

  // ---- what is visible ----
  const ownHidden = (el, cs) => {
    if (cs.display === 'none' || parseFloat(cs.opacity) === 0 || el.getAttribute('aria-hidden') === 'true' || el.inert) return true;
    const r = el.getBoundingClientRect();
    if (cs.clip && /^rect\((0(px)?[,\s]*){4}\)$/.test(cs.clip)) return true;
    if (cs.clipPath && /^inset\((50|100)%/.test(cs.clipPath)) return true;
    if ((cs.overflowX !== 'visible' || cs.overflowY !== 'visible') && r.width <= 1 && r.height <= 1) return true;
    if ((cs.position === 'absolute' || cs.position === 'fixed') && (r.right + window.scrollX <= 0 || r.bottom + window.scrollY <= 0)) return true;
    return false;
  };
  const memo = new Map();
  const hiddenOf = (el) => {
    if (!el || el === document.documentElement) return false;
    if (memo.has(el)) return memo.get(el);
    const h = ownHidden(el, getComputedStyle(el)) || hiddenOf(el.parentElement);
    memo.set(el, h);
    return h;
  };
  const range = document.createRange();
  const textRects = (node) => {
    range.selectNodeContents(node);
    return [...range.getClientRects()].filter((r) => r.width >= 1 && r.height >= 1);
  };
  // Clipping: something inside an ancestor with overflow other than visible is only seen where it meets that
  // ancestor's box, so a collapsed accordion (max-height 0) or a slide outside its track is not visible.
  const meets = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  const clipMemo = new Map();
  const clipsAround = (el) => {
    // the clipping boxes that apply to the children of el
    if (clipMemo.has(el)) return clipMemo.get(el);
    let list = [];
    if (el !== document.documentElement) {
      list = el.parentElement ? clipsAround(el.parentElement) : [];
      if (el !== document.body) {
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        if (cs.display !== 'contents' && (cs.overflowX !== 'visible' || cs.overflowY !== 'visible')) list = [...list, r];
        // clip-path: inset(top right bottom left) is a box too. Other shapes are not read.
        const inset = /^inset\(([^)]*)\)/.exec(cs.clipPath || '');
        if (inset) {
          const v = inset[1].split(' round ')[0].trim().split(/\s+/);
          const px = (s, of) => (s.endsWith('%') ? (parseFloat(s) / 100) * of : parseFloat(s)) || 0;
          const [t, ri = t, b = t, l = ri] = v;
          list = [...list, { left: r.left + px(l, r.width), top: r.top + px(t, r.height), right: r.right - px(ri, r.width), bottom: r.bottom - px(b, r.height) }];
        }
      }
    }
    clipMemo.set(el, list);
    return list;
  };
  // Seen by a person at the screen: after the viewport and every clipping ancestor have cut it, at least half of
  // one of its boxes is left (half the viewport is enough for a box bigger than that). A line waiting behind a
  // clip edge, a slide pushed out of its track by a transform and anything off screen are not seen.
  const VIEW = { left: 0, top: 0, right: vw, bottom: vh };
  const cut = (r, c) => ({ left: Math.max(r.left, c.left), top: Math.max(r.top, c.top), right: Math.min(r.right, c.right), bottom: Math.min(r.bottom, c.bottom) });
  const seenIn = (rects, parent) => {
    const clips = [VIEW, ...clipsAround(parent)];
    return rects.some((r) => {
      const v = clips.reduce(cut, r);
      return v.right > v.left && v.bottom > v.top && (v.right - v.left) * (v.bottom - v.top) >= 0.5 * Math.min(r.width * r.height, vw * vh);
    });
  };
  const clippedIn = (rects, parent) => {
    const clips = clipsAround(parent);
    return rects.some((r) => clips.every((c) => meets(r, c)));
  };
  const textVisible = (node) => {
    const p = node.parentElement;
    if (!p || SKIP.has(p.tagName) || hiddenOf(p) || !p.checkVisibility(CV)) return false;
    const rects = textRects(node);
    return rects.length > 0 && clippedIn(rects, p);
  };
  const elVisible = (el) => {
    if (hiddenOf(el) || !el.checkVisibility(CV)) return false;
    const r = el.getBoundingClientRect();
    return r.width >= 1 && r.height >= 1 && (!el.parentElement || clippedIn([r], el.parentElement));
  };
  const textNodes = (fn) => {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) if (n.nodeValue.trim()) fn(n);
  };

  // The text on screen right now as [position, text] pairs, for telling whether the page changed. The position
  // (child indexes from <body>) lets the walk follow one text node between samples.
  const placeOf = (node) => {
    const parts = [];
    for (let n = node; n && n !== document.body && n.parentNode; n = n.parentNode) parts.push(Array.prototype.indexOf.call(n.parentNode.childNodes, n));
    return parts.join('.');
  };
  const viewEntries = () => {
    const out = [];
    if (document.body) {
      textNodes((n) => {
        if (textVisible(n) && seenIn(textRects(n), n.parentElement)) out.push([placeOf(n), squash(n.nodeValue)]);
      });
    }
    return out;
  };
  if (arg.mode === 'text') return { viewText: viewEntries() };

  if (arg.mode === 'done') {
    const out = {};
    if (arg.text !== undefined || arg.all !== undefined) {
      let all = '';
      if (document.body) textNodes((n) => { if (textVisible(n) && seenIn(textRects(n), n.parentElement)) all += n.nodeValue + ' '; });
      all = squash(all);
      if (arg.text !== undefined) out.text = all.includes(squash(arg.text));
      if (arg.all !== undefined) out.all = arg.all.every((s) => all.includes(squash(s)));
    }
    if (arg.selector !== undefined) {
      out.selector = [...document.querySelectorAll(arg.selector)].some((el) => elVisible(el) && seenIn([el.getBoundingClientRect()], el.parentElement || el));
    }
    return out;
  }

  // ---- outline ----
  const roleOf = (el) => {
    const explicit = squash(el.getAttribute('role')).split(' ')[0].toLowerCase();
    if (explicit && (WIDGETS.has(explicit) || OTHER.has(explicit))) return explicit;
    const tag = el.tagName;
    if (tag === 'A') return el.hasAttribute('href') ? 'link' : null;
    if (tag === 'BUTTON' || tag === 'SUMMARY') return 'button';
    if (tag === 'SELECT') return el.multiple || el.size > 1 ? 'listbox' : 'combobox';
    if (tag === 'TEXTAREA') return 'textbox';
    if (tag === 'DIALOG') return 'dialog';
    if (/^H[1-6]$/.test(tag)) return 'heading';
    if (tag === 'INPUT') {
      const t = (el.getAttribute('type') || 'text').toLowerCase();
      if (t === 'hidden') return null;
      if (t === 'checkbox' || t === 'radio') return t;
      if (t === 'range') return 'slider';
      if (t === 'number') return 'spinbutton';
      if (t === 'search') return 'searchbox';
      if (t === 'button' || t === 'submit' || t === 'reset' || t === 'image') return 'button';
      return 'textbox';
    }
    const live = el.getAttribute('aria-live');
    if (live === 'polite' || live === 'assertive') return 'status';
    return null;
  };

  // The text a sighted person reads inside an element.
  const vtext = (el) => {
    let s = '';
    for (const n of el.childNodes) {
      if (n.nodeType === 3) {
        if (!n.nodeValue.trim()) s += ' ';
        else if (textVisible(n)) s += n.nodeValue;
      } else if (n.nodeType === 1) {
        if (SKIP.has(n.tagName) || FIELD.has(n.tagName)) continue;
        const cs = getComputedStyle(n);
        if (cs.display === 'none' || hiddenOf(n)) continue;
        const part = vtext(n);
        s += cs.display.startsWith('inline') ? part : ' ' + part + ' ';
      }
    }
    return s;
  };

  // What a sighted person reads as the control's label: its visible text, or a visible label for a field.
  const visibleName = (el) => {
    const tag = el.tagName;
    if (tag === 'INPUT') {
      const t = (el.getAttribute('type') || 'text').toLowerCase();
      if (t === 'submit' || t === 'button' || t === 'reset') return squash(el.value) || (t === 'submit' ? 'Submit' : t === 'reset' ? 'Reset' : '');
      if (t === 'image') return '';
    }
    if (FIELD.has(tag)) {
      let t = squash([...(el.labels || [])].filter((l) => !hiddenOf(l)).map(vtext).join(' '));
      const lb = el.getAttribute('aria-labelledby');
      if (!t && lb) {
        t = squash(lb.split(/\s+/).map((id) => document.getElementById(id)).filter((n) => n && !hiddenOf(n)).map(vtext).join(' '));
      }
      if (!t && el.value === '') t = squash(el.getAttribute('placeholder'));
      return t;
    }
    return squash(vtext(el));
  };

  // What a screen reader announces. Only used to say that a control has no visible label but is announced.
  const contentText = (el) => {
    let s = '';
    for (const n of el.childNodes) {
      if (n.nodeType === 3) {
        s += n.nodeValue;
        continue;
      }
      if (n.nodeType !== 1 || SKIP.has(n.tagName)) continue;
      const cs = getComputedStyle(n);
      if (cs.display === 'none' || cs.visibility === 'hidden' || n.getAttribute('aria-hidden') === 'true') continue;
      const lab = n.getAttribute('aria-label');
      let part;
      if (lab) part = lab;
      else if (n.tagName === 'IMG') part = n.getAttribute('alt') || '';
      else if (n.tagName.toLowerCase() === 'svg') {
        const t = n.querySelector(':scope > title');
        part = t ? t.textContent : '';
      } else if (FIELD.has(n.tagName)) part = '';
      else part = contentText(n);
      s += cs.display.startsWith('inline') ? part : ' ' + part + ' ';
    }
    return s;
  };
  const announcedName = (el) => {
    const lb = el.getAttribute('aria-labelledby');
    if (lb) {
      const t = squash(lb.split(/\s+/).map((id) => document.getElementById(id)).filter(Boolean).map((n) => n.textContent).join(' '));
      if (t) return t;
    }
    const al = squash(el.getAttribute('aria-label'));
    if (al) return al;
    const tag = el.tagName;
    if (tag === 'INPUT') {
      const t = (el.getAttribute('type') || 'text').toLowerCase();
      if (t === 'image') {
        const alt = squash(el.getAttribute('alt'));
        if (alt) return alt;
      }
    }
    if (el.labels && el.labels.length) {
      const t = squash([...el.labels].map(contentText).join(' '));
      if (t) return t;
    }
    if (FIELD.has(tag)) return squash(el.getAttribute('title')) || squash(el.getAttribute('placeholder'));
    return squash(contentText(el)) || squash(el.getAttribute('title'));
  };

  const statesOf = (el, role) => {
    const s = [];
    const nativeDisabled = !!el.matches(':disabled');
    if (nativeDisabled || el.getAttribute('aria-disabled') === 'true') s.push('disabled');
    if (role === 'checkbox' || role === 'radio' || role === 'switch' || role === 'menuitemcheckbox' || role === 'menuitemradio') {
      const native = el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio');
      const mixed = native ? el.indeterminate : el.getAttribute('aria-checked') === 'mixed';
      const checked = native ? el.checked : el.getAttribute('aria-checked') === 'true';
      s.push(mixed ? 'mixed' : checked ? 'checked' : 'unchecked');
    }
    const exp = el.getAttribute('aria-expanded');
    if (exp === 'true' || exp === 'false') s.push(exp === 'true' ? 'expanded' : 'collapsed');
    else if (el.tagName === 'SUMMARY' && el.parentElement && el.parentElement.tagName === 'DETAILS') s.push(el.parentElement.open ? 'expanded' : 'collapsed');
    const cur = el.getAttribute('aria-current');
    if (cur && cur !== 'false') s.push('current');
    if (el.getAttribute('aria-selected') === 'true') s.push('selected');
    const pr = el.getAttribute('aria-pressed');
    if (pr === 'true' || pr === 'mixed') s.push(pr === 'true' ? 'pressed' : 'mixed');
    if (el.required || el.getAttribute('aria-required') === 'true') s.push('required');
    if (el.getAttribute('aria-invalid') === 'true') s.push('invalid');
    if (el.readOnly) s.push('read-only');
    if (role === 'textbox' || role === 'searchbox' || role === 'spinbutton' || role === 'slider' || role === 'combobox') {
      let val = '';
      if (el.tagName === 'SELECT') val = [...el.selectedOptions].map((o) => squash(o.textContent)).join(', ');
      else if (typeof el.value === 'string') val = el.type === 'password' ? '•'.repeat(el.value.length) : el.value;
      val = squash(val);
      if (val) s.push('value "' + trunc(val, 60).replace(/"/g, "'") + '"');
    }
    return { states: s, nativeDisabled };
  };

  const items = [];
  const els = [];

  const onScreen = (el) => {
    if (hiddenOf(el) || !el.checkVisibility(CV)) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    if (r.bottom <= 0 || r.top >= vh || r.right <= 0 || r.left >= vw) return false;
    if (el.parentElement && !clippedIn([r], el.parentElement)) return false;
    const cx = (Math.max(r.left, 0) + Math.min(r.right, vw)) / 2;
    const cy = (Math.max(r.top, 0) + Math.min(r.bottom, vh)) / 2;
    const hit = document.elementFromPoint(cx, cy);
    return !!hit && (el.contains(hit) || hit.contains(el));
  };

  const visit = (el, inside) => {
    if (SKIP.has(el.tagName)) return;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || el.getAttribute('aria-hidden') === 'true' || el.inert || parseFloat(cs.opacity) === 0) return;
    let childInside = inside;
    const role = roleOf(el);
    if (role === 'heading') {
      if (onScreen(el)) {
        const name = squash(vtext(el));
        const level = Number(el.getAttribute('aria-level')) || (/^H[1-6]$/.test(el.tagName) ? Number(el.tagName[1]) : 2);
        if (name) items.push({ kind: 'heading', level, name: trunc(name, 100) });
      }
    } else if (role === 'status' || role === 'alert' || role === 'log') {
      if (el.getAttribute('aria-live') !== 'off' && onScreen(el)) {
        const text = squash(vtext(el));
        if (text) items.push({ kind: 'status', role, name: trunc(text, 200) });
      }
    } else if (role === 'dialog' || role === 'alertdialog') {
      if (onScreen(el)) items.push({ kind: 'dialog', role, name: '' });
    } else if (role && WIDGETS.has(role)) {
      if (!inside && onScreen(el)) {
        const { states, nativeDisabled } = statesOf(el, role);
        const name = trunc(visibleName(el), 100);
        const announced = name ? '' : trunc(announcedName(el), 100);
        items.push({ kind: 'widget', role, name, announced, states, nativeDisabled, idx: els.length });
        els.push(el);
      }
      childInside = true;
    } else if (!role && !inside && cs.cursor === 'pointer' && !['HTML', 'BODY', 'MAIN'].includes(el.tagName)) {
      const parent = el.parentElement;
      const parentPointer = parent && getComputedStyle(parent).cursor === 'pointer';
      if (!parentPointer && !el.querySelector(INNER) && onScreen(el)) {
        const { states, nativeDisabled } = statesOf(el, 'clickable');
        const name = trunc(squash(vtext(el)), 100);
        const announced = name ? '' : trunc(announcedName(el), 100);
        items.push({ kind: 'widget', role: 'clickable', name, announced, states, nativeDisabled, idx: els.length });
        els.push(el);
        childInside = true;
      }
    }
    for (const c of el.children) visit(c, childInside);
  };

  if (document.body) visit(document.body, false);

  const viewText = viewEntries();

  const ae = document.activeElement;
  const focusIdx = ae ? els.indexOf(ae) : -1;
  if (focusIdx >= 0) {
    const it = items.find((i) => i.idx === focusIdx);
    if (it) it.states.push('focused');
  }
  const focusNone = !ae || ae === document.body || ae === document.documentElement;
  Object.defineProperty(window, '__atelierWalkEls', { value: els, configurable: true, writable: true, enumerable: false });
  return { items, viewText, focusIdx, focusNone };
};

export async function isDone(page, d) {
  const seen = await page.evaluate(probe, { mode: 'done', text: d.text, all: d.all, selector: d.selector });
  if (d.text !== undefined && !seen.text) return false;
  if (d.all !== undefined && !seen.all) return false;
  if (d.selector !== undefined && !seen.selector) return false;
  if (d.urlPath !== undefined && new URL(page.url()).pathname !== d.urlPath) return false;
  return true;
}

// The walk's own scroll step, copied at freeze time. short: the walk's step was a short one (a quarter of the screen).
const scrollStep = function scrollStep(arg) {
  const vh = window.innerHeight;
  const inView = (r) => r.height > 0 && r.bottom > 0 && r.top < vh;
  const staged = () => {
    for (const a of document.getAnimations()) {
      if (typeof ViewTimeline === 'undefined' || !(a.timeline instanceof ViewTimeline) || !a.effect || !a.effect.target) continue;
      const p = a.effect.getComputedTiming().progress;
      if (p > 0 && p < 1 && inView(a.effect.target.getBoundingClientRect())) return true;
    }
    // Pinned: a sticky element at least half the screen tall, in view, with a parent tall enough to hold it there.
    for (const el of document.querySelectorAll('*')) {
      if (!el.parentElement || getComputedStyle(el).position !== 'sticky') continue;
      const r = el.getBoundingClientRect();
      if (r.height >= vh / 2 && inView(r) && el.parentElement.getBoundingClientRect().height >= r.height + vh / 4) return true;
    }
    return false;
  };
  const short = arg.short === undefined ? staged() : arg.short;
  const step = short ? Math.max(50, Math.round(vh / 4)) : Math.max(100, vh - 100);
  const was = window.scrollY;
  window.scrollBy({ top: arg.direction === 'down' ? step : -step, left: 0, behavior: 'instant' });
  return { moved: window.scrollY !== was, short };
};

export async function scrollPage(page, dir, short = false) {
  await page.evaluate(scrollStep, { direction: dir, short });
}

// The walk's pointer move to a point: percent of the screen, in steps so the page gets moves along the way.
export async function pointTo(page, x, y) {
  const v = page.viewportSize();
  await page.mouse.move((v.width * x) / 100, (v.height * y) / 100, { steps: 8 });
}

// The walk's drag: press on a control's middle, or on a point in percent of the screen, move by [dx, dy] pixels
// in 8 moves, release.
export async function dragBy(page, from, [dx, dy]) {
  const v = page.viewportSize();
  let x = (v.width * from.x) / 100;
  let y = (v.height * from.y) / 100;
  if (typeof from.boundingBox === 'function') {
    await from.scrollIntoViewIfNeeded();
    const box = await from.boundingBox();
    x = box.x + box.width / 2;
    y = box.y + box.height / 2;
  }
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 8 });
  await page.mouse.up();
}

export async function typeInto(control, text, submit) {
  if ((await control.evaluate((e) => e.tagName)) === 'SELECT') return control.selectOption({ label: text });
  await control.fill(text);
  if (submit) await control.press('Enter');
}
