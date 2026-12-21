'use strict';
/* ================= pop-up menus =================
   Items: '-' or { label:'&Open', key:'Ctrl+O', hint, icon, items, action, checked, radio, disabled, bold } */
const Menus = {
  stack: [], owner: null, onclose: null,
  open(items, x, y, opt = {}) {
    if (!opt.parent) this.close();
    const list = (typeof items === 'function' ? items() : items).filter(Boolean);
    const el = h('div.menu' + (opt.cls ? '.' + opt.cls : ''), { role: 'menu', oncontextmenu: e => { e.preventDefault(); e.stopPropagation(); } });
    const m = { el, list, rows: [], hot: -1, depth: this.stack.length, timer: 0 };
    list.forEach((it, i) => {
      if (it === '-') { el.append(h('div.msep')); m.rows.push(null); return; }
      const row = h('div.mi', { role: 'menuitem' }, it.icon && img(it.icon, opt.big ? 32 : 16), h('span.lab', amp(it.label)), (it.key || it.hint) && h('span.key', it.key || it.hint));
      for (const [c, on] of [['sub', it.items], ['off', it.disabled], ['bold', it.bold], ['check', it.checked], ['radio', it.radio]]) if (on) row.classList.add(c);
      row.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') this.hover(m, i, true); });
      row.addEventListener('click', e => { e.stopPropagation(); this.hover(m, i, false); this.choose(m, i); });
      el.append(row); m.rows.push(row);
    });
    if (!list.length) el.append(h('div.mi.off', h('span.lab', '(Empty)')));
    if (opt.banner) el.append(opt.banner);
    Screen.el.append(el);
    const w = el.offsetWidth, hh = el.offsetHeight, p = opt.parent;
    if (p) { x = p.r - 3; y = p.y - 3; if (x + w > Screen.w) x = p.x - w + 3; }
    if (x + w > Screen.w) x = Screen.w - w;
    if (opt.up || y + hh > Screen.h) y = opt.up ? y - hh : p ? Screen.h - hh : Math.max(0, (opt.flipY ?? y) - hh);
    Object.assign(el.style, { left: Math.max(0, Math.floor(x)) + 'px', top: Math.max(0, Math.floor(y)) + 'px' });
    if (hh > Screen.h) Object.assign(el.style, { height: Screen.h + 'px', overflowY: 'auto' });
    this.stack.push(m);
    if (!opt.parent) { this.owner = opt.owner; this.onclose = opt.onclose; }
    return m;
  },
  popup(items, e) { e.preventDefault(); e.stopPropagation(); const p = Screen.at(e); this.open(items, p.x, p.y); },
  hover(m, i, lazy) {
    if (m.hot === i && this.stack.length > m.depth + 1) return;
    m.rows[m.hot]?.classList.remove('hot'); m.hot = i; m.rows[i]?.classList.add('hot');
    clearTimeout(this.timer);
    const go = () => { this.trim(m.depth + 1); const it = m.list[i]; if (it?.items && !it.disabled) this.open(it.items, 0, 0, { parent: Screen.rect(m.rows[i]), cls: it.cls || (m.el.matches('.start,.prog') ? 'prog' : '') }); };
    if (lazy) this.timer = setTimeout(go, 220); else go();
  },
  trim(n) { while (this.stack.length > n) this.stack.pop().el.remove(); },
  close() { clearTimeout(this.timer); if (!this.stack.length) return; this.trim(0); const f = this.onclose; this.onclose = null; f?.(); },
  choose(m, i) {
    const it = m.list[i]; if (!it || it === '-' || it.disabled || it.items) return;
    this.close(); it.action?.();
  },
  key(e) {
    const m = this.stack[this.stack.length - 1], n = m.list.length; if (!n) { if (e.key === 'Escape') this.close(); return; }
    const step = d => { let i = m.hot; for (let k = 0; k < n; k++) { i = (i + d + n) % n; if (m.rows[i]) break; } this.trim(m.depth + 1); m.rows[m.hot]?.classList.remove('hot'); m.hot = i; m.rows[i].classList.add('hot'); };
    const enter = () => { this.hover(m, m.hot, false); const t = this.stack[this.stack.length - 1]; if (t !== m) { const f = t.rows.findIndex(Boolean); if (f >= 0) { t.hot = f; t.rows[f].classList.add('hot'); } } };
    if (e.key === 'ArrowDown') { if (m.hot < 0) m.hot = n - 1; step(1); }
    else if (e.key === 'ArrowUp') { if (m.hot < 0) m.hot = 0; step(-1); }
    else if (e.key === 'ArrowRight') { if (m.list[m.hot]?.items) enter(); else this.owner?.menuStep?.(1); }
    else if (e.key === 'ArrowLeft') { if (this.stack.length > 1) this.trim(m.depth); else this.owner?.menuStep?.(-1); }
    else if (e.key === 'Enter' || e.key === ' ') { if (m.list[m.hot]?.items) enter(); else if (m.hot >= 0) this.choose(m, m.hot); }
    else if (e.key === 'Escape') { if (m.depth) this.trim(m.depth); else this.close(); }
    else if (e.key.length === 1) {
      const i = m.list.findIndex(it => it.label && (it.label.match(/&(\S)/)?.[1] || it.label[0]).toLowerCase() === e.key.toLowerCase());
      if (i >= 0) { m.rows[m.hot]?.classList.remove('hot'); m.hot = i; m.rows[i].classList.add('hot'); if (m.list[i].items) enter(); else this.choose(m, i); }
    }
    e.preventDefault(); e.stopPropagation();
  },
};

