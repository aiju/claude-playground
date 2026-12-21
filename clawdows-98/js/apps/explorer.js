'use strict';
/* Folder windows, properties, open/save dialogs and Find. */
const PLACES = { '': ['My Computer', 'computer'], '::control': ['Control Panel', 'control'] };
const placeName = p => PLACES[p]?.[0] || (FS.same(p, FS.BIN) ? 'Recycle Bin' : FS.parts(p).length === 1 ? driveName(p.slice(0, 2).toUpperCase()) : FS.base(p));
const placeIcon = p => PLACES[p]?.[1] || iconFor(p);
const CONTROL = [['Add/Remove Programs', 'addremove', 'addremove', 'Installs programs. Mostly the other way round.'], ['Clawd Assistant', 'clawd', 'clawd', 'Summons a small helpful crab.'], ['Date/Time', 'datetime', 'datetime', 'Changes date, time, and time zone information.'], ['Display', 'display', 'display', 'Changes settings for your display.'], ['Modems', 'dialup', 'dialup', 'Installs a new modem and makes it scream.'], ['Mouse', 'mouse', 'mouse', 'Changes settings for your mouse.'], ['Sounds', 'sounds', 'sounds', 'Changes system and program sounds.'], ['System', 'system', 'system', 'Provides system information.']];

