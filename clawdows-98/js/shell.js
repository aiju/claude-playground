'use strict';
/* ================= programs and files ================= */
const APPS = {};
const app = (id, def) => { APPS[id] = def; };
function launch(id, arg) {
  const a = APPS[id]; if (!a) return msgbox({ title: 'Clawdows', icon: 'error', text: `Cannot find the program '${id}'.` });
  if (!a.quick) busy(300 + rnd(250)); return a.open(arg);
}
const TYPES = {
  txt: ['Text Document', 'text', 'notepad'], ini: ['Configuration Settings', 'text', 'notepad'], inf: ['Setup Information', 'text', 'notepad'], sys: ['System file', 'app', null], log: ['Text Document', 'text', 'notepad'],
  bmp: ['Bitmap Image', 'image', 'paint'], mid: ['MIDI Sequence', 'sound', 'media'], wav: ['Wave Sound', 'sound', 'media'], bas: ['BASIC Program', 'basic', 'basic'], htm: ['HTML Document', 'html', 'web'], bat: ['MS-DOS Batch File', 'bat', 'dos'],
  exe: ['Application', 'app', null], com: ['MS-DOS Application', 'dos', null], dll: ['Application Extension', 'bat', null], vxd: ['Virtual device driver', 'bat', null], scr: ['Screen Saver', 'screensaver', null], lnk: ['Shortcut', 'app', null],
};
function iconFor(path, node = FS.get(path)) {
  if (!node) return 'app';
  if (node.link) { const t = FS.get(node.link); return (t ? iconFor(node.link, t) : 'app') + '@lnk'; }
  if (node.drive) return node.drive;
  if (node.d) return FS.same(path, FS.HOME) ? 'documents' : FS.same(path, FS.BIN) ? (Object.keys(node.d).length ? 'recyclefull' : 'recycle') : 'folder';
  if (node.app) return APPS[node.app]?.icon || 'app';
  return TYPES[FS.ext(path)]?.[1] || 'app';
}
const typeOf = (path, n) => n.drive ? { hdd: 'Local Disk', floppy: '3½ Inch Floppy Disk', cdrom: 'CD-ROM Disc' }[n.drive] : n.d ? 'File Folder' : n.link ? 'Shortcut' : TYPES[FS.ext(path)]?.[0] || (FS.ext(path).toUpperCase() + ' File').trim();
const shownName = (name, node) => node.link ? name.replace(/\.lnk$/i, '') : name;
const driveName = l => ({ 'A:': '3½ Floppy (A:)', 'C:': '(C:)', 'D:': 'Clawd98_se (D:)' })[l];

