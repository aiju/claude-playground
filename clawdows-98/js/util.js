'use strict';
/* Small helpers everything else leans on. */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const rnd = n => Math.floor(Math.random() * n);
const pick = a => a[rnd(a.length)];
const pad2 = n => String(n).padStart(2, '0');

/* h('div.cls#id', {props}, ...children) */
function h(spec, props, ...kids) {
  if (props instanceof Node || typeof props !== 'object' || Array.isArray(props) || props === null) { kids.unshift(props); props = {}; }
  const [, tag, rest] = spec.match(/^([a-z0-9]*)(.*)$/i);
  const el = document.createElement(tag || 'div');
  for (const m of rest.matchAll(/([.#])([\w-]+)/g)) m[1] === '.' ? el.classList.add(m[2]) : (el.id = m[2]);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'style' && typeof v === 'object') for (const [p, q] of Object.entries(v)) el.style.setProperty(p, q);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k.startsWith('data-') || k.startsWith('aria-') || k === 'for' || k === 'role') el.setAttribute(k, v);
    else if (k in el) el[k] = v; else el.setAttribute(k, v);
  }
  el.append(...kids.flat(9).filter(x => x != null && x !== false));
  return el;
}
const img = (name, size = 32) => h('img.ico', { src: icon(name, size), width: size, height: size, alt: '', draggable: false });

/* "&File" -> F underlined, as the Alt key would want it */
function amp(text) {
  const i = text.indexOf('&');
  if (i < 0 || i === text.length - 1 || text[i + 1] === ' ') return [text];
  return [text.slice(0, i), h('u', text[i + 1]), text.slice(i + 2)];
}
const plain = text => text.replace(/&(?=\S)/, '');

/* Settings live in this browser only. Storage may be missing, so never rely on it. */
const Store = {
  get(key, fallback) { try { const v = localStorage.getItem('clawdows98.' + key); return v == null ? fallback : JSON.parse(v); } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem('clawdows98.' + key, JSON.stringify(value)); return true; } catch { return false; } },
  wipe() { try { Object.keys(localStorage).filter(k => k.startsWith('clawdows98.')).forEach(k => localStorage.removeItem(k)); } catch { /* fine */ } },
};
const Settings = Object.assign({
  scheme: 'Clawdows Standard', wallpaper: '(None)', wallMode: 'Tile', saver: 'Flying Clawds', saverWait: 5, scale: 0,
  volume: 70, mute: false, sounds: true, fullDrag: true, animate: true, assistant: false, welcome: true, saverText: 'Clawdows 98', user: 'Clawd',
}, Store.get('settings', {}));
const saveSettings = () => Store.set('settings', Settings);

/* A very small event bus: Bus.on('fs', fn) */
const Bus = {
  map: {},
  on(ev, fn) { (this.map[ev] ||= new Set()).add(fn); return () => this.map[ev].delete(fn); },
  emit(ev, ...a) { for (const f of [...(this.map[ev] || [])]) f(...a); },
};

/* The whole desktop is one element, scaled up by whole device pixels so the
   bitmap fonts stay sharp. Everything inside works in unscaled pixels. */
const Screen = {
  el: null, scale: 1, w: 800, h: 600,
  options() {
    const d = devicePixelRatio || 1, set = [];
    for (let k = Math.max(1, Math.round(d)); k <= d * 4 && k < 40; k++) if (innerWidth / (k / d) >= 310 || !set.length) set.push(k / d);
    return set;
  },
  auto() {
    const d = devicePixelRatio || 1;
    return Math.max(1, Math.floor(Math.min(innerWidth / 720, innerHeight / 500) * d + .001) / d);
  },
  fit() {
    this.scale = Settings.scale || this.auto();
    this.w = Math.floor(innerWidth / this.scale); this.h = Math.floor(innerHeight / this.scale);
    Object.assign(this.el.style, { width: this.w + 'px', height: this.h + 'px', transform: this.scale === 1 ? '' : `scale(${this.scale})` });
    Theme.cursors();
    Bus.emit('resize');
  },
  at(e) { return { x: e.clientX / this.scale, y: e.clientY / this.scale }; },
  rect(el) {
    const r = el.getBoundingClientRect(), s = this.scale;
    return { x: r.left / s, y: r.top / s, w: r.width / s, h: r.height / s, r: r.right / s, b: r.bottom / s };
  },
};

/* Follow the pointer until it is released. */
function drag(e, move, up) {
  const s = Screen.at(e), id = e.pointerId;
  const mv = ev => { if (ev.pointerId === id) { const p = Screen.at(ev); move?.(p.x - s.x, p.y - s.y, p, ev); } };
  const end = ev => {
    if (ev.pointerId !== id) return;
    for (const [t, f] of [['pointermove', mv], ['pointerup', end], ['pointercancel', end]]) window.removeEventListener(t, f, true);
    const p = Screen.at(ev); up?.(p.x - s.x, p.y - s.y, p, ev);
  };
  for (const [t, f] of [['pointermove', mv], ['pointerup', end], ['pointercancel', end]]) window.addEventListener(t, f, true);
}
/* Double click that also works for double taps. */
function onDouble(el, fn) {
  let last = 0, lx = 0, ly = 0;
  el.addEventListener('click', e => {
    const now = performance.now();
    if (now - last < 500 && Math.abs(e.clientX - lx) < 12 && Math.abs(e.clientY - ly) < 12) { last = 0; fn(e); }
    else { last = now; lx = e.clientX; ly = e.clientY; }
  });
}
/* Buttons that repeat while held (scroll arrows, spinners) */
function repeat(el, fn) {
  el.addEventListener('pointerdown', e => {
    e.preventDefault(); fn();
    let t = setTimeout(function again() { fn(); t = setTimeout(again, 60); }, 400);
    const stop = () => { clearTimeout(t); window.removeEventListener('pointerup', stop); window.removeEventListener('pointercancel', stop); };
    window.addEventListener('pointerup', stop); window.addEventListener('pointercancel', stop);
  });
}
const busy = async (ms = 350, kind = 'busy') => { document.documentElement.classList.add(kind); await sleep(ms); document.documentElement.classList.remove(kind); };
const fmtSize = n => n < 1024 ? n + ' bytes' : n < 1048576 ? Math.ceil(n / 1024).toLocaleString('en') + 'KB' : (n / 1048576).toFixed(1) + 'MB';
const fmtDate = t => { const d = new Date(t); return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${pad2(d.getFullYear() % 100)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
const fmtTime = (d = new Date()) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
