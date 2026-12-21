'use strict';
const VGA = ['#000000', '#0000aa', '#00aa00', '#00aaaa', '#aa0000', '#aa00aa', '#aa5500', '#c0c0c0', '#555555', '#5555ff', '#55ff55', '#55ffff', '#ff5555', '#ff55ff', '#ffff55', '#ffffff'];
/* A text screen with a line editor. Used by the prompt, QBasic and MS-DOS mode. */
class Terminal {
  constructor(full) {
    this.full = full; this.color = VGA[7]; this.col = 0; this.hist = []; this.text = h('div.out'); this.live = h('span'); this.input = h('input', { type: 'text', autocapitalize: 'off', autocomplete: 'off', spellcheck: false, 'aria-label': 'Command line', id: 'f' + ++uid, 'data-focus': '' });
    this.el = h('div.term.vga.scroll' + (full ? '.fullterm' : ''), this.text, this.input); this.line = h('div'); this.text.append(this.line);
    this.input.addEventListener('input', () => this.draw()); this.input.addEventListener('keydown', e => { if (!full) this.key(e); }); for (const t of ['keyup', 'click', 'select']) this.input.addEventListener(t, () => this.draw());
    this.el.addEventListener('pointerup', () => { if (!String(getSelection())) this.input.focus({ preventScroll: true }); }); if (full) setTimeout(() => this.input.focus());
  }
  clear() { this.line = h('div'); this.text.replaceChildren(this.line); this.col = 0; }
  print(s) {
    String(s).replace(/\r/g, '').split('\n').forEach((p, i) => { if (i) { if (!this.line.textContent) this.line.textContent = '\u200b'; this.line = h('div'); this.text.append(this.line); this.col = 0; } if (p) { this.line.append(h('span', { style: { color: this.color } }, p)); this.col += p.length; } });
    while (this.text.children.length > 600) this.text.firstChild.remove(); this.el.scrollTop = 1e9;
  }
  draw() { if (!this.reading) { this.input.value = ''; return; } const v = this.input.value, c = this.input.selectionStart ?? v.length; this.live.replaceChildren(v.slice(0, c), h('span.cursor', v[c] || ' '), v.slice(c + 1)); this.el.scrollTop = 1e9; }
  readLine(history) { return new Promise(res => { this.reading = res; this.useHist = history; this.hp = this.hist.length; this.input.value = ''; this.live = h('span', { style: { color: this.color } }); this.line.append(this.live); this.draw(); if (this.pending) { const p = this.pending; this.pending = null; this.finish(p); } }); }
  finish(v) { const r = this.reading; this.reading = null; this.live.replaceChildren(v ?? ''); this.input.value = ''; if (v && this.useHist) this.hist.push(v); this.print('\n'); r(v); }
  key(e) {
    if (e.ctrlKey && e.key.toLowerCase() === 'c' && !String(getSelection())) { e.preventDefault(); if (this.reading) { this.live.append('^C'); this.finish(null); } else this.onbreak?.(); return; }
    if (!this.reading) { if (e.key === 'Escape') { e.preventDefault(); this.onbreak?.(); } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) { e.preventDefault(); this.onchar?.(e.key); } return; }
    if (e.key === 'Enter') { e.preventDefault(); this.finish(this.input.value); } else if (e.key === 'Escape') { e.preventDefault(); this.input.value = ''; this.draw(); }
    else if (this.useHist && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); this.hp = clamp(this.hp + (e.key === 'ArrowUp' ? -1 : 1), 0, this.hist.length); this.input.value = this.hist[this.hp] || ''; this.draw(); }
  }
  /* ---------- COMMAND.COM ---------- */
  async boot(banner, run) {
    this.cwd = this.full ? 'C:\\' : 'C:\\WINDOWS'; this.print(banner ?? '\nMicro-Crab(R) Clawdows 98\n   (C)Copyright Clawd Software 1981-1998.\n');
    if (run) { const p = FS.get(run); for (const l of (p?.data || '').split(/\r?\n/)) if (l.trim()) { if (!/^@/.test(l)) this.print(`\n${this.cwd}>${l}\n`); await this.exec(l.replace(/^@/, '')); } }
    for (;;) { if (this.col) this.print('\n'); this.print(`\n${this.cwd}>`); const l = await this.readLine(true); if (l == null) continue; let r; try { r = await this.exec(l.trim()); } catch (e) { console.error(e); this.print('General failure reading drive C\nAbort, Retry, Fail?\n'); } if (r === 'exit') { this.onexit?.(); return; } }
  }
  path(p) { p = (p || '').replace(/\//g, '\\').replace(/"/g, ''); let base = this.cwd; if (/^[a-z]:/i.test(p)) { base = p.slice(0, 2) + '\\'; p = p.slice(2); } else if (p.startsWith('\\')) base = base.slice(0, 2) + '\\'; const a = FS.parts(base); for (const s of FS.parts(p)) if (s === '..') { if (a.length > 1) a.pop(); } else if (/^\.{3,}$/.test(s)) { for (let i = 1; i < s.length && a.length > 1; i++) a.pop(); } else if (s !== '.') a.push(s); return a.join('\\') + (a.length === 1 ? '\\' : ''); }
  glob(spec) { const p = this.path(spec), n = FS.base(p); if (!/[*?]/.test(n)) return FS.get(p) ? [{ name: n, path: p, node: FS.get(p) }] : []; const re = new RegExp('^' + n.replace(/\*\.\*/, '*').replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i'); return FS.list(FS.parent(p)).filter(f => re.test(f.name)); }
  async exec(l) {
    if (!l) return; const P = s => this.print(s + '\n'), m = l.match(/^([a-z]:|[^\s\\\/.]+(?:\.(?!\.)\w+)?|\S+?(?=[\s\\\/.]|$)|\S+)\s*(.*)$/i), rest = m[2], a = (rest.match(/"[^"]*"|\S+/g) || []), args = a.filter(x => !/^\/[a-z?]/i.test(x)).map(x => x.replace(/"/g, '')), sw = c => a.some(x => x.toLowerCase().startsWith('/' + c));
    let c = m[1].toLowerCase(); if (/^[a-z]:$/.test(c)) { if (c === 'a:') { await sleep(600); P('\nNot ready reading drive A\nAbort, Retry, Fail?F'); return P('Current drive is no longer valid. (It will be fine.)'); } if (!FS.get(c)) return P('Invalid drive specification'); this.cwd = c.toUpperCase() + '\\'; return; }
    const err = 'File not found', isFull = this.full;
    switch (c) {
      case 'help': case '?': return P('CD      Changes directory          MD, RD  Makes, removes a directory\nCLS     Clears the screen          MEM     Displays memory\nCOLOR   Changes text colour        QBASIC  Starts QBasic, or runs a .BAS\nCOPY    Copies files               REN     Renames a file\nDEL     Deletes files              TREE    Draws the directory tree\nDIR     Lists files (/W wide)      TYPE    Shows a text file\nEDIT    Opens a file in Notepad    VER     Clawdows version\nEXIT    Closes the prompt          DATE, TIME, VOL, ECHO, PING, START\nFORMAT  Best not                   CLAWDSAY   For announcements\n\nAny program name also works: WINMINE, SOL, CALC, MSPAINT, SKI...');
      case 'cls': this.clear(); return; case 'ver': return P('\nClawdows 98 [Version 4.10.1998]'); case 'exit': return 'exit'; case 'win': if (isFull) return 'exit'; return P('You are already running Clawdows. Have a look outside this window.');
      case 'vol': return P(`\n Volume in drive ${this.cwd[0]} ${FS.get(this.cwd.slice(0, 2)).label ? 'is ' + FS.get(this.cwd.slice(0, 2)).label : 'has no label'}\n Volume Serial Number is 1998-0625`); case 'date': return P('Current date is ' + new Date().toLocaleDateString('en-GB', { weekday: 'short' }) + ' ' + fmtDate(Date.now()).slice(0, 8)); case 'time': return P('Current time is ' + new Date().toLocaleTimeString('en-GB'));
      case 'echo': case 'echo.': return P(/^(on|off)$/i.test(rest) ? '' : rest || (c === 'echo.' ? '' : 'ECHO is on')); case 'rem': case 'path': case 'prompt': case 'lh': case 'set': case '@echo': return c === 'path' ? P('PATH=C:\\WINDOWS;C:\\WINDOWS\\COMMAND') : c === 'set' && !rest ? P('TMP=C:\\WINDOWS\\TEMP\nPROMPT=$p$g\nwinbootdir=C:\\WINDOWS\nCOMSPEC=C:\\COMMAND.COM\nBLASTER=A220 I5 D1 H5 P330 T6') : undefined;
      case 'cd': case 'chdir': { if (!rest) return P(this.cwd); const p = this.path(rest); if (!FS.isDir(p)) return P('Invalid directory'); this.cwd = FS.real(p); return; }
      case 'dir': {
        const spec = args[0], p = this.path(spec || ''), dir = FS.isDir(p) ? p : FS.parent(p), L = FS.isDir(p) ? FS.list(p) : this.glob(spec), root = FS.parts(dir).length === 1; if (/^a:/i.test(spec || '')) { await sleep(600); return P('\nNot ready reading drive A\nAbort, Retry, Fail?F'); }
        P(`\n Volume in drive ${dir[0].toUpperCase()} ${FS.get(dir.slice(0, 2)).label ? 'is ' + FS.get(dir.slice(0, 2)).label : 'has no label'}\n Volume Serial Number is 1998-0625\n Directory of ${FS.real(dir)}\n`); if (!L.length) return P(err); let files = 0, dirs = 0, bytes = 0; const vis = L.filter(f => !f.node.hidden);
        const all = root || !FS.isDir(p) ? vis : [{ name: '.', node: { d: {}, t: L[0].node.t } }, { name: '..', node: { d: {}, t: L[0].node.t } }, ...vis]; all.forEach(f => { if (f.node.d) dirs++; else { files++; bytes += FS.size(f.node); } });
        if (sw('w')) { let row = ''; all.forEach((f, i) => { row += (f.node.d ? `[${dosName(f.name) || f.name}]` : dosName(f.name)).padEnd(16); if (i % 5 === 4) { P(row); row = ''; } }); if (row) P(row); }
        else for (const f of all) { const [b, e = ''] = f.name[0] === '.' ? [f.name] : dosName(f.name).split('.'); P(`${b.padEnd(8)} ${e.padEnd(3)} ${f.node.d ? ' <DIR>        ' : FS.size(f.node).toLocaleString('en').padStart(14)}  ${fmtDate(f.node.t || 0).replace(/\//g, '-')} ${f.name}`); if (all.length > 30) await sleep(8); }
        return P(`${String(files).padStart(9)} file(s) ${bytes.toLocaleString('en').padStart(14)} bytes\n${String(dirs).padStart(9)} dir(s)       654.50 MB free`);
      }
      case 'type': { if (!args[0]) return P('Required parameter missing'); const f = this.glob(args.join(' '))[0] || this.glob(args[0])[0]; if (!f || f.node.d) return P(`${err} - ${rest.toUpperCase()}`); if (f.node.data === undefined || /^data:/.test(f.node.data)) { Sound.play('post'); return P('MZÉ♥ ♦ @ ☺ ÿÿ ╕ └ ♫▼║♫ ┤○═!╕☺L═!This program cannot be run in DOS mode.♪♪◙$ PE L☺♥ ░▒▓█'); } return P(f.node.data); }
      case 'md': case 'mkdir': { const p = this.path(rest); return FS.bad(FS.base(p)) || /^d:/i.test(p) || !FS.mkdir(p) ? P('Unable to create directory') : undefined; }
      case 'rd': case 'rmdir': case 'deltree': { const p = this.path(rest), n = FS.get(p); if (!n?.d || !rest) return P('Invalid path, not directory,\nor directory not empty'); if (n.sys) return P('Access denied'); if (c !== 'deltree' && Object.keys(n.d).length) return P('Invalid path, not directory,\nor directory not empty'); if (FS.within(this.cwd, p)) return P('Attempt to remove current directory'); if (c === 'deltree') P(`Deleting ${FS.base(p).toLowerCase()}...`); FS.del(p); return; }
      case 'del': case 'erase': { const L = this.glob(rest).filter(f => !f.node.d); if (!L.length) return P(err); for (const f of L) { if (f.node.sys) P(`Access denied - ${f.name}`); else FS.del(f.path); } return; }
      case 'ren': case 'rename': { const f = this.glob(args[0] || '')[0]; if (!f || !args[1]) return P(f ? 'Required parameter missing' : err); if (f.node.sys) return P('Access denied'); return FS.bad(args[1]) || !FS.rename(f.path, args[1]) ? P('Duplicate file name or file not found') : undefined; }
      case 'copy': { const L = this.glob(args[0] || '').filter(f => !f.node.d); if (!L.length) return P(`${err} - ${(args[0] || '').toUpperCase()}\n        0 file(s) copied`); const to = args[1] ? this.path(args[1]) : this.cwd; if (!/^c:/i.test(to)) return P('Write protect error writing drive ' + to[0].toUpperCase()); let n = 0; for (const f of L) { if (FS.isDir(to)) { if (FS.same(FS.parent(f.path), to)) { P('File cannot be copied onto itself'); continue; } FS.write(FS.join(to, f.name), f.node.data, { ...f.node, sys: undefined, t: Date.now() }) && n++; } else FS.write(to, f.node.data, { ...f.node, sys: undefined, t: Date.now() }) && n++; } return P(`        ${n} file(s) copied`); }
      case 'tree': { const root = rest ? this.path(args[0]) : this.cwd; P(`Directory PATH listing\n${FS.real(root)}`); const go = async (p, pre) => { const L = FS.list(p).filter(f => !f.node.hidden && (f.node.d || sw('f'))); for (let i = 0; i < L.length; i++) { const last = i === L.length - 1; P(pre + (last ? '└───' : '├───') + L[i].name); await sleep(12); if (L[i].node.d) await go(L[i].path, pre + (last ? '    ' : '│   ')); } }; if (!FS.isDir(root)) return P('Invalid path'); return go(root, ''); }
      case 'mem': return P('\nMemory Type        Total       Used       Free\n----------------  --------   --------   --------\nConventional          640K        53K       587K\nUpper                 155K        88K        67K\nReserved              229K       229K         0K\nExtended (XMS)     64,512K       371K    64,141K\n----------------  --------   --------   --------\nTotal memory       65,536K       741K    64,795K\n\nLargest executable program size      587K (601,328 bytes)\nClawdows is resident in the high memory area. It is comfy there.');
      case 'color': { const v = parseInt(rest, 16); this.color = VGA[isNaN(v) ? 7 : v % 16 || 7]; return; }
      case 'ping': { const host = args[0]; if (!host) return P('Usage: ping host'); P(`\nPinging ${host} with 32 bytes of data:\n`); for (let i = 0; i < 4; i++) { await sleep(700); P(Modem.online ? `Reply from ${host}: bytes=32 time=${180 + rnd(160)}ms TTL=54` : 'Request timed out.'); } return; }
      case 'clawdsay': { const t = rest || 'Hello!'; return P(` ${'_'.repeat(t.length + 2)}\n< ${t} >\n ${'-'.repeat(t.length + 2)}\n     \\\n      \\  ▄▄▄▄▄▄▄▄▄▄▄\n         ██ █████ ██\n       ▀▀███████████▀▀\n         ▀█▀█▀▀▀█▀█▀`); }
      case 'format': { if (!/^c:/i.test(rest)) return P(/^a:/i.test(rest) ? 'Insert new diskette for drive A:\nand press ENTER when ready...\n\nNo, a real one.' : 'Required parameter missing'); this.print('\nWARNING: ALL DATA ON NON-REMOVABLE DISK\nDRIVE C: WILL BE LOST!\nProceed with Format (Y/N)?'); if (!/^y/i.test(await this.readLine() || '')) return; P('\nFormatting 2,047.31M'); const ln = h('span'); this.line.append(ln); for (let i = 0; i <= 100; i += 2) { ln.textContent = `${i} percent completed.`; await sleep(45); } P('\nFormat complete.\n\nEverything is back the way it was in the box.'); await sleep(1400); Store.wipe(); clearTimeout(FS.timer); location.reload(); return new Promise(() => {}); }
      case 'qbasic': case 'basic': case 'gwbasic': case 'basica': { const b = new Basic(this), f = args[args.length - 1]; await b.shell(f && (FS.get(this.path(f)) ? this.path(f) : f)); return; }
      case 'edit': case 'notepad': if (isFull) return P('This program requires Clawdows.'); launch('notepad', rest ? this.path(rest) : undefined); return;
      case 'start': if (isFull) return P('This program requires Clawdows.'); if (!runLine(rest || 'command')) P(`Cannot find the file '${rest}'.`); return;
      case 'crab': return P(TEXTS.crab); case 'sudo': case 'ls': case 'cat': case 'vi': case 'rm': return P(`Bad command or file name\n(This is DOS. Wrong decade, wrong operating system.)`);
    }
    if (/^cd[.\\]/.test(l.toLowerCase())) return this.exec('cd ' + l.slice(2)); if (/^dir[\/\\]/.test(l.toLowerCase())) return this.exec('dir ' + l.slice(3));
    const cand = [l, m[1]].flatMap(x => ['', '.EXE', '.COM', '.BAT', '.BAS'].map(e => this.path(x.replace(/"/g, '') + e))).find(p => { const n = FS.get(p); return n && !n.d; }), n = cand && FS.get(cand);
    if (n && FS.ext(cand) === 'bat') { for (const s of (n.data || '').split(/\r?\n/)) if (s.trim()) await this.exec(s.trim().replace(/^@/, '')); return; }
    if (n && FS.ext(cand) === 'bas') { const b = new Basic(this); await b.shell(cand); return; }
    if (/(con|nul)\\con/i.test(l)) return bluescreen();
    if (isFull && (n || ALIASES[c.replace(/\.(exe|com)$/, '')])) return P('This program requires Clawdows. Type WIN to start it.');
    if (n?.junk) return P('Program too big to fit in memory'); if (n) { openPath(cand); return; } if (runLine(l)) return; P('Bad command or file name');
  }
}
function openTerminal(title, ic, main) {
  const t = new Terminal(), win = new Win({ title, icon: ic, w: Math.min(640 + 16 + 14, Screen.w), h: Math.min(25 * 16 + 34, Screen.h - 32), cls: 'dosbox', crashable: true, onfocus: () => t.input.focus({ preventScroll: true }), minw: 200 });
  win.body.append(h('div.sunk.grow', { style: { background: '#000' } }, t.el)); main(t, win); return win;
}
app('dos', { title: 'MS-DOS Prompt', icon: 'dos', open: arg => openTerminal('MS-DOS Prompt', 'dos', (t, win) => { t.onexit = () => win.close(true); t.boot(undefined, typeof arg === 'string' && FS.get(arg) ? arg : null); }) });
app('format', { title: 'Format', icon: 'dos', open: () => APPS.dos.open() });
app('wincom', { title: 'WIN', icon: 'app', open: () => msgbox({ title: 'Clawdows', icon: 'info', text: 'You are already running Clawdows.\n\nRunning it again would only make it nervous.' }) });