/* ================= windows ================= */
const WM = {
  list: [], active: null, z: 100, cascade: 0,
  get root() { return $('#windows'); },
  work() { return { w: Screen.w, h: Screen.h - 28 }; },
  focus(w) {
    if (w?.child) { this.focus(w.child); return; }
    if (this.active === w) return;
    const old = this.active; this.active = w;
    if (old) { old.lastFocus = old.el.contains(document.activeElement) ? document.activeElement : old.lastFocus; old.el.classList.remove('active'); old.opt.onblur?.(); }
    if (w) {
      w.el.classList.add('active');
      const chain = []; for (let p = w; p; p = p.parent) chain.unshift(p);
      chain.forEach(p => { p.el.style.zIndex = ++this.z; });
      const t = w.lastFocus?.isConnected ? w.lastFocus : $('[data-focus]', w.el) || w.el;
      t.focus({ preventScroll: true }); w.opt.onfocus?.();
    } else document.activeElement?.blur?.();
    Bus.emit('windows');
  },
  next() { this.focus(this.list.filter(w => !w.min && !w.parent).sort((a, b) => b.el.style.zIndex - a.el.style.zIndex)[0] || null); },
  showDesktop() {
    const open = this.list.filter(w => !w.min && !w.parent && w.opt.min !== false);
    if (open.length) { this.hidden = open; open.forEach(w => w.minimize(true)); }
    else { (this.hidden || []).filter(w => this.list.includes(w)).forEach(w => w.restore(true)); this.hidden = null; }
  },
  arrange(kind) {
    const ws = this.list.filter(w => !w.min && !w.parent), { w, h: H } = this.work(); if (!ws.length) return;
    ws.forEach((v, i) => {
      if (v.maxed) v.maximize();
      if (kind === 'cascade') { v.move(i * 22, i * 22); if (v.opt.resizable !== false) v.size(Math.min(w - 40, Math.round(w * .7)), Math.round(H * .7)); return; }
      const n = ws.length, cols = kind === 'h' ? Math.floor(Math.sqrt(n)) : Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols), c = i % cols, r = Math.floor(i / cols);
      v.move(Math.round(c * w / cols), Math.round(r * H / rows)); if (v.opt.resizable !== false) v.size(Math.round(w / cols), Math.round(H / rows));
    });
  },
};