app('explorer', { title: 'Explorer', icon: 'folder', open(arg) {
  const o = typeof arg === 'object' && arg ? arg : { path: arg ?? '' };
  let path = null, back = [], fwd = [], mode = 'large', tree = !!o.tree, web = Settings.webview !== false, menuOf = null;
  const view = new IconView({
    mode, dir: () => PLACES[path] ? null : path, win: () => win, into: p => go(p), get bin() { return path != null && FS.same(path, FS.BIN); },
    items: () => {
      if (path == null) return [];
      if (path === '') return [...['A:', 'C:', 'D:'].map(d => ({ id: d, name: driveName(d), icon: FS.root[d].drive, path: d + '\\', node: FS.root[d], fixed: true, type: typeOf(d, FS.root[d]), open: d === 'A:' ? () => floppyError(win) : null })), { id: '*cp', name: 'Control Panel', icon: 'control', type: 'System Folder', open: () => go('::control') }, { id: '*dun', name: 'Dial-Up Networking', icon: 'dialup', type: 'System Folder', open: () => launch('dialup') }];
      if (path === '::control') return CONTROL.map(([name, ic, id, tip]) => ({ id, name, icon: ic, tip, type: 'Control Panel', open: () => launch(id) }));
      return FS.list(path).filter(f => !f.node.hidden || Settings.showHidden).filter(f => !(f.name === 'RECYCLED' && !Settings.showHidden)).map(f => ({ id: f.path, name: shownName(f.name, f.node), icon: iconFor(f.path, f.node), path: f.path, node: f.node, type: typeOf(f.path, f.node) }));
    },
    menu: v => [viewMenu(), '-', { label: 'Arrange &Icons', items: [['by &Name', 'name'], ['by &Type', 'type'], ['by Si&ze', 'size'], ['by &Date', 'date']].map(([label, k]) => ({ label, radio: v.sort === k, action: () => { v.sort = k; v.refresh(); } })) }, { label: 'R&efresh', action: () => v.refresh() }, '-', { label: '&Paste', disabled: !Clip.op || !!PLACES[path], action: () => paste(path, win) }, ...(PLACES[path] || view.opt.bin ? [] : ['-', newMenu(v, path)]), '-', { label: 'P&roperties', disabled: path === '::control', action: () => path === '' ? launch('system') : properties(path) }],
    onsel: s => side(s),
  });
  const viewMenu = () => ({ label: '&View', items: [['Lar&ge Icons', 'large'], ['&List', 'list'], ['&Details', 'details']].map(([label, m]) => ({ label, radio: mode === m, action: () => setMode(m) })) });
  const setMode = m => { mode = m; view.setMode(m); layout(); };
  const sel = () => view.selected(), files = () => sel().filter(i => i.path && !i.fixed);
  const menu = [
    { label: '&File', items: () => [...(sel().length ? [{ label: '&Open', bold: true, action: () => sel().forEach(i => view.open(i)) }, '-'] : []), ...(PLACES[path] || view.opt.bin ? [] : [newMenu(view, path), '-']), ...(view.opt.bin ? [{ label: 'Empty Recycle &Bin', disabled: !view.items.length, action: () => emptyBin(win) }, { label: 'R&estore', disabled: !sel().length, action: () => files().forEach(i => FS.unrecycle(i.path)) }, '-'] : []),
      { label: '&Delete', hint: 'Del', disabled: !files().length, action: () => trash(files().map(i => i.path), false, win) }, { label: 'Rena&me', hint: 'F2', disabled: files().length !== 1, action: () => view.rename(files()[0]) }, { label: 'P&roperties', hint: 'Alt+Enter', disabled: !sel()[0]?.path, action: () => properties(sel()[0].path) }, '-', { label: '&Close', action: () => win.close() }] },
    { label: '&Edit', items: () => [{ label: 'Cu&t', hint: 'Ctrl+X', disabled: !files().length, action: () => view.clip('cut') }, { label: '&Copy', hint: 'Ctrl+C', disabled: !files().length, action: () => view.clip('copy') }, { label: '&Paste', hint: 'Ctrl+V', disabled: !Clip.op || !!PLACES[path], action: () => paste(path, win) }, '-', { label: 'Select &All', hint: 'Ctrl+A', action: () => view.select(view.items.map(i => i.id)) }, { label: '&Invert Selection', action: () => view.select(view.items.filter(i => !view.sel.has(i.id)).map(i => i.id)) }] },
    { label: '&View', items: () => [{ label: 'as &Web Page', checked: web, action: () => { web = Settings.webview = !web; saveSettings(); layout(); } }, { label: '&Folders', checked: tree, action: () => { tree = !tree; layout(); } }, '-', ...viewMenu().items, '-', { label: 'Show &Hidden Files', checked: !!Settings.showHidden, action: () => { Settings.showHidden = !Settings.showHidden; saveSettings(); Bus.emit('fs', []); } }, { label: '&Refresh', key: 'F5', action: () => view.refresh() }] },
    { label: '&Go', items: () => [{ label: '&Back', hint: 'Alt+Left', disabled: !back.length, action: goBack }, { label: '&Forward', hint: 'Alt+Right', disabled: !fwd.length, action: goFwd }, { label: '&Up One Level', key: 'Backspace', disabled: path === '', action: up }, '-', { label: 'Home &Page', icon: 'web', action: () => launch('web') }, { label: 'My &Computer', icon: 'computer', action: () => go('') }, { label: 'My &Documents', icon: 'documents', action: () => go(FS.HOME) }] },
    { label: '&Help', items: () => [{ label: '&Help Topics', action: () => launch('help') }, '-', { label: '&About Clawdows 98', action: () => about(win, 'Clawdows', placeIcon(path)) }] },
  ];
  const win = new Win({ title: 'Explorer', icon: 'folder', w: Math.min(560, Screen.w - 8), h: Math.min(tree ? 400 : 360, Screen.h - 40), menu, status: ['', '', ''], minw: 220, onclose: () => off(), onresize: () => layout(), onkey: e => { if (e.altKey && e.key === 'ArrowLeft') { goBack(); return true; } if (e.altKey && e.key === 'ArrowRight') { goFwd(); return true; } } });
  const T = (ic, label, f, x = {}) => h('button.tb', { tabIndex: -1, onclick: f, ...x }, h('img', { src: icon(ic, 16), width: 16, height: 16, alt: '' }), h('span', label)), tb = {
    back: T('tback', 'Back', () => goBack()), fwd: T('tfwd', 'Forward', () => goFwd()), up: T('tup', 'Up', () => up()), cut: T('tcut', 'Cut', () => view.clip('cut')), copy: T('tcopy', 'Copy', () => view.clip('copy')), paste: T('tpaste', 'Paste', () => paste(path, win)), del: T('tdel', 'Delete', () => trash(files().map(i => i.path), false, win)), props: T('tprops', 'Properties', () => sel()[0]?.path ? properties(sel()[0].path) : path && !PLACES[path] ? properties(path) : launch('system')), views: T('tviews', 'Views', () => setMode({ large: 'list', list: 'details', details: 'large' }[mode])) };
  const places = () => { const out = [['', 'My Computer', 'computer', 0], ['A:\\', driveName('A:'), 'floppy', 1], ['C:\\', driveName('C:'), 'hdd', 1]]; if (path && /^C:/i.test(path)) { const ps = FS.parts(path); for (let i = 2; i <= ps.length; i++) { const p = ps.slice(0, i).join('\\'); out.push([p, FS.base(p), 'folder', i]); } } out.push(['D:\\', driveName('D:'), 'cdrom', 1], ['::control', 'Control Panel', 'control', 1], [FS.HOME, 'My Documents', 'documents', 0], [FS.BIN, 'Recycle Bin', 'recycle', 0]); const seen = new Set(); return out.filter(o => !seen.has(o[0]) && seen.add(o[0])); };
  const addr = combo(() => [['§', path === '' || PLACES[path] ? placeName(path) : path, placeIcon(path ?? '')], ...places()], '§', v => {
    const here = addr.value; addr.value = '§'; if (v === '§' || v === addr.value) return; v = v.trim();
    const p = Object.keys(PLACES).find(k => PLACES[k][0].toLowerCase() === v.toLowerCase()) ?? v;
    if (PLACES[p] || FS.isDir(p) || /^a:/i.test(p)) go(p); else if (v && !runLine(v)) msgbox({ parent: win, title: 'Explorer', icon: 'error', text: `Cannot find '${here}'. Make sure the path or Internet address is correct.` });
  }, { style: { flex: 1 }, edit: true, pic: true });
  const treeBox = h('div.sunk', { style: { width: '190px', 'margin-right': '3px', flex: 'none' } }, h('div.scroll.tree')), pane = h('div.webpane'), main = h('div.sunk.grow', { style: { 'flex-direction': 'row' } }, pane, view.el);
  win.body.append(h('div.toolbar', h('div.grip'), tb.back, tb.fwd, tb.up, h('div.tsep'), tb.cut, tb.copy, tb.paste, h('div.tsep'), tb.del, tb.props, h('div.tsep'), tb.views), h('div.toolbar', { style: { overflow: 'visible', padding: '2px 2px 3px' } }, h('div.grip'), h('span', { style: { padding: '0 6px 0 2px' } }, amp('A&ddress')), addr), h('div.row.grow', { style: { gap: 0, 'align-items': 'stretch' } }, treeBox, main));
  const open = new Set(['', 'C:\\']);
  const drawTree = () => {
    if (!tree) return; const rows = [], add = (p, name, ic, depth, kids) => { const has = kids().length, node = h('div.node' + (path === p || (path && p && !PLACES[p] && !PLACES[path] && FS.same(path, p)) ? '.sel' : ''), { style: { 'padding-left': depth * 16 + 'px' } }, h('div.pm' + (has ? open.has(p) ? '' : '.plus' : '.none'), { onclick: e => { e.stopPropagation(); open.has(p) ? open.delete(p) : open.add(p); drawTree(); } }), img(ic, 16), h('div.lab', name)); node.addEventListener('click', () => { if (p === 'A:\\') return floppyError(win); go(p); }); rows.push(node); if (has && open.has(p)) kids().forEach(k => add(...k)); };
    const dirs = (p, d) => () => FS.list(p).filter(f => f.node.d && !f.node.hidden).map(f => [f.path, f.name, FS.same(path || '', f.path) ? 'folderopen' : 'folder', d, dirs(f.path, d + 1)]);
    add('', 'My Computer', 'computer', 0, () => [['A:\\', driveName('A:'), 'floppy', 1, () => []], ['C:\\', driveName('C:'), 'hdd', 1, dirs('C:\\', 2)], ['D:\\', driveName('D:'), 'cdrom', 1, dirs('D:\\', 2)], ['::control', 'Control Panel', 'control', 1, () => []]]); add(FS.HOME, 'My Documents', 'documents', 0, dirs(FS.HOME, 1)); add(FS.BIN, 'Recycle Bin', iconFor(FS.BIN), 0, () => []);
    const b = treeBox.firstChild, y = b.scrollTop; b.replaceChildren(...rows); b.scrollTop = y;
  };
  const side = s => {
    if (path == null) return; const n = view.items.length, bytes = (s.length ? s : view.items).reduce((t, i) => t + (i.node && !i.node.d && !i.node.drive ? FS.size(i.node) : 0), 0);
    win.setStatus(s.length ? `${s.length} object(s) selected` : `${n} object(s)`, PLACES[path] ? '' : fmtSize(bytes), PLACES[path] || !FS.same(path, FS.BIN) ? 'My Computer' : 'Recycle Bin');
    tb.back.disabled = !back.length; tb.fwd.disabled = !fwd.length; tb.up.disabled = path === ''; tb.cut.disabled = tb.copy.disabled = tb.del.disabled = !files().length; tb.paste.disabled = !Clip.op || !!PLACES[path];
    if (pane.hidden) return; const one = s.length === 1 && s[0]; let info;
    if (one?.node?.drive === 'hdd' || (!s.length && path && FS.parts(path).length === 1 && FS.get(path)?.drive === 'hdd')) info = [h('b', driveName('C:')), h('div', 'Local Disk'), h('p', 'Capacity: 2.01 GB'), h('div', '■ Used: 1.37 GB'), h('div', '□ Free: 655 MB'), pie(110, .68)];
    else if (one) { const pic = one.node && FS.ext(one.path) === 'bmp' && one.node.data; info = [h('b', one.name), h('div', one.type || ''), one.tip && h('p', one.tip), one.node?.t && !one.node.drive && h('p', 'Modified: ' + fmtDate(one.node.t)), one.node && !one.node.d && !one.node.drive && h('p', 'Size: ' + fmtSize(FS.size(one.node))), pic && h('img', { src: pic, alt: 'Preview', style: { 'max-width': '100%', border: '1px solid #000', 'image-rendering': 'auto' } })]; }
    else info = [h('div', s.length ? `${s.length} items selected.` : path === '::control' ? 'Use the settings in Control Panel to personalize your computer.' : 'Select an item to view its description.'), path === '::control' && !s.length && h('p', h('span.link', { onclick: () => launch('web', 'http://www.clawdows98.com/') }, 'Clawdows Home Page'))];
    pane.replaceChildren(h('img', { src: icon(placeIcon(path), 32), width: 32, height: 32, alt: '' }), h('div.big', placeName(path)), h('div.rainbow'), ...info.filter(Boolean));
  };
  const layout = () => { treeBox.style.display = tree ? '' : 'none'; pane.hidden = !(web && mode === 'large' && win.el.offsetWidth - (tree ? 190 : 0) > 400); drawTree(); side(sel()); };
  const show = p => { path = p; const t = placeName(p); win.setTitle(tree ? 'Exploring - ' + t : t, placeIcon(p)); view.sel.clear(); view.refresh(); addr.refresh(); view.el.scrollTop = 0; for (let q = p; q && !PLACES[q]; q = FS.parent(q)) if (q !== p) open.add(q); layout(); };
  const go = p => { if (/^a:/i.test(p)) return floppyError(win); if (!PLACES[p] && !FS.isDir(p)) return; if (path != null && p !== path) { back.push(path); fwd = []; Sound.play('click'); } show(PLACES[p] ? p : FS.real(p)); };
  const goBack = () => { if (back.length) { fwd.push(path); Sound.play('click'); show(back.pop()); } }, goFwd = () => { if (fwd.length) { back.push(path); Sound.play('click'); show(fwd.pop()); } }, up = () => { if (path === '') return; go(path === '::control' || FS.same(path, FS.BIN) || FS.parts(path).length === 1 ? '' : FS.parent(path)); };
  const off = Bus.on('fs', () => { if (path && !PLACES[path] && !FS.isDir(path)) return up(); view.refresh(); drawTree(); });
  view.el.dataset.focus = ''; go(o.path); return win;
} });
app('control', { title: 'Control Panel', icon: 'control', open: () => APPS.explorer.open('::control') });