function remember(path) { const r = Store.get('recent', []).filter(p => !FS.same(p, path)); r.unshift(path); Store.set('recent', r.slice(0, 15)); }
async function floppyError(parent) {
  busy(900, 'wait'); await sleep(900);
  while (await msgbox({ parent, title: '3½ Floppy (A:)', icon: 'error', text: 'A:\\ is not accessible.\n\nThe device is not ready.', buttons: ['&Retry', '&Cancel'] }) === 'Retry') { busy(700, 'wait'); await sleep(700); }
}
async function openPath(path, opt = {}) {
  path = path.trim().replace(/^"|"$/g, '');
  if (/^[a-z]:\\(con|nul|aux)\\(con|nul|aux)/i.test(path)) return bluescreen();
  if (/^a:/i.test(path)) return floppyError(opt.parent);
  const n = FS.get(path);
  if (!n) return msgbox({ parent: opt.parent, title: path, icon: 'error', text: `Cannot find the file '${path}' (or one of its components). Make sure the path and filename are correct and that all required libraries are available.` });
  if (n.link) return FS.get(n.link) ? openPath(n.link, opt) : msgbox({ parent: opt.parent, title: 'Missing Shortcut', icon: 'find', text: `Clawdows is searching for ${FS.base(n.link)}. To locate the file yourself, look very hard.\n\nIt isn't there any more.` });
  if (n.d) return opt.into ? opt.into(FS.real(path)) : launch('explorer', FS.real(path));
  if (n.app) return launch(n.app, n.arg ?? opt.arg);
  if (n.wav) return Sound.play(n.wav), launch('media', path);
  const t = TYPES[FS.ext(path)];
  if (n.junk || !t?.[2]) {
    if (n.junk && FS.ext(path) === 'exe') return msgbox({ parent: opt.parent, title: path, icon: 'error', text: `${path}\n\nis not a valid Clawd32 application.` });
    if (n.junk) return msgbox({ parent: opt.parent, title: 'Open With', icon: 'question', text: `Clawdows does not know what to do with '${FS.base(path)}', and would rather you left it alone.` });
    return launch('notepad', path);
  }
  remember(FS.real(path)); return launch(t[2], FS.real(path));
}
/* What Start > Run and the DOS prompt both understand */
const ALIASES = { notepad: 'notepad', write: 'notepad', edit: 'notepad', calc: 'calc', mspaint: 'paint', pbrush: 'paint', winmine: 'mines', sol: 'solitaire', explorer: 'explorer', command: 'dos', cmd: 'dos', control: 'control', defrag: 'defrag', iexplore: 'web', netscape: 'web', navigatr: 'web', mplayer: 'media', qbasic: 'basic', basic: 'basic', gwbasic: 'basic', ski: 'ski', clawd: 'clawd', clippy: 'clawd', taskman: 'taskman', winver: 'winver', 'desk.cpl': 'display', 'timedate.cpl': 'datetime', 'mmsys.cpl': 'sounds', 'sysdm.cpl': 'system', welcome: 'welcome', scandisk: 'defrag' };
function runLine(line) {
  line = line.trim(); if (!line) return true;
  if (/^(https?:\/\/|www\.)/i.test(line)) { launch('web', line); return true; }
  const m = line.match(/^"([^"]+)"\s*(.*)$/) || line.match(/^(\S+)\s*(.*)$/), id = ALIASES[m[1].toLowerCase().replace(/\.(exe|com)$/, '')];
  if (id) { launch(id, m[2].replace(/"/g, '') || undefined); return true; }
  for (const c of [line, m[1], ...['', '.EXE', '.COM'].flatMap(x => ['C:\\WINDOWS\\' + m[1] + x, 'C:\\WINDOWS\\COMMAND\\' + m[1] + x])]) if (/^[a-z]:/i.test(c) && (FS.get(c) || /^a:/i.test(c) || /\\(con|nul|aux)\\(con|nul|aux)/i.test(c))) { openPath(c); return true; }
  return false;
}

/* ================= icon views (desktop and folders) ================= */
const Clip = { op: null, paths: [] };
class IconView {
  /* opt: free, mode, items(), dir(), menu() background menu, extra(item) extra menu items, onsel, into(path), win */
  constructor(opt) {
    this.opt = opt; this.sel = new Set(); this.sort = 'name';
    this.el = h('div.iv', { tabIndex: 0, id: opt.id });
    if (opt.free) this.el.classList.add('free'); this.el._view = this;
    this.setMode(opt.free ? 'free' : opt.mode || 'large');
    this.el.addEventListener('pointerdown', e => this.down(e));
    this.el.addEventListener('contextmenu', e => {
      const it = this.at(e); if (!it) { this.select([]); Menus.popup(opt.menu(this), e); return; }
      if (!this.sel.has(it.id)) this.select([it.id]); Menus.popup(this.itemMenu(it), e);
    });
    this.el.addEventListener('keydown', e => this.key(e)); this.ready = true;
  }
  setMode(m) { this.mode = m; if (!this.opt.free) { this.el.className = 'iv scroll ' + m; } this.refresh(); }
  at(e) { const t = e.target.closest('.it'); return t && this.el.contains(t) ? this.items.find(i => i.el === t) : null; }
  refresh() {
    const o = this.opt; this.items = o.items(this); const small = this.mode === 'list' || this.mode === 'details';
    if (this.sort !== 'name' && !o.free) { const k = { size: i => i.node ? FS.size(i.node) : 0, type: i => i.type || '', date: i => i.node?.t || 0 }[this.sort]; this.items.sort((a, b) => k(a) < k(b) ? -1 : k(a) > k(b) ? 1 : 0); }
    if (this.rev && !o.free) this.items.reverse();
    this.sel = new Set([...this.sel].filter(id => this.items.some(i => i.id === id)));
    const kids = this.items.map(i => {
      const src = icon(i.icon, small ? 16 : 32), pic = h('div.pic', { style: { '--ico': `url(${src})` } }, h('img', { src, width: small ? 16 : 32, height: small ? 16 : 32, alt: '', draggable: false })), lab = h('div.lab', i.name);
      i.el = this.mode === 'details' ? h('div.it', h('div.name', pic, lab), h('div.num', i.node && !i.node.d && i.node.size !== 1 ? Math.max(1, Math.ceil(FS.size(i.node) / 1024)) * (FS.size(i.node) ? 1 : 0) + 'KB' : ''), h('div', i.type || ''), h('div', i.node?.t ? fmtDate(i.node.t) : '')) : h('div.it', pic, lab);
      if (Clip.op === 'cut' && Clip.paths.includes(i.path)) i.el.classList.add('cut'); i.lab = lab; return i.el;
    });
    if (this.mode === 'details') kids.unshift(h('div.head', [['Name', 'name'], ['Size', 'size'], ['Type', 'type'], ['Modified', 'date']].map(([l, k]) => h('div', { onclick: () => { this.rev = this.sort === k && !this.rev; this.sort = k; this.refresh(); } }, l))));
    this.el.replaceChildren(...kids); if (o.free) this.layout(); this.paint();
  }
  /* the desktop remembers where things were put */
  layout() {
    const pos = Store.get('icons', {}), H = $('#desktop').offsetHeight || Screen.h - 28, W = Screen.w, taken = new Set(), cw = 75, ch = 75, rows = Math.max(1, Math.floor((H - 2) / ch));
    const cell = (x, y) => Math.round(x / cw) + ',' + Math.round(y / ch);
    this.items.forEach(i => { const p = pos[i.id]; if (p) { i.x = clamp(p[0], 0, W - 60); i.y = clamp(p[1], 0, H - 50); taken.add(cell(i.x, i.y)); } });
    let k = 0; this.items.forEach(i => { if (!pos[i.id]) { while (taken.has(Math.floor(k / rows) + ',' + k % rows)) k++; i.x = Math.floor(k / rows) * cw; i.y = k % rows * ch + 2; k++; } i.el.style.left = i.x + 'px'; i.el.style.top = i.y + 'px'; });
  }
  paint() { this.items.forEach(i => { i.el.classList.toggle('sel', this.sel.has(i.id)); i.el.classList.toggle('cur', this.cur === i.id && this.sel.has(i.id)); }); if (this.ready) this.opt.onsel?.(this.selected()); }
  selected() { return this.items.filter(i => this.sel.has(i.id)); }
  select(ids) { this.sel = new Set(ids); if (ids.length) this.cur = ids[ids.length - 1]; this.paint(); }
  open(i) { i.open ? i.open() : openPath(i.path, { into: this.opt.into, parent: this.opt.win?.() }); }
  down(e) {
    if (e.target.tagName === 'INPUT' || e.target.closest('.head')) return;
    const box = this.el.getBoundingClientRect(); if (e.clientX - box.left > this.el.clientWidth * Screen.scale || e.clientY - box.top > this.el.clientHeight * Screen.scale) return;   // scroll bar
    if (this.opt.free) { WM.focus(null); this.el.focus({ preventScroll: true }); }
    const it = this.at(e), multi = e.ctrlKey || e.metaKey;
    if (e.button) return;
    if (it) {
      const now = performance.now(), twice = this.last?.id === it.id && now - this.last.t < 500; this.last = { id: it.id, t: twice ? 0 : now };
      if (multi) { this.sel.has(it.id) ? this.sel.delete(it.id) : this.sel.add(it.id); this.cur = it.id; this.paint(); }
      else if (e.shiftKey && this.cur) { const a = this.items.findIndex(i => i.id === this.cur), b = this.items.indexOf(it), c = this.cur; this.select(this.items.slice(Math.min(a, b), Math.max(a, b) + 1).map(i => i.id)); this.cur = c; }
      else if (!this.sel.has(it.id)) this.select([it.id]);
      if (twice && !multi) { const open = ev => { window.removeEventListener('pointerup', open); this.select([it.id]); this.open(it); }; window.addEventListener('pointerup', open); return; }
      if (e.pointerType === 'mouse' || this.opt.free) this.dragItems(e, it, multi);
    } else {
      if (!multi) this.select([]);
      if (e.pointerType !== 'mouse') return;
      const r = Screen.rect(this.el), s = Screen.at(e), x0 = s.x - r.x + this.el.scrollLeft, y0 = s.y - r.y + this.el.scrollTop, keep = new Set(this.sel); let band;
      drag(e, (dx, dy) => {
        if (!band) { if (Math.abs(dx) + Math.abs(dy) < 4) return; band = h('div.band'); this.el.append(band); }
        const x1 = clamp(x0 + dx, 0, Math.max(r.w, this.el.scrollWidth)), y1 = clamp(y0 + dy, 0, Math.max(r.h, this.el.scrollHeight) - 1), x = Math.min(x0, x1), y = Math.min(y0, y1), w = Math.abs(x1 - x0), H = Math.abs(y1 - y0);
        Object.assign(band.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: H + 'px' });
        this.sel = new Set([...keep, ...this.items.filter(i => i.el.offsetLeft < x + w && i.el.offsetLeft + i.el.offsetWidth > x && i.el.offsetTop < y + H && i.el.offsetTop + i.el.offsetHeight > y).map(i => i.id)]); this.paint();
      }, () => band?.remove());
    }
  }
  dragItems(e, it, multi) {
    let g, over; const start = this.selected(), src = Screen.rect(it.el);
    const target = ev => {
      if (g) g.style.display = 'none'; const t = document.elementFromPoint(ev.clientX, ev.clientY); if (g) g.style.display = '';
      const row = t?.closest('.it'), v = t?.closest('.iv')?._view; let i = row && v?.items.find(q => q.el === row);
      if (i && start.some(s => s.el === i.el)) i = null;
      const folder = i && (i.bin ? FS.BIN : i.node?.d && i.path); if (folder) return { dir: folder, el: i.el };
      return v ? { dir: v.opt.dir?.(), view: v } : {};
    };
    drag(e, (dx, dy, p, ev) => {
      if (!g) { if (Math.abs(dx) + Math.abs(dy) < 5) return; g = h('div.dragghost', start.map(i => { const c = i.el.cloneNode(true), r = Screen.rect(i.el); Object.assign(c.style, { position: 'absolute', left: r.x - src.x + 'px', top: r.y - src.y + 'px', width: r.w + 'px' }); return c; })); g.classList.add('iv', this.opt.free ? 'free' : this.mode); g.style.overflow = 'visible'; Screen.el.append(g); }
      g.style.left = src.x + dx + 'px'; g.style.top = src.y + dy + 'px';
      const t = target(ev); over?.classList.remove('drop'); over = t.el; over?.classList.add('drop');
    }, (dx, dy, p, ev) => {
      over?.classList.remove('drop');
      if (!g) { if (!multi && this.sel.size > 1 && !ev.shiftKey) this.select([it.id]); return; }
      const t = target(ev); g.remove(); this.last = null;
      if (t.view === this) { if (this.opt.free) { const pos = Store.get('icons', {}); start.forEach(i => { pos[i.id] = [Math.round(i.x + dx), Math.round(i.y + dy)]; }); Store.set('icons', pos); this.layout(); } return; }
      const paths = start.filter(i => i.path && !i.fixed).map(i => i.path);
      if (!t.dir || !paths.length) return;
      if (t.dir === FS.BIN) { trash(paths, true); return; }
      transfer(paths, t.dir, ev.ctrlKey ? 'copy' : 'move', this.opt.win?.());
    });
  }
  rename(i) {
    if (!i?.path || i.fixed) return; const f = h('input', { value: i.name, spellcheck: false, id: 'rename' }); i.lab.replaceChildren(f); f.focus(); const dot = i.name.lastIndexOf('.'); f.setSelectionRange(0, dot > 0 && !i.node.d ? dot : i.name.length); let done = false;
    const end = async ok => {
      if (done) return; done = true; const v = f.value.trim();
      if (ok && v && v !== i.name) {
        const bad = FS.bad(v), full = i.node.link ? v + '.lnk' : v;
        if (bad) await msgbox({ title: 'Rename', icon: 'error', text: bad });
        else if (!FS.rename(i.path, full)) await msgbox({ title: 'Error Renaming File', icon: 'error', text: `Cannot rename ${i.name}: A file with the name you specified already exists. Specify a different filename.` });
        else { const id = FS.join(FS.parent(i.path), full), pos = Store.get('icons', {}); if (pos[i.id]) { pos[id] = pos[i.id]; delete pos[i.id]; Store.set('icons', pos); } this.sel = new Set([id]); }
      }
      this.refresh();
    };
    f.addEventListener('blur', () => end(true)); f.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') end(true); if (e.key === 'Escape') end(false); }); f.addEventListener('pointerdown', e => e.stopPropagation());
  }
  key(e) {
    if (e.target.tagName === 'INPUT') return;
    const s = this.selected(), n = this.items.length, c = e.ctrlKey || e.metaKey;
    const go = () => { const i = this.items.find(q => q.id === this.cur); i?.el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); };
    if (/^Arrow/.test(e.key) && n) {
      const cur = this.items.find(i => i.id === this.cur && this.sel.has(i.id)); if (!cur) { this.select([this.items[0].id]); return e.preventDefault(); }
      const a = cur.el, dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; let best, bd = 1e9;
      for (const i of this.items) { const dx = i.el.offsetLeft - a.offsetLeft, dy = i.el.offsetTop - a.offsetTop, f = dx * dir[0] + dy * dir[1], side = Math.abs(dx * dir[1]) + Math.abs(dy * dir[0]); if (f > 3 && f + side * 3 < bd) { bd = f + side * 3; best = i; } }
      if (best) { this.select([best.id]); go(); } e.preventDefault();
    } else if (e.key === 'Enter' && s.length) { e.altKey ? s[0].path && properties(s[0].path) : s.forEach(i => this.open(i)); e.preventDefault(); e.stopPropagation(); }
    else if (e.key === 'Delete' && s.length) { trash(s.filter(i => i.path && !i.fixed).map(i => i.path), false, this.opt.win?.()); e.preventDefault(); e.stopPropagation(); }
    else if (e.key === 'F2') { this.rename(s[0]); e.preventDefault(); e.stopPropagation(); }
    else if (e.key === 'F5') { this.refresh(); e.preventDefault(); }
    else if (c && 'acxv'.includes(e.key.toLowerCase())) { const k = e.key.toLowerCase(); e.preventDefault(); e.stopPropagation(); if (k === 'a') this.select(this.items.map(i => i.id)); else if (k === 'v') paste(this.opt.dir?.(), this.opt.win?.()); else this.clip(k === 'x' ? 'cut' : 'copy'); }
    else if (e.key.length === 1 && !c && !e.altKey && e.key !== ' ') { const l = e.key.toLowerCase(), k = this.items.findIndex(i => i.id === this.cur), m = [...this.items.slice(k + 1), ...this.items.slice(0, k + 1)].find(i => i.name.toLowerCase().startsWith(l)); if (m) { this.select([m.id]); go(); } }
  }
  clip(op) { const p = this.selected().filter(i => i.path && !i.fixed).map(i => i.path); if (!p.length) return; Clip.op = op; Clip.paths = p; Bus.emit('fs', []); }
  itemMenu(i) {
    const s = this.selected(), files = s.filter(x => x.path && !x.fixed), extra = i.menu?.() || [], bin = this.opt.bin;
    if (bin) return [{ label: 'R&estore', bold: true, action: () => s.forEach(x => FS.unrecycle(x.path)) }, '-', { label: '&Delete', action: () => trash(files.map(x => x.path), false, this.opt.win?.()) }, '-', { label: 'P&roperties', action: () => properties(i.path) }];
    return [{ label: '&Open', bold: true, action: () => s.forEach(x => this.open(x)) }, ...(i.node?.d ? [{ label: '&Explore', action: () => launch('explorer', { path: i.path, tree: true }) }] : []), ...(i.node && FS.ext(i.path) === 'bmp' ? [{ label: 'Set As &Wallpaper', action: () => setWallpaper(i.path) }] : []), ...extra,
      ...(files.length ? ['-', { label: 'Se&nd To', items: [{ label: '3½ Floppy (A:)', icon: 'floppy', action: () => floppyError() }, { label: 'Desktop (create shortcut)', icon: 'showdesktop', action: () => files.forEach(x => shortcut(x.path, FS.DESK)) }, { label: 'My Documents', icon: 'documents', action: () => transfer(files.map(x => x.path), FS.HOME, 'copy') }] }, '-',
        { label: 'Cu&t', action: () => this.clip('cut') }, { label: '&Copy', action: () => this.clip('copy') }, '-', { label: 'Create &Shortcut', action: () => files.forEach(x => shortcut(x.path, this.opt.dir?.() || FS.DESK)) }, { label: '&Delete', action: () => trash(files.map(x => x.path), false, this.opt.win?.()) }, { label: 'Rena&me', action: () => this.rename(i) }] : []),
      ...(i.path || i.props ? ['-', { label: 'P&roperties', action: () => i.props ? i.props() : properties(i.path) }] : [])];
  }
}
const shortcut = (path, dir) => { const n = FS.unique(dir, 'Shortcut to ' + FS.base(path) + '.lnk'); FS.write(FS.join(dir, n), undefined, { link: path, size: 1 }); };
async function trash(paths, quiet, parent) {
  if (!paths.length) return;
  const sys = paths.find(p => FS.get(p)?.sys), inBin = paths.every(p => FS.within(p, FS.BIN)), one = FS.base(paths[0]);
  if (sys && !inBin) return msgbox({ parent, title: 'Error Deleting File', icon: 'error', text: `Cannot delete ${FS.base(sys)}: Access is denied.\n\nClawdows is rather attached to that one.` });
  if (!quiet || inBin) { const what = paths.length > 1 ? `these ${paths.length} items` : `'${one}'`; if (await msgbox({ parent, title: `Confirm ${paths.length > 1 ? 'Multiple File' : FS.isDir(paths[0]) ? 'Folder' : 'File'} Delete`, icon: 'recyclefull', text: inBin ? `Are you sure you want to delete ${what}?` : `Are you sure you want to send ${what} to the Recycle Bin?`, buttons: ['&Yes', '&No'] }) !== 'Yes') return; }
  Sound.play('recycle'); paths.forEach(p => FS.recycle(p));
}
async function emptyBin(parent) {
  const n = FS.list(FS.BIN).length; if (!n) return;
  if (await msgbox({ parent, title: n > 1 ? 'Confirm Multiple File Delete' : 'Confirm File Delete', icon: 'recyclefull', text: `Are you sure you want to delete ${n > 1 ? `these ${n} items` : `'${FS.list(FS.BIN)[0].name}'`}?`, buttons: ['&Yes', '&No'] }) === 'Yes') { Sound.play('recycle'); FS.empty(); }
}
/* the flying sheets of paper */
async function transfer(paths, dir, op, parent) {
  if (/^a:/i.test(dir)) return floppyError(parent);
  if (/^d:/i.test(dir)) return msgbox({ parent, title: 'Error Copying File', icon: 'error', text: 'Cannot create or replace file: The disc is write-protected.\n\nIt is, after all, a CD.' });
  const sys = op === 'move' && paths.find(p => FS.get(p)?.sys); if (sys) { if (FS.within(sys, 'D:')) op = 'copy'; else return shortcutInstead(sys, dir, parent); }
  if (paths.some(p => FS.within(dir, p))) return msgbox({ parent, title: 'Error Moving File', icon: 'error', text: 'The destination folder is a subfolder of the source folder.' });
  const big = paths.reduce((s, p) => s + FS.size(FS.get(p) || { data: '' }), 0) > 4000;
  if (big) {
    const w = new Win({ dialog: true, title: op === 'copy' ? 'Copying...' : 'Moving...', parent, center: true }), g = new Pixels(270, 46), bar = h('i', { style: { width: 0 } });
    w.body.append(h('div.dlg', { style: { width: '296px' } }, g.canvas, h('div', FS.base(paths[0])), h('div.row', h('div.progress.grow', bar), btn('Cancel', () => w.close()))));
    for (let i = 0; i <= 30 && !w.closed; i++) { g.c.clearRect(0, 0, 270, 46); g.blit(folderPic(false), 10, 10).blit(folderPic(true), 228, 10); for (let k = 0; k < 3; k++) { const t = (i / 12 + k / 3) % 1; g.rect(36 + t * 190, 24 - Math.sin(t * Math.PI) * 20, 10, 13, 'w').frame(36 + (t * 190 | 0), 24 - Math.sin(t * Math.PI) * 20 | 0, 10, 13, 'g', 'k'); } bar.style.width = i / 30 * 100 + '%'; await sleep(50); }
    if (w.closed) return; w.close(true);
  }
  paths.forEach(p => op === 'copy' ? FS.copy(p, dir) : FS.move(p, dir));
}
const folderPic = open => { const g = new Pixels(32); S.folder(g, 0, open); return g.canvas; };
async function shortcutInstead(path, dir, parent) { if (await msgbox({ parent, title: 'Shortcut', icon: 'question', text: `You cannot move or copy '${FS.base(path)}' to this location. Do you want to create a shortcut to the item instead?`, buttons: ['&Yes', '&No'] }) === 'Yes') shortcut(path, dir); }
async function paste(dir, parent) { if (!dir || !Clip.op) return; const { op, paths } = Clip; if (op === 'cut') Clip.op = null; await transfer(paths.filter(p => FS.get(p)), dir, op === 'cut' ? 'move' : 'copy', parent); }
function newItem(view, dir, kind) {
  const [name, data] = { folder: ['New Folder'], text: ['New Text Document.txt', ''], bmp: ['New Bitmap Image.bmp', ''], bas: ['New Program.bas', '10 PRINT "HELLO"\r\n20 GOTO 10\r\n'] }[kind], n = FS.unique(dir, name), p = FS.join(dir, n);
  if (/^d:/i.test(dir)) return transfer(['x'], dir, 'copy');
  kind === 'folder' ? FS.mkdir(p) : FS.write(p, data); view.select([p]); setTimeout(() => view.rename(view.items.find(i => i.id === p)));
}
const newMenu = (view, dir) => ({ label: 'Ne&w', items: [{ label: '&Folder', icon: 'folder', action: () => newItem(view, dir, 'folder') }, '-', { label: 'Text Document', icon: 'text', action: () => newItem(view, dir, 'text') }, { label: 'Bitmap Image', icon: 'image', action: () => newItem(view, dir, 'bmp') }, { label: 'BASIC Program', icon: 'basic', action: () => newItem(view, dir, 'bas') }] });
function setWallpaper(path, mode = 'Tile') { Settings.wallpaper = path; Settings.wallMode = mode; saveSettings(); Theme.wallpaper(); Shell.desk.el.classList.toggle('wall', path !== '(None)'); }