class Win {
  /* opt: title icon w h cw ch x y resizable min max parent menu status onclose onkey cls center task help */
  constructor(opt) {
    this.opt = opt; this.parent = opt.parent && WM.list.includes(opt.parent) ? opt.parent : null; this.title = opt.title; this.icon = opt.icon;
    const rs = opt.resizable !== false && !opt.dialog, dlg = opt.dialog;
    this.body = h('div.body');
    this.titleEl = h('span.text', opt.title);
    this.iconEl = opt.icon && !dlg && h('img.ico', { src: icon(opt.icon, 16), alt: '', draggable: false });
    this.titleBar = h('div.title', this.iconEl, this.titleEl, h('div.caps',
      dlg && opt.help && h('button.cap.help', { tabIndex: -1, title: '', 'aria-label': 'Help', onclick: () => msgbox({ parent: this, title: 'Help', icon: 'info', text: opt.help }) }),
      !dlg && opt.min !== false && h('button.cap.min', { tabIndex: -1, 'aria-label': 'Minimize', onclick: () => this.minimize() }),
      !dlg && opt.min !== false && h('button.cap.max', { tabIndex: -1, 'aria-label': 'Maximize', disabled: !rs || opt.max === false, onclick: () => this.maximize() }),
      h('button.cap.close', { tabIndex: -1, 'aria-label': 'Close', disabled: opt.noclose, onclick: () => this.close() })));
    this.menuEl = opt.menu && h('div.menubar', { role: 'menubar' });
    this.el = h('div.win' + (rs ? '' : '.fixed') + (opt.cls ? '.' + opt.cls : ''), { tabIndex: -1, role: 'dialog', 'aria-label': opt.title }, this.titleBar, this.menuEl, this.body, opt.status && (this.status = h('div.status' + (rs ? '.sizer' : ''), opt.status.map(() => h('div')))));
    if (rs) for (const d of ['n', 's', 'w', 'e', 'nw', 'ne', 'sw', 'se']) this.el.append(h('div.rs.' + d, { onpointerdown: e => this.dragSize(e, d) }));
    if (opt.menu) opt.menu.forEach((m, i) => {
      const t = h('div', { role: 'menuitem' }, amp(m.label));
      t.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); WM.focus(this); const was = this.openMenu === i; Menus.close(); if (!was) this.showMenu(i); });
      t.addEventListener('pointerenter', () => { if (this.openMenu != null && this.openMenu !== i && Menus.owner === this) this.showMenu(i); });
      this.menuEl.append(t);
    });
    this.el.addEventListener('pointerdown', () => { if (this.child) this.child.flash(); WM.focus(this); }, true);
    this.titleBar.addEventListener('pointerdown', e => { if (!e.target.closest('.cap') && e.target !== this.iconEl) this.dragMove(e); });
    if (rs && opt.max !== false) onDouble(this.titleBar, e => { if (!e.target.closest('.cap') && e.target !== this.iconEl) this.maximize(); });
    if (this.iconEl) { onDouble(this.iconEl, () => { Menus.close(); this.close(); }); this.iconEl.addEventListener('click', () => { const r = Screen.rect(this.iconEl); Menus.open(this.sysMenu(), r.x, r.b + 1); }); }
    this.titleBar.addEventListener('contextmenu', e => Menus.popup(this.sysMenu(), e));

    WM.list.push(this); WM.root.append(this.el);
    if (opt.w) this.el.style.width = Math.min(opt.w, WM.work().w) + 'px';
    if (opt.h) this.el.style.height = Math.min(opt.h, WM.work().h) + 'px';
    if (opt.cw) this.body.style.width = opt.cw + 'px';
    if (opt.ch) { this.body.style.height = opt.ch + 'px'; this.body.style.flex = 'none'; }
    if (this.parent) { this.parent.child = this; }
    this.el.style.visibility = 'hidden';
    /* Callers fill the body straight after construction; place the window once it has a size. */
    queueMicrotask(() => { if (!this.closed) this.place(); });
  }
  place() {
    const { w, h: H } = WM.work(), o = this.opt, ew = this.el.offsetWidth, eh = this.el.offsetHeight;
    let x = o.x, y = o.y;
    if (x == null) {
      if (this.parent && !o.center) { x = this.parent.x + Math.max(8, (this.parent.el.offsetWidth - ew) / 2); y = this.parent.y + Math.max(24, (this.parent.el.offsetHeight - eh) / 3); }
      else if (o.dialog || o.center) { x = (w - ew) / 2; y = (H - eh) / 2.4; }
      else { const k = WM.cascade++ % 8; x = Math.min(24 + Math.max(0, (w - 700) / 5), w * .12) + k * 22; y = 12 + k * 22; if (w > 420 && x < 84 && ew < w - 84) x = 84 + k * 22; }
    }
    this.move(clamp(x, 0, Math.max(0, w - ew)), clamp(y, 0, Math.max(0, H - eh)));
    this.el.style.visibility = '';
    if (o.maximized) this.maximize();
    if (!o.inactive) WM.focus(this);
    Bus.emit('windows');
  }
  move(x, y) { this.x = Math.round(x); this.y = Math.round(y); this.el.style.left = this.x + 'px'; this.el.style.top = this.y + 'px'; }
  size(w, H) { this.el.style.width = Math.round(w) + 'px'; this.el.style.height = Math.round(H) + 'px'; this.opt.onresize?.(); }
  setTitle(t, ic) { this.title = t; this.titleEl.textContent = t; this.el.setAttribute('aria-label', t); if (ic) { this.icon = ic; if (this.iconEl) this.iconEl.src = icon(ic, 16); } Bus.emit('windows'); }
  setStatus(...t) { t.forEach((v, i) => { if (v != null) this.status.children[i].textContent = v; }); }
  flash() { Sound.play('ding'); let n = 0; const t = setInterval(() => { this.el.classList.toggle('flash', n % 2 === 0); if (++n > 7) { clearInterval(t); this.el.classList.remove('flash'); } }, 70); }
  dragMove(e) {
    if (e.button || this.maxed) return;
    const x0 = this.x, y0 = this.y, { w, h: H } = WM.work(), full = Settings.fullDrag; let g;
    const to = (dx, dy) => [clamp(x0 + dx, 40 - this.el.offsetWidth, w - 40), clamp(y0 + dy, 0, H - 14)];
    drag(e, (dx, dy) => {
      if (full) return this.move(...to(dx, dy));
      if (!g) { g = h('div.ghost.outline', { style: { width: this.el.offsetWidth + 'px', height: this.el.offsetHeight + 'px' } }); Screen.el.append(g); }
      const [x, y] = to(dx, dy); g.style.left = x + 'px'; g.style.top = y + 'px';
    }, (dx, dy) => { if (g) { g.remove(); this.move(...to(dx, dy)); } });
  }
  dragSize(e, d) {
    if (e.button || this.maxed) return; e.preventDefault();
    const x0 = this.x, y0 = this.y, w0 = this.el.offsetWidth, h0 = this.el.offsetHeight, mw = this.opt.minw || 140, mh = this.opt.minh || 90;
    drag(e, (dx, dy) => {
      let x = x0, y = y0, w = w0, H = h0;
      if (d.includes('e')) w = Math.max(mw, w0 + dx); if (d.includes('s')) H = Math.max(mh, h0 + dy);
      if (d.includes('w')) { w = Math.max(mw, w0 - dx); x = x0 + w0 - w; } if (d.includes('n')) { H = Math.max(mh, h0 - dy); y = Math.max(0, y0 + h0 - H); }
      this.move(x, y); this.size(w, H);
    });
  }
  zoom(from, to) {
    if (!Settings.animate || !from || !to) return;
    const g = h('div.ghost.bar'), css = r => ({ left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: '18px' });
    Screen.el.append(g); g.animate([css(from), css(to)], { duration: 220, easing: 'steps(10)' }).finished.finally(() => g.remove());
  }
  barRect() { const r = Screen.rect(this.titleBar); return r.w ? r : null; }
  taskRect() { const b = this.task || $('#tasks'); return b && Screen.rect(b); }
  minimize(quiet) {
    if (this.min || this.opt.min === false) return;
    if (!quiet) this.zoom(this.barRect(), this.taskRect());
    this.min = true; this.el.classList.add('min'); this.opt.onminimize?.();
    if (WM.active === this || WM.active?.parent === this) { WM.active = null; WM.next(); } Bus.emit('windows');
  }
  restore(quiet) {
    if (this.min) { this.min = false; this.el.classList.remove('min'); if (!quiet) this.zoom(this.taskRect(), this.barRect()); this.opt.onresize?.(); }
    WM.focus(this); Bus.emit('windows');
  }
  maximize() {
    if (this.opt.resizable === false || this.opt.max === false) return;
    const from = this.barRect(), { w, h: H } = WM.work(), s = this.el.style;
    if (this.maxed) { const o = this.maxed; this.maxed = null; this.el.classList.remove('maxed'); this.move(o.x, o.y); s.width = o.w; s.height = o.h; }
    else { this.maxed = { x: this.x, y: this.y, w: s.width, h: s.height }; this.el.classList.add('maxed'); this.move(0, 0); s.width = w + 'px'; s.height = H + 'px'; }
    this.opt.onresize?.(); this.zoom(from, this.barRect());
  }
  async close(force) {
    if (this.closed) return true;
    if (this.child && !force) { this.child.flash(); return false; }
    if (!force && this.opt.canclose && !(await this.opt.canclose())) return false;
    this.closed = true; this.child?.close(true); this.opt.onclose?.();
    WM.list = WM.list.filter(w => w !== this); this.el.remove();
    if (this.parent?.child === this) this.parent.child = null;
    if (WM.active === this) { WM.active = null; if (this.parent && !this.parent.closed) WM.focus(this.parent); else WM.next(); }
    Bus.emit('windows'); return true;
  }
  sysMenu() {
    const rs = this.opt.resizable !== false && !this.opt.dialog, mn = this.opt.min !== false && !this.opt.dialog;
    return [{ label: '&Restore', disabled: !this.min && !this.maxed, action: () => this.min ? this.restore() : this.maximize() }, { label: '&Move', disabled: true }, { label: '&Size', disabled: true },
      { label: 'Mi&nimize', disabled: !mn || this.min, action: () => this.minimize() }, { label: 'Ma&ximize', disabled: !rs || !!this.maxed, action: () => { this.restore(true); this.maximize(); } }, '-', { label: '&Close', hint: 'Alt+F4', bold: true, disabled: this.opt.noclose, action: () => this.close() }];
  }
  showMenu(i) {
    const t = this.menuEl.children[i], r = Screen.rect(t); Menus.close(); this.openMenu = i; t.classList.add('open');
    Menus.open(this.opt.menu[i].items, r.x, r.b, { owner: this, flipY: r.y, onclose: () => { t.classList.remove('open'); this.openMenu = null; } });
  }
  menuStep(d) { const n = this.opt.menu.length; this.showMenu((this.openMenu + d + n) % n); Menus.key({ key: 'ArrowDown', preventDefault() {}, stopPropagation() {} }); }
  accel(e) {
    if (!this.opt.menu) return false;
    const name = (e.ctrlKey || e.metaKey ? 'Ctrl+' : '') + (e.altKey ? 'Alt+' : '') + (e.shiftKey && e.key.length > 1 ? 'Shift+' : '') + ({ Delete: 'Del', ' ': 'Space', Escape: 'Esc' }[e.key] || (e.key.length === 1 ? e.key.toUpperCase() : e.key));
    const find = items => { for (const it of typeof items === 'function' ? items() : items) { if (!it || it === '-') continue; if (it.key === name && !it.disabled) return it; if (it.items) { const f = find(it.items); if (f) return f; } } };
    for (const m of this.opt.menu) { const it = find(m.items); if (it) { it.action?.(); return true; } }
    return false;
  }
}