/* the famous tilted pie */
function pie(w, used) {
  const H = Math.round(w * .5), g = new Pixels(w, H + 12), cx = w / 2, cy = H / 2, a0 = Math.PI, a1 = a0 + used * Math.PI * 2;
  for (let y = 0; y < H + 12; y++) for (let x = 0; x < w; x++) {
    const inE = yy => ((x + .5 - cx) / (w / 2 - 1)) ** 2 + ((yy + .5 - cy) / (H / 2 - 1)) ** 2 <= 1; const top = inE(y); let side = false; if (!top) for (let k = 1; k <= 10; k++) if (inE(y - k)) { side = true; break; }
    if (!top && !side) continue; let yy = y; if (side) while (!inE(yy)) yy--; let a = Math.atan2((yy - cy) * 2, x - cx); if (a < a0) a += Math.PI * 2; const u = a < a1;
    const edge = top && (!inE(y + 1) || !inE(y - 1) || !(((x + 1.5 - cx) / (w / 2 - 1)) ** 2 + ((y + .5 - cy) / (H / 2 - 1)) ** 2 <= 1) || !(((x - .5 - cx) / (w / 2 - 1)) ** 2 + ((y + .5 - cy) / (H / 2 - 1)) ** 2 <= 1));
    g.px(x, y, edge ? 'k' : side ? (u ? 'B' : 'M') : u ? 'b' : 'm');
  }
  return g.canvas;
}
function properties(path) {
  const n = FS.get(path); if (!n) return; const real = FS.real(path), name = FS.base(real);
  if (n.drive) return dialog({ title: driveName(real.slice(0, 2)) + ' Properties', center: true }, w => { const U = { hdd: [1474838528, 686293504], floppy: [0, 0], cdrom: [680525824, 0] }[n.drive], t = U[0] + U[1], line = (c, l, b) => h('div.row', { style: { 'justify-content': 'space-between' } }, h('div.row', { style: { width: '90px' } }, c && h('i', { style: { width: '12px', height: '12px', background: c, border: '1px solid #000' } }), l), h('span', b.toLocaleString('en') + ' bytes'), h('span', { style: { width: '50px', 'text-align': 'right' } }, b > 1e9 ? (b / 2 ** 30).toFixed(2) + 'GB' : (b / 2 ** 20 | 0) + 'MB'));
    return h('div.dlg', { style: { width: '300px' } }, tabs([['General', h('div.col', h('div.row', img(n.drive), 'Label:', field(n.label || '', { onchange: e => { n.label = e.target.value; FS.changed(''); } })), h('div', 'Type: ' + typeOf(real, n)), h('div', 'File system: ' + (n.drive === 'cdrom' ? 'CDFS' : 'FAT32')), hr(), line('#00f', 'Used space:', U[0]), line('#f0f', 'Free space:', U[1]), hr(), line(null, 'Capacity:', t), h('div', { style: { 'align-self': 'center', 'text-align': 'center' } }, pie(150, t ? U[0] / t : 1), 'Drive ' + real[0]))], ['Tools', h('div.col', group('Error-checking status', h('div', { style: { padding: '4px 0 8px' } }, 'Clawdows was unable to determine when you last checked this drive for errors, and is a little hurt.')), group('Defragmentation status', h('div.row', { style: { padding: '4px 0 0', 'justify-content': 'space-between' } }, 'You have never defragmented this drive.', btn('&Defragment Now...', () => launch('defrag')))))]]), h('div.btns', btn('OK', () => w.close(), { def: true, focus: true }), btn('Cancel', () => w.close()))); });
  const count = d => Object.values(d.d).reduce((s, x) => x.d ? [s[0] + count(x)[0], s[1] + 1 + count(x)[1]] : [s[0] + 1, s[1]], [0, 0]), row = (a, b) => h('div.row', h('span', { style: { width: '80px', flex: 'none' } }, a), h('span', { style: { 'overflow-wrap': 'anywhere' } }, b));
  return dialog({ title: shownName(name, n) + ' Properties', center: true }, w => h('div.dlg', { style: { width: '310px' } }, tabs([['General', h('div.col', h('div.row', { style: { gap: '20px' } }, img(iconFor(real, n)), shownName(name, n)), hr(), row('Type:', typeOf(real, n)), row('Location:', FS.parent(real)), n.link && row('Target:', n.link), row('Size:', `${fmtSize(FS.size(n))} (${FS.size(n).toLocaleString('en')} bytes)`), n.d && row('Contains:', `${count(n)[0]} Files, ${count(n)[1]} Folders`), hr(), row('MS-DOS name:', dosName(name)), row('Modified:', n.t ? fmtDate(n.t) : '(unknown)'), hr(), h('div.row', 'Attributes:', check('&Read-only', !!n.sys, null, { disabled: true }), check('Hi&dden', !!n.hidden, null, { disabled: true }), check('Ar&chive', true, null, { disabled: true })))]]), h('div.btns', btn('OK', () => w.close(), { def: true, focus: true }), btn('Cancel', () => w.close()))));
}
const dosName = n => { const [, b, e] = n.toUpperCase().replace(/[ +,;=[\]]/g, '').match(/^(.*?)(?:\.([^.]*))?$/); return (b.length > 8 || / /.test(n) ? b.replace(/\./g, '').slice(0, 6) + '~1' : b) + (e ? '.' + e.slice(0, 3) : ''); };