/* ================= desktop, task bar, start menu ================= */
const Shell = {
  build() {
    this.desk = new IconView({
      free: true, id: 'icons', dir: () => FS.DESK,
      items: () => [
        { id: '*computer', name: 'My Computer', icon: 'computer', open: () => launch('explorer', ''), props: () => launch('system') },
        { id: '*docs', name: 'My Documents', icon: 'documents', path: FS.HOME, node: FS.get(FS.HOME), fixed: true },
        { id: '*web', name: 'Clawdscape Navigator', icon: 'web', open: () => launch('web') },
        { id: '*net', name: 'Network Neighborhood', icon: 'network', open: async () => { busy(1200, 'wait'); await sleep(1200); msgbox({ title: 'Network Neighborhood', icon: 'error', text: 'Unable to browse the network.\n\nThe network is not accessible. The neighbours seem to be out.' }); } },
        { id: '*bin', name: 'Recycle Bin', icon: iconFor(FS.BIN), bin: true, open: () => launch('explorer', FS.BIN), menu: () => [{ label: 'Empty Recycle &Bin', disabled: !FS.list(FS.BIN).length, action: () => emptyBin() }] },
        ...FS.list(FS.DESK).map(f => ({ id: f.path, name: shownName(f.name, f.node), icon: iconFor(f.path, f.node), path: f.path, node: f.node, type: typeOf(f.path, f.node) })),
      ],
      menu: v => [{ label: 'Arrange &Icons', items: [{ label: 'by &Name', action: () => this.tidy() }, { label: 'by &Type', action: () => this.tidy() }, '-', { label: '&Line up', action: () => this.lineUp() }] }, { label: 'R&efresh', action: () => v.refresh() }, '-', { label: '&Paste', disabled: !Clip.op, action: () => paste(FS.DESK) }, '-', newMenu(v, FS.DESK), '-', { label: 'P&roperties', action: () => launch('display') }],
    });
    this.desk.el.style.cssText = 'position:absolute;inset:0;overflow:hidden';
    this.desk.el.classList.toggle('wall', Settings.wallpaper !== '(None)');
    $('#desktop').append(this.desk.el);
    const tb = (ic, tip, f) => h('button.tb', { 'data-tip': tip, 'aria-label': tip, tabIndex: -1, onclick: f }, img(ic, 16)), mini = new Pixels(16).blit(logo(1, false), 0, 2);
    this.startBtn = h('button#start.btn', { tabIndex: -1, 'data-tip': 'Click here to begin', onpointerdown: e => { if (e.button) return; e.preventDefault(); e.stopPropagation(); this.toggleStart(); } }, h('img', { src: mini.url(), width: 16, height: 16, alt: '' }), 'Start');
    this.vol = tb('sounds', 'Volume', () => this.volume()); this.clock = h('span'); this.tray = h('div#tray', this.vol, this.clock); this.vol.style.cssText = 'padding:0;min-width:16px';
    onDouble(this.clock, () => launch('datetime')); this.clock.dataset.tip = '';
    $('#taskbar').append(this.startBtn, h('div.tsep.qsep'), h('div.grip'), h('div#quick', tb('web', 'Launch Clawdscape Navigator', () => launch('web')), tb('showdesktop', 'Show Desktop', () => WM.showDesktop()), tb('media', 'Clawdows Media Player', () => launch('media'))), h('div.grip'), h('div#tasks'), this.tray);
    $('#taskbar').addEventListener('contextmenu', e => { if (e.target.closest('.task,#start')) return; Menus.popup([{ label: '&Cascade Windows', action: () => WM.arrange('cascade') }, { label: 'Tile Windows &Horizontally', action: () => WM.arrange('h') }, { label: 'Tile Windows V&ertically', action: () => WM.arrange('v') }, '-', { label: '&Minimize All Windows', action: () => WM.showDesktop() }, '-', { label: '&Task Manager...', action: () => launch('taskman') }, { label: 'Adjust &Date/Time', action: () => launch('datetime') }], e); });
    this.startBtn.addEventListener('contextmenu', e => Menus.popup([{ label: '&Open', bold: true, action: () => this.toggleStart() }, { label: '&Explore', action: () => launch('explorer', { path: 'C:\\', tree: true }) }, { label: '&Find...', action: () => launch('find') }], e));
    Bus.on('windows', () => this.tasks()); Bus.on('fs', () => this.desk.refresh()); Bus.on('resize', () => { this.desk.layout(); WM.list.forEach(w => { if (w.maxed) { w.el.style.width = Screen.w + 'px'; w.el.style.height = Screen.h - 28 + 'px'; w.opt.onresize?.(); } else w.move(clamp(w.x, 40 - w.el.offsetWidth, Screen.w - 40), clamp(w.y, 0, Math.max(0, Screen.h - 50))); }); });
    const tick = () => { const d = new Date(Date.now() + (Settings.clockSkew || 0)); this.clock.textContent = fmtTime(d); this.clock.dataset.tip = d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); }; tick(); setInterval(tick, 1000); this.tick = tick;
    this.icons(); this.idle();
  },
  key(e) { if (e.key === 'F5') e.preventDefault(); },
  icons() { this.vol.style.opacity = Settings.mute ? .4 : 1; },
  tidy() { Store.set('icons', {}); this.desk.layout(); },
  lineUp() { const p = {}; this.desk.items.forEach(i => { p[i.id] = [Math.round(i.x / 75) * 75, Math.round(i.y / 75) * 75 + 2]; }); Store.set('icons', p); this.desk.layout(); },
  tasks() {
    const box = $('#tasks'), ws = WM.list.filter(w => !w.parent && w.opt.task !== false && !(w.opt.dialog && !w.opt.task));
    ws.forEach(w => {
      if (!w.task) {
        w.task = h('button.task', { tabIndex: -1, onclick: () => { if (w.min) w.restore(); else if (WM.active === w || WM.active?.parent === w) w.opt.min === false ? null : w.minimize(); else WM.focus(w); } }, h('img', { width: 16, height: 16, alt: '' }), h('span'));
        w.task.addEventListener('contextmenu', e => Menus.popup(w.sysMenu(), e));
      }
      w.task.firstChild.src = icon(w.icon || 'app', 16); w.task.lastChild.textContent = w.title; w.task.dataset.tip = w.title;
      let a = WM.active; while (a?.parent) a = a.parent; w.task.classList.toggle('on', a === w && !w.min);
    });
    const els = ws.map(w => w.task); if (els.length !== box.children.length || els.some((x, i) => box.children[i] !== x)) box.replaceChildren(...els);
  },
  volume() {
    const r = Screen.rect(this.vol), old = $('#volpop'); if (old) return old.remove();
    const s = h('input', { type: 'range', id: 'vol', min: 0, max: 100, value: Settings.volume, 'aria-label': 'Volume', oninput: () => { Settings.volume = +s.value; Sound.init(); Sound.level(); }, onchange: () => { saveSettings(); Sound.play('ding'); }, style: { width: '96px', transform: 'rotate(-90deg)', position: 'absolute', left: '-6px', top: '62px' } });
    const p = h('div#volpop.win', { style: { width: '84px', height: '164px', 'z-index': 60000 } }, h('div', { style: { 'text-align': 'center', 'padding-top': '6px' } }, 'Volume'), s, h('div', { style: { position: 'absolute', bottom: '8px', left: '18px' } }, check('&Mute', Settings.mute, v => { Settings.mute = v; saveSettings(); Sound.level(); this.icons(); })));
    Screen.el.append(p); p.style.left = Math.min(r.x - 40, Screen.w - 88) + 'px'; p.style.top = Screen.h - 28 - 166 + 'px';
    const out = e => { if (!p.contains(e.target) && !this.vol.contains(e.target)) { p.remove(); window.removeEventListener('pointerdown', out, true); } }; window.addEventListener('pointerdown', out, true);
  },
  toggleStart() {
    if (Menus.stack.length && this.startBtn.classList.contains('on')) return Menus.close();
    Sound.init(); WM.focus(null); this.startBtn.classList.add('on');
    const a = (label, ic, id, arg) => ({ label, icon: ic, action: () => launch(id, arg) }), recent = Store.get('recent', []).filter(p => FS.get(p));
    const banner = h('div.banner'), items = [
      { ...a('Clawdows Update', 'web', 'web', 'http://www.clawdows98.com/update') }, '-',
      { label: '&Programs', icon: 'programs', items: [
        { label: 'Accessories', icon: 'programs', items: [
          { label: 'Entertainment', icon: 'programs', items: [a('Media Player', 'media', 'media')] },
          { label: 'System Tools', icon: 'programs', items: [a('Disk Defragmenter', 'defrag', 'defrag'), a('System Information', 'system', 'system'), a('Task Manager', 'app', 'taskman')] },
          a('Calculator', 'calc', 'calc'), a('Notepad', 'notepad', 'notepad'), a('Paint', 'paint', 'paint')] },
        { label: 'Games', icon: 'programs', items: [a('Minesweeper', 'mines', 'mines'), a('Ski', 'ski', 'ski'), a('Solitaire', 'solitaire', 'solitaire')] },
        { label: 'Screen Savers', icon: 'programs', items: Object.keys(Savers).map(s => a(s, 'screensaver', 'saver', s)) },
        { label: 'StartUp', icon: 'programs', items: [a('Welcome to Clawdows 98', 'help', 'welcome')] },
        a('Clawd Assistant', 'clawd', 'clawd'), a('Clawdscape Navigator', 'web', 'web'), a('MS-DOS Prompt', 'dos', 'dos'), a('QBasic', 'basic', 'basic'), a('Clawdows Explorer', 'folder', 'explorer', { path: 'C:\\', tree: true })] },
      { label: 'F&avorites', icon: 'favorites', items: Sites.favorites.map(([n, u]) => a(n, 'html', 'web', u)) },
      { label: '&Documents', icon: 'documents', items: [{ label: 'My Documents', icon: 'documents', action: () => launch('explorer', FS.HOME) }, '-', ...(recent.length ? recent.map(p => ({ label: FS.base(p).replace(/&/g, '& '), icon: iconFor(p), action: () => openPath(p) })) : [{ label: '(Empty)', disabled: true }])] },
      { label: '&Settings', icon: 'settings', items: [a('&Control Panel', 'control', 'control'), a('&Taskbar and Start Menu...', 'showdesktop', 'taskbar'), '-', a('Clawdows Update...', 'web', 'web', 'http://www.clawdows98.com/update')] },
      { label: '&Find', icon: 'find', items: [a('&Files or Folders...', 'find', 'find'), { label: 'On the &Internet...', icon: 'web', action: () => launch('web', 'http://www.altaclawda.com/') }] },
      a('&Help', 'help', 'help'), a('&Run...', 'run', 'run'), '-',
      { label: `&Log Off ${Settings.user}...`, icon: 'logoff', action: () => this.logoff() }, { label: 'Sh&ut Down...', icon: 'shutdown', action: () => this.shutdown() }];
    const m = Menus.open(items, 2, Screen.h - 25, { cls: 'start', up: true, banner, big: false, onclose: () => this.startBtn.classList.remove('on') });
    m.rows.forEach((r, i) => { if (r) { const im = $('.ico', r); im.src = icon(items[i].icon, 32); im.width = im.height = 24; im.style.imageRendering = 'auto'; } });
    if (Screen.h < 460) $$('.mi', m.el).forEach(r => { r.style.height = '24px'; const im = $('.ico', r); im.src = icon(items[m.rows.indexOf(r)].icon, 16); im.style.cssText = 'width:16px;height:16px;left:8px;top:4px'; });
    const H = m.el.offsetHeight; m.el.style.top = Math.max(0, Screen.h - 25 - H) + 'px';
    const g = new Pixels(21, 170); g.c.translate(2, 166); g.c.rotate(-Math.PI / 2); g.c.textBaseline = 'top'; g.c.fillStyle = '#c0c0c0'; g.c.font = '700 22px "Clawdows Sans"'; g.c.fillText('Clawdows', 0, -4); const w = g.c.measureText('Clawdows').width; g.c.fillStyle = '#fff'; g.c.font = '22px "Clawdows Sans"'; g.c.fillText('98', w + 3, -4); banner.append(g.canvas);
  },
  async logoff() { if (await msgbox({ title: 'Log Off Clawdows', icon: 'logoff', text: 'Are you sure you want to log off?', buttons: ['&Yes', '&No'] }) === 'Yes') { if (await this.closeAll()) Boot.login(); } },
  async closeAll() { for (const w of [...WM.list].reverse()) if (!(await w.close())) return false; return true; },
  async shutdown() {
    const dim = h('div', { style: { position: 'absolute', inset: 0, 'z-index': 70000, background: 'conic-gradient(#000 25%,transparent 0 50%,#000 0 75%,transparent 0) 0 0/2px 2px' } }); Screen.el.append(dim); const z = WM.z; WM.z = 80000; WM.root.style.zIndex = 80000;
    let c = 'off'; const r = await dialog({ title: 'Shut Down Clawdows', center: true, icon: 'shutdown' }, w => h('div.dlg', { style: { width: '290px' } }, h('div.row.top', { style: { gap: '16px' } }, img('shutdown'), h('div.col', h('div', 'What do you want the computer to do?'), radios([['standby', '&Stand by'], ['off', '&Shut down'], ['restart', '&Restart'], ['dos', 'Restart in &MS-DOS mode']], c, v => { c = v; }))), h('div.btns', btn('OK', () => w.done(true), { def: true, focus: true }), btn('Cancel', () => w.close()), btn('&Help', () => msgbox({ parent: w, title: 'Help', icon: 'info', text: 'If you shut down, the computer will tell you it is now safe to turn off your computer.\n\nIt was always safe. It just likes to be asked.' })))));
    dim.remove(); WM.z = z; WM.root.style.zIndex = ''; if (!r) return;
    if (c === 'standby') return Boot.standby(); if (await this.closeAll()) Boot.down(c);
  },
  idle() {
    let last = Date.now(); const bump = () => { last = Date.now(); }; for (const t of ['pointermove', 'pointerdown', 'keydown', 'wheel']) window.addEventListener(t, bump, { capture: true, passive: true });
    setInterval(() => { if (Settings.saver !== '(None)' && Date.now() - last > Settings.saverWait * 60000 && !Bus.modal && !Player.playing && !document.hidden) { bump(); launch('saver', Settings.saver); } }, 5000);
  },
};