window.addEventListener('keydown', e => {
  if (Bus.modal) return Bus.modal(e);                    // boot screen, screen saver, blue screen
  if (Menus.stack.length) return Menus.key(e);
  const w = WM.active;
  if (e.ctrlKey && e.key === 'Escape') { e.preventDefault(); return Shell.toggleStart(); }
  if (!w) return Shell.key?.(e);
  if (e.altKey && e.key === 'F4') { e.preventDefault(); return w.close(); }
  if (w.opt.onkey?.(e)) { e.preventDefault(); return; }
  if (e.key === 'F10' && w.menuEl) { e.preventDefault(); return w.showMenu(0); }
  const tag = e.target.tagName;
  if (w.opt.dialog) {
    if (e.key === 'Escape' && !w.opt.noclose) { e.preventDefault(); return void w.close(); }
    if (e.key === 'Enter' && tag !== 'TEXTAREA' && tag !== 'BUTTON') { const b = $('.btn.def:not(:disabled)', w.el); if (b) { e.preventDefault(); b.click(); return; } }
  }
  if (w.accel(e) || mnemonic(w, e)) e.preventDefault();
});
/* Alt+letter opens the menu, presses the button or focuses the field whose underlined letter it is */
function mnemonic(w, e) {
  if (!e.altKey || e.ctrlKey || e.metaKey) return false;
  let k = e.key.toUpperCase();
  if (!/^[A-Z]$/.test(k)) { if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName) || !/^Key/.test(e.code)) return false; k = e.code.slice(3); }   // on a Mac, Option+letter types symbols
  const u = $$('u', w.el).find(x => x.textContent.toUpperCase() === k && x.offsetParent); if (!u) return false;
  const bar = u.closest('.menubar'); if (bar) { w.showMenu([...bar.children].findIndex(x => x.contains(u))); return true; }
  const b = u.closest('.btn, .tab, label'); if (b) { if (!b.disabled) b.click(); return true; }
  const sel = 'input, textarea, [tabindex="0"]';
  for (let n = u.parentElement; n && n !== w.el; n = n.parentElement) for (let s = n.nextElementSibling; s; s = s.nextElementSibling) {
    const f = s.matches(sel) ? s : $(sel, s); if (f) { f.focus(); f.select?.(); return true; }
  }
  return false;
}
window.addEventListener('pointerdown', e => { if (Menus.stack.length && !e.target.closest('.menu')) { const own = e.target.closest('.menubar, #start'); if (!own) Menus.close(); } }, true);
window.addEventListener('blur', () => Menus.close());