/* File > Open / Save As. types: [[label, ext], ...] */
function fileDialog({ parent, save, name = '', types = [['All Files (*.*)', '']], dir = FS.HOME, title }) {
  return dialog({ title: title || (save ? 'Save As' : 'Open'), parent, icon: 'folder' }, w => {
    let type = types[0][1], cur = dir;
    const view = new IconView({ mode: 'list', dir: () => cur, win: () => w, into: p => go(p), items: () => FS.list(cur).filter(f => !f.node.hidden && f.name !== 'RECYCLED' && (f.node.d || !type || type.split(',').includes(FS.ext(f.name)))).map(f => ({ id: f.path, name: shownName(f.name, f.node), icon: iconFor(f.path, f.node), path: f.path, node: f.node, open: f.node.d ? null : () => { nm.value = f.name; ok(); } })), menu: v => [newMenu(v, cur), '-', { label: 'R&efresh', action: () => v.refresh() }], onsel: s => { if (s.length === 1 && !s[0].node.d) nm.value = s[0].name; } });
    const go = p => { if (/^a:/i.test(p)) { look.value = cur; return floppyError(w); } cur = FS.real(p); look.refresh(); look.value = cur; view.sel.clear(); view.refresh(); };
    const chain = () => { const a = [[FS.DESK, 'Desktop', 'showdesktop'], [FS.HOME, 'My Documents', 'documents'], ['A:\\', driveName('A:'), 'floppy'], ['C:\\', driveName('C:'), 'hdd'], ['D:\\', driveName('D:'), 'cdrom']]; if (!a.some(x => FS.same(x[0], cur))) a.splice(4, 0, [cur, FS.base(cur), 'folderopen', 1]); return a; }, look = combo(chain, cur, go, { style: { width: '170px' } });
    const nm = field(name, { 'data-focus': '' }); setTimeout(() => nm.select());
    const ok = async () => {
      let v = nm.value.trim(); if (!v) return; if (FS.isDir(FS.join(cur, v))) return go(FS.join(cur, v)); if (FS.isDir(v)) return go(v);
      let p = /^[a-z]:/i.test(v) ? v : FS.join(cur, v); const bad = FS.bad(FS.base(p)); if (bad) return msgbox({ parent: w, title: 'Save As', icon: 'warning', text: bad });
      if (save) { if (type && !type.split(',').includes(FS.ext(p))) p += '.' + type.split(',')[0]; if (/^d:/i.test(p)) return msgbox({ parent: w, title: 'Save As', icon: 'error', text: 'The disc is write-protected.' }); if (!FS.isDir(FS.parent(p))) return msgbox({ parent: w, title: 'Save As', icon: 'warning', text: 'Path does not exist.' }); if (FS.get(p)?.sys) return msgbox({ parent: w, title: 'Save As', icon: 'error', text: 'That file is in use by Clawdows.' }); if (FS.get(p) && await msgbox({ parent: w, title: 'Save As', icon: 'warning', text: `${p} already exists.\nDo you want to replace it?`, buttons: ['&Yes', '&No'] }) !== 'Yes') return; }
      else if (!FS.get(p)) { const alt = type && FS.get(p + '.' + type.split(',')[0]); if (!alt) return msgbox({ parent: w, title: 'Open', icon: 'warning', text: `${v}\nFile not found.\nPlease verify the correct file name was given.` }); p += '.' + type.split(',')[0]; }
      w.done(FS.real(p));
    };
    const upd = Bus.on('fs', () => w.closed ? upd() : view.refresh()), lab = t => h('span', { style: { width: '66px', flex: 'none' } }, amp(t));
    return h('div.dlg', { style: { width: Math.min(424, Screen.w - 8) + 'px', height: '262px', gap: '7px', padding: '8px 10px 10px' } }, h('div.row', h('span', amp(save ? 'Save &in:' : 'Look &in:')), look, h('button.tb', { onclick: () => FS.parent(cur) && go(FS.parent(cur)), 'data-tip': 'Up One Level' }, img('tup', 16)), h('button.tb', { onclick: () => newItem(view, cur, 'folder'), 'data-tip': 'Create New Folder' }, img('folder', 16)), h('button.tb', { onclick: () => view.setMode(view.mode === 'list' ? 'details' : 'list'), 'data-tip': 'Details' }, img('tviews', 16))), h('div.sunk.grow', view.el), h('div.row', lab('File &name:'), nm, btn(save ? '&Save' : '&Open', ok, { def: true })), h('div.row', lab(save ? 'Save as &type:' : 'Files of &type:'), combo(types.map(([l, e]) => [e, l]), type, v => { type = v; view.refresh(); }, { style: { flex: 1 } }), btn('Cancel', () => w.close())));
  });
}