/* ================= controls ================= */
const btn = (label, onclick, opt = {}) => h('button.btn' + (opt.def ? '.def' : ''), { type: 'button', onclick, disabled: opt.disabled, 'data-focus': opt.focus ? '' : null }, opt.icon && img(opt.icon, 16), h('span', amp(label)));
let uid = 0;
function check(label, checked, onchange, opt = {}) {
  const i = h('input', { type: opt.radio ? 'radio' : 'checkbox', name: opt.radio, checked, disabled: opt.disabled, id: 'c' + ++uid, onchange: () => onchange?.(i.checked) });
  const el = h('label.chk' + (opt.disabled ? '.off' : ''), i, h('span', amp(label))); el.input = i; return el;
}
const radios = (options, value, onchange) => { const n = 'r' + ++uid; return options.map(([v, label, disabled]) => check(label, v === value, () => onchange(v), { radio: n, disabled })); };
const group = (legend, ...kids) => h('div.group', h('div.legend', amp(legend)), ...kids);
const field = (value = '', opt = {}) => h('input.field', { type: 'text', value, spellcheck: false, autocomplete: 'off', id: 'f' + ++uid, ...opt });
const hr = () => h('div.hr');
/* options: [value, label, icon] */
function combo(options, value, onchange, opt = {}) {
  const get = () => (typeof options === 'function' ? options() : options).map(o => Array.isArray(o) ? o : [o, String(o)]);
  const val = opt.edit ? h('input.val', { value: value ?? '', spellcheck: false, autocomplete: 'off', id: 'f' + ++uid }) : h('div.val');
  const el = h('div.combo', { tabIndex: opt.edit ? null : 0, style: opt.style, role: 'combobox' }, opt.pic && h('img.pic', { width: 16, height: 16, alt: '' }), val, h('div.drop'));
  const show = () => { const o = get().find(o => o[0] === value) || [value, String(value ?? '')]; if (opt.edit) { val.value = o[1]; if (opt.pic && o[2]) el.firstChild.src = icon(o[2], 16); return; } val.replaceChildren(...[o[2] && img(o[2], 16), h('span', o[1])].filter(Boolean)); };
  let list = null;
  const close = () => { list?.remove(); list = null; window.removeEventListener('pointerdown', out, true); };
  const out = e => { if (!list?.contains(e.target) && !el.contains(e.target)) close(); };
  const set = v => { value = v; show(); close(); if (opt.fill) val.focus(); else onchange?.(v); };
  const open = () => {
    if (list) return close();
    const r = Screen.rect(el), os = get();
    list = h('div.droplist' + (os.some(o => o[2]) ? '.icons' : ''), { style: { width: Math.max(r.w, opt.dropw || 0) + 'px' } }, os.map(o => h('div' + (o[0] === value ? '.hot' : ''), { onclick: () => set(o[0]), onpointerenter: e => { $$('.hot', list).forEach(x => x.classList.remove('hot')); e.target.classList.add('hot'); } }, o[2] && img(o[2], 16), h('span', { style: { 'padding-left': (o[3] || 0) * 10 + 'px' } }, o[1]))));
    Screen.el.append(list); const hh = list.offsetHeight;
    list.style.left = Math.min(r.x, Screen.w - list.offsetWidth) + 'px'; list.style.top = (r.b + hh > Screen.h ? r.y - hh : r.b) + 'px';
    $('.hot', list)?.scrollIntoView({ block: 'nearest' }); setTimeout(() => window.addEventListener('pointerdown', out, true));
  };
  (opt.edit ? el.lastChild : el).addEventListener('click', open);
  el.addEventListener('keydown', e => {
    if (opt.edit) { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); value = val.value; close(); onchange?.(value); } return; }
    const os = get(), i = os.findIndex(o => o[0] === value), d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (d && os[i + d]) { e.preventDefault(); e.stopPropagation(); set(os[i + d][0]); }
  });
  show();
  Object.defineProperty(el, 'value', { get: () => opt.edit ? val.value : value, set: v => { value = v; show(); } });   // not Object.assign: that would copy the getter's result
  return Object.assign(el, { refresh: show, input: val });
}
function tabs(pages, start = 0) {
  const bodies = pages.map(([, b]) => h('div', b)), row = h('div.tabrow', { role: 'tablist' }), body = h('div.tabbody', bodies);
  const go = i => { bodies.forEach((b, j) => { b.hidden = i !== j; }); [...row.children].forEach((t, j) => t.classList.toggle('on', i === j)); pages[i][2]?.(); };
  row.append(...pages.map(([label], i) => h('div.tab', { role: 'tab', onclick: () => go(i) }, amp(label)))); go(start);
  return h('div.tabs', row, body);
}
function spin(value, min, max, onchange, wrap) {
  const f = field(String(value), { inputMode: 'numeric', onchange: () => set(+f.value || min) });
  const set = v => { v = wrap ? (v > max ? min : v < min ? max : v) : clamp(v, min, max); f.value = wrap ? pad2(v) : v; onchange?.(v); };
  const up = h('i.up'), dn = h('i.dn'); repeat(up, () => set(+f.value + 1)); repeat(dn, () => set(+f.value - 1));
  return Object.assign(h('div.spin', f, up, dn), { get: () => clamp(+f.value || min, min, max), set });
}
function listbox(items, value, onchange, opt = {}) {
  const el = h('div.sunk', { style: opt.style }, h('div.scroll.list', { tabIndex: 0, style: { outline: '0' } })), box = el.firstChild;
  const sel = (v, quiet) => { value = v; [...box.children].forEach(d => d.classList.toggle('hot', d._v === v)); if (!quiet) onchange?.(v); };
  const fill = its => { box.replaceChildren(...its.map(o => { const [v, l, ic] = Array.isArray(o) ? o : [o, o]; const d = h('div', { onclick: () => sel(v) }, ic && img(ic, 16), h('span', l)); d._v = v; if (opt.ondouble) onDouble(d, () => opt.ondouble(v)); return d; })); sel(value, true); };
  box.addEventListener('keydown', e => { const vs = [...box.children].map(d => d._v), i = vs.indexOf(value) + ({ ArrowDown: 1, ArrowUp: -1 }[e.key] || 0); if (vs[i] !== undefined && vs[i] !== value) { e.preventDefault(); sel(vs[i]); box.children[i].scrollIntoView({ block: 'nearest' }); } });
  fill(items); queueMicrotask(() => setTimeout(() => $('.hot', box)?.scrollIntoView({ block: 'nearest' })));
  return Object.assign(el, { fill, select: sel, get: () => value });
}