app('find', { title: 'Find', icon: 'find', open() {
  let found = [];
  const nm = field('', { 'data-focus': '' }), txt = field(''), res = new IconView({ mode: 'details', items: () => found, menu: () => [{ label: 'R&efresh', action: () => search() }], win: () => win }), box = h('div.sunk.grow', { hidden: true, style: { height: '150px' } }, res.el);
  const search = () => {
    found = []; const q = nm.value.toLowerCase().replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.'), re = new RegExp(/[*?]/.test(nm.value) ? `^${q}$` : q), t = txt.value.toLowerCase();
    const walk = p => FS.list(p).forEach(f => { if (re.test(f.name.toLowerCase()) && (!t || (typeof f.node.data === 'string' && f.node.data.toLowerCase().includes(t)))) found.push({ id: f.path, name: f.name, icon: iconFor(f.path, f.node), path: f.path, node: f.node, type: typeOf(f.path, f.node) }); if (f.node.d) walk(f.path); });
    busy(600); walk('C:\\'); box.hidden = false; res.refresh(); win.setStatus(`${found.length} file(s) found`); win.setTitle('Find: ' + (nm.value ? `Files named ${nm.value}` : 'All Files'));
  };
  const win = new Win({ title: 'Find: All Files', icon: 'find', w: Math.min(430, Screen.w), status: ['Ready'], resizable: false, max: false, onkey: e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { search(); return true; } } });
  win.body.append(h('div.dlg', h('div.row.top', h('div.grow', tabs([['Name & Location', h('div.col', h('div.row', h('span', { style: { width: '88px' } }, amp('&Named:')), nm), h('div.row', h('span', { style: { width: '88px' } }, amp('&Containing text:')), txt), h('div.row', h('span', { style: { width: '88px' } }, amp('&Look in:')), combo([['c', '(C:)', 'hdd']], 'c', null, { style: { flex: 1 } })))]])), h('div.col', { style: { 'padding-top': '20px' } }, btn('F&ind Now', search, { def: true }), btn('Ne&w Search', () => { nm.value = txt.value = ''; box.hidden = true; }))), box)); return win;
} });