/* ================= standard dialogs ================= */
function dialog(opt, build) {
  return new Promise(res => {
    let result = null;
    const w = new Win({ dialog: true, ...opt, onclose: () => { opt.onclose?.(); res(result); } });
    w.done = v => { result = v; w.close(true); };
    w.body.append(build(w)); return w;
  });
}
/* resolves to the label of the pressed button, or null */
function msgbox({ parent = null, title = 'Clawdows', text = '', icon: ic = 'info', buttons = ['OK'], sound }) {
  if (sound !== false) Sound.play(sound || { error: 'chord', warning: 'chord', question: 'question', info: 'ding' }[ic] || 'ding');
  return dialog({ title, parent, center: !parent }, w => h('div.dlg', { style: { padding: '12px 12px 11px', 'max-width': Math.min(400, Screen.w - 10) + 'px' } },
    h('div.row.top', { style: { gap: '14px', 'min-height': '34px', 'align-items': 'center' } }, ic && img(ic), h('div', { style: { 'white-space': 'pre-line', 'user-select': 'text', 'overflow-wrap': 'anywhere' } }, text)),
    h('div.btns', { style: { 'justify-content': 'center' } }, buttons.map((b, i) => btn(b, () => w.done(plain(b)), { def: !i, focus: !i })))));
}
function promptbox({ parent, title, text, value = '', icon: ic }) {
  return dialog({ title, parent, center: !parent }, w => {
    const f = field(value, { 'data-focus': '' }); setTimeout(() => f.select());
    return h('div.dlg', { style: { width: '320px' } }, h('div.row.top', ic && img(ic), h('div.col.grow', h('div', { style: { 'white-space': 'pre-line' } }, text), f)), h('div.btns', btn('OK', () => w.done(f.value), { def: true }), btn('Cancel', () => w.close())));
  });
}
function about(parent, name, ic, extra = '') {
  return dialog({ title: 'About ' + name, parent }, w => h('div.dlg', { style: { width: '320px' } },
    logoStrip(300, 64), h('div.row.top', { style: { gap: '14px' } }, img(ic), h('div.col.grow', h('div', name), h('div', 'Clawdows 98 (Build 4.10.1998)'), h('div', extra || 'Made for fun, out of divs.'), hr(), h('div', 'This product is licensed to:'), h('div', { style: { 'padding-left': '10px' } }, Settings.user), hr(),
      h('div.row', { style: { 'justify-content': 'space-between' } }, h('span', 'Physical memory available:'), h('span', '64,948 KB')), h('div.row', { style: { 'justify-content': 'space-between' } }, h('span', 'System resources:'), h('span', clamp(96 - WM.list.length * 4, 3, 96) + '% free')))),
    h('div.btns', btn('OK', () => w.close(), { def: true, focus: true }))));
}

/* The logo: a Clawd in four colours, trailing pixels as it flies. */
function logo(size = 4, trail = true) {
  const g = new Pixels(trail ? 27 : 15, 11), c = (x, y) => y < 5 ? (x < 7 ? '#e8402c' : '#3aa845') : (x < 7 ? '#2e6fe0' : '#f8c020'), wave = x => Math.sin((x + 1) / 17 * 6.283) > 0 ? 1 : 0, ox = trail ? 12 : 0;
  CLAWD.forEach((r, y) => [...r].forEach((p, x) => { if (p !== '.') g.px(ox + x, y + wave(x), p === 'k' ? 'k' : c(x, y)); }));
  if (trail) for (let y = 0; y < 8; y++) for (let x = 0; x < 11; x++) if ((x * 7 + y * 5) % 11 < x * .95 && (x + y) % 2) g.px(x, y + wave(x - 12), c(0, y));
  const big = new Pixels(g.w * size, g.h * size).blit(g.canvas, 0, 0, g.w * size, g.h * size); return big.canvas;
}
function logoStrip(w, H) {
  const g = new Pixels(w, H); g.blit(Wallpapers.Clouds(), 0, -40, 256, 256).blit(Wallpapers.Clouds(), 256, -40, 256, 256);
  const l = logo(4); g.c.drawImage(l, 14, (H - l.height) / 2);
  g.c.fillStyle = '#000'; g.c.font = '700 33px "Clawdows Sans"'; g.c.textBaseline = 'middle'; g.c.fillText('Clawdows', 128, H / 2 + 1); g.c.fillStyle = '#d02020'; g.c.font = '22px "Clawdows Sans"'; g.c.fillText('98', 128 + 162, H / 2 - 4);
  return h('div', { style: { 'box-shadow': 'var(--thin-down)', padding: '1px', width: w + 2 + 'px', 'max-width': '100%', overflow: 'hidden' } }, g.canvas);
}

/* Tooltips for anything with data-tip */
{
  let tip, timer;
  const kill = () => { clearTimeout(timer); tip?.remove(); tip = null; };
  document.addEventListener('pointerover', e => {
    const t = e.target.closest?.('[data-tip]'); kill(); if (!t || e.pointerType !== 'mouse') return;
    let p = Screen.at(e); const mv = ev => { p = Screen.at(ev); }; t.addEventListener('pointermove', mv);
    timer = setTimeout(() => { t.removeEventListener('pointermove', mv); if (!t.isConnected || !t.dataset.tip) return; tip = h('div.tip', t.dataset.tip); Screen.el.append(tip); tip.style.left = clamp(p.x, 2, Screen.w - tip.offsetWidth - 2) + 'px'; tip.style.top = (p.y + 40 > Screen.h ? p.y - 22 : p.y + 20) + 'px'; }, 600);
  });
  document.addEventListener('pointerdown', kill, true);
}
