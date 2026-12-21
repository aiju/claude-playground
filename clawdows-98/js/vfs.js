'use strict';
/* A pretend FAT32 volume kept in localStorage.
   dir: { d: {name: node}, t }   file: { data, t, size?, app?, link?, sys? } */
const FS = {
  root: null, HOME: 'C:\\My Documents', DESK: 'C:\\WINDOWS\\Desktop', BIN: 'C:\\RECYCLED',
  boot() { this.root = Store.get('fs1', null) || this.fresh(); if (!this.root['C:']) this.root = this.fresh(); },
  parts: p => p.replace(/\//g, '\\').split('\\').filter(Boolean),
  base: p => FS.parts(p).pop() || '', ext: p => (p.match(/\.([^.\\]*)$/)?.[1] || '').toLowerCase(),
  parent(p) { const a = this.parts(p); a.pop(); return a.length ? a.join('\\') + (a.length === 1 ? '\\' : '') : ''; },
  join: (a, b) => (a.endsWith('\\') ? a : a + '\\') + b,
  same: (a, b) => FS.parts(a).join('\\').toLowerCase() === FS.parts(b).join('\\').toLowerCase(),
  within: (p, dir) => (FS.parts(p).join('\\') + '\\').toLowerCase().startsWith((FS.parts(dir).join('\\') + '\\').toLowerCase()),
  key(dir, name) { const l = name.toLowerCase(); return Object.keys(dir).find(k => k.toLowerCase() === l); },
  get(path) {
    const a = this.parts(path); if (!a.length) return null;
    let n = this.root[this.key(this.root, a[0])];
    for (const s of a.slice(1)) { if (!n?.d) return null; n = n.d[this.key(n.d, s)]; }
    return n || null;
  },
  real(path) { let out = [], n = { d: this.root }; for (const s of this.parts(path)) { const k = n?.d && this.key(n.d, s); if (!k) return path; out.push(k); n = n.d[k]; } return out.join('\\') + (out.length === 1 ? '\\' : ''); },
  isDir(p) { return !!this.get(p)?.d; },
  /* folders first, then by name */
  list(path) { const n = this.get(path); if (!n?.d) return []; return Object.entries(n.d).map(([name, node]) => ({ name, node, path: this.join(path, name) })).sort((a, b) => !!b.node.d - !!a.node.d || a.name.localeCompare(b.name, 'en', { numeric: true })); },
  bad(name) { return !name.trim() || /[\\/:*?"<>|]/.test(name) ? 'A filename cannot contain any of the following characters:\n        \\ / : * ? " < > |' : null; },
  size(n) { return n.d ? Object.values(n.d).reduce((s, x) => s + this.size(x), 0) : n.size ?? (n.data || '').length; },
  changed(...paths) { clearTimeout(this.timer); this.timer = setTimeout(() => { if (!Store.set('fs1', this.root) && !this.warned) { this.warned = true; msgbox({ title: 'Disk Full', icon: 'warning', text: 'There is not enough space in this browser to save your changes. They will be lost when you close the page.' }); } }, 300); Bus.emit('fs', paths); },
  write(path, data, extra) {
    const dir = this.get(this.parent(path)); if (!dir?.d) return false;
    const name = this.base(path), k = this.key(dir.d, name) || name; if (dir.d[k]?.d) return false;
    dir.d[k] = { ...(dir.d[k] || {}), data, t: Date.now(), ...extra }; this.changed(this.parent(path)); return true;
  },
  mkdir(path) { const dir = this.get(this.parent(path)); if (!dir?.d || this.key(dir.d, this.base(path))) return false; dir.d[this.base(path)] = { d: {}, t: Date.now() }; this.changed(this.parent(path)); return true; },
  del(path) { const dir = this.get(this.parent(path)), k = dir?.d && this.key(dir.d, this.base(path)); if (!k) return false; delete dir.d[k]; this.changed(this.parent(path)); return true; },
  unique(dir, name) { const n = this.get(dir); if (!this.key(n.d, name)) return name; const m = name.match(/^(.*?)(\.[^.]*)?$/); for (let i = 2; ; i++) { const t = `${m[1]} (${i})${m[2] || ''}`; if (!this.key(n.d, t)) return t; } },
  rename(path, name) { const dir = this.get(this.parent(path)), k = this.key(dir.d, this.base(path)), other = this.key(dir.d, name); if (!k || (other && other !== k)) return false; const n = dir.d[k]; delete dir.d[k]; dir.d[name] = n; this.changed(this.parent(path)); return true; },
  move(path, dir, name = this.base(path)) {
    const node = this.get(path), to = this.get(dir); if (!node || !to?.d || this.within(dir, path)) return null;
    if (this.same(this.parent(path), dir)) return path;
    const from = this.get(this.parent(path)); delete from.d[this.key(from.d, this.base(path))];
    const n = this.unique(dir, name); to.d[n] = node; this.changed(this.parent(path), dir); return this.join(dir, n);
  },
  copy(path, dir) { const node = this.get(path), to = this.get(dir); if (!node || !to?.d || (node.d && this.within(dir, path))) return null; const base = this.base(path), n = this.unique(dir, this.key(to.d, base) ? 'Copy of ' + base : base); to.d[n] = structuredClone(node); delete to.d[n].sys; this.changed(dir); return this.join(dir, n); },
  recycle(path) { const node = this.get(path), from = this.parent(path); if (!node) return; if (this.within(path, this.BIN)) return this.del(path); node.from = from; this.move(path, this.BIN); },
  unrecycle(path) { const n = this.get(path); if (!n) return; const to = n.from && this.isDir(n.from) ? n.from : this.DESK; delete n.from; this.move(path, to); },
  empty() { this.get(this.BIN).d = {}; this.changed(this.BIN); },
};

FS.fresh = () => {
  const T = Date.UTC(1998, 5, 25, 11, 1);
  const f = (data, x) => ({ data, t: T, ...x }), exe = (app, size, x) => ({ app, size, t: T, sys: 1, ...x }), dir = (d, x) => ({ d, t: T, ...x }), lnk = (link, x) => ({ link, size: 1, t: T, ...x }), sys = size => ({ size, t: T, sys: 1, junk: 1 });
  return {
    'A:': dir({}, { drive: 'floppy' }),
    'C:': dir({
      'My Documents': dir({
        'README.TXT': f(TEXTS.readme), 'Things to try.txt': f(TEXTS.things), 'Dear Diary.txt': f(TEXTS.diary), 'Kartoffelsalat.txt': f(TEXTS.salat),
        'BASIC': dir({ 'GUESS.BAS': f(TEXTS.basGuess), 'MANDEL.BAS': f(TEXTS.basMandel), 'SINE.BAS': f(TEXTS.basSine), 'MAZE.BAS': f(TEXTS.basMaze) }),
        'My Pictures': dir({}),
      }, { sys: 1 }),
      'Program Files': dir({
        'Accessories': dir({ 'MSPAINT.EXE': exe('paint', 344064), 'WORDPAD.EXE': sys(204800), 'MPLAYER.EXE': exe('media', 155648) }, { sys: 1 }),
        'Clawdscape': dir({ 'NAVIGATR.EXE': exe('web', 77824) }, { sys: 1 }), 'Games': dir({ 'SKI.EXE': exe('ski', 118784) }, { sys: 1 }),
      }, { sys: 1 }),
      'RECYCLED': dir({ 'New Text Document (7).txt': f('', { from: 'C:\\WINDOWS\\Desktop' }), 'passwords.txt': f('hunter2\r\nhunter3 (work)\r\n', { from: 'C:\\My Documents' }) }, { sys: 1, hidden: 1 }),
      'WINDOWS': dir({
        'COMMAND': dir({ 'EDIT.COM': exe('notepad', 69886), 'FORMAT.COM': exe('format', 49575), 'MEM.EXE': sys(32146), 'QBASIC.EXE': exe('basic', 194309), 'DELTREE.EXE': sys(19083) }, { sys: 1 }),
        'Desktop': dir({ 'Minesweeper.lnk': lnk('C:\\WINDOWS\\WINMINE.EXE'), 'Solitaire.lnk': lnk('C:\\WINDOWS\\SOL.EXE'), 'Paint.lnk': lnk('C:\\Program Files\\Accessories\\MSPAINT.EXE'), 'MS-DOS Prompt.lnk': lnk('C:\\COMMAND.COM'), 'Media Player.lnk': lnk('C:\\Program Files\\Accessories\\MPLAYER.EXE'), 'Clawd Assistant.lnk': lnk('C:\\WINDOWS\\CLAWD.EXE'), 'Things to try.txt.lnk': lnk('C:\\My Documents\\Things to try.txt') }, { sys: 1 }),
        'Media': dir({ 'ELISE.MID': f('', { tune: 'ELISE', size: 6144, sys: 1 }), 'PRELUDE.MID': f('', { tune: 'PRELUDE', size: 7211, sys: 1 }), 'GYMNO.MID': f('', { tune: 'GYMNO', size: 5120, sys: 1 }), 'KOROB.MID': f('', { tune: 'KOROB', size: 8040, sys: 1 }), 'LAGOON.MID': f('', { tune: 'LAGOON', size: 21472, sys: 1 }), 'CHORD.WAV': f('', { wav: 'chord', size: 24982, sys: 1 }), 'DING.WAV': f('', { wav: 'ding', size: 11586, sys: 1 }), 'TADA.WAV': f('', { wav: 'tada', size: 27804, sys: 1 }), 'CHIMES.WAV': f('', { wav: 'chimes', size: 15920, sys: 1 }), 'The Clawdows Sound.wav': f('', { wav: 'startup', size: 135876, sys: 1 }) }, { sys: 1 }),
        'SYSTEM': dir({ 'KERNEL32.DLL': sys(471040), 'USER.EXE': sys(544096), 'GDI.EXE': sys(312208), 'SHELL32.DLL': sys(1400832), 'VMM32.VXD': sys(927383), 'MSVCRT.DLL': sys(278581), 'Flying Clawds.scr': exe('saver', 35328, { arg: 'Flying Clawds' }), '3D Pipes.scr': exe('saver', 460288, { arg: '3D Pipes' }), '3D Maze.scr': exe('saver', 493056, { arg: '3D Maze' }), 'Mystify.scr': exe('saver', 27648, { arg: 'Mystify Your Mind' }) }, { sys: 1 }),
        'CALC.EXE': exe('calc', 94208), 'NOTEPAD.EXE': exe('notepad', 52736), 'WINMINE.EXE': exe('mines', 24176), 'SOL.EXE': exe('solitaire', 171392), 'EXPLORER.EXE': exe('explorer', 180224), 'DEFRAG.EXE': exe('defrag', 241664), 'CONTROL.EXE': exe('control', 2112), 'TASKMAN.EXE': exe('taskman', 28672), 'CLAWD.EXE': exe('clawd', 65535), 'WIN.COM': exe('wincom', 28590),
        'WIN.INI': f('; for 16-bit app support\r\n[windows]\r\nload=\r\nrun=\r\nNullPort=None\r\n\r\n[Desktop]\r\nWallpaper=(None)\r\nTileWallpaper=1\r\n\r\n[clawd]\r\nlegs=4\r\nmood=helpful\r\n'), 'SYSTEM.INI': f('[boot]\r\nshell=Explorer.exe\r\nmouse.drv=mouse.drv\r\n\r\n[386Enh]\r\nwoafont=dosapp.fon\r\n'),
      }, { sys: 1 }),
      'AUTOEXEC.BAT': f('@ECHO OFF\r\nSET BLASTER=A220 I5 D1 H5 P330 T6\r\nPATH C:\\WINDOWS;C:\\WINDOWS\\COMMAND\r\nLH C:\\WINDOWS\\COMMAND\\MSCDEX.EXE /D:MSCD001\r\n'), 'CONFIG.SYS': f('DEVICE=C:\\WINDOWS\\HIMEM.SYS\r\nDEVICE=C:\\WINDOWS\\EMM386.EXE NOEMS\r\nDOS=HIGH,UMB\r\nFILES=40\r\nBUFFERS=20\r\n'), 'COMMAND.COM': exe('dos', 93880), 'IO.SYS': sys(222390),
    }, { drive: 'hdd', label: '' }),
    'D:': dir({ 'AUTORUN.INF': f('[autorun]\r\nopen=WELCOME.EXE\r\n', { sys: 1 }), 'WELCOME.EXE': exe('welcome', 88064), 'EXTRAS': dir({ 'CRAB.TXT': f(TEXTS.crab, { sys: 1 }), 'LICENSE.TXT': f(TEXTS.licence, { sys: 1 }) }, { sys: 1 }) }, { drive: 'cdrom', label: 'CLAWD98_SE', ro: 1 }),
  };
};
const TEXTS = {
  readme: 'CLAWDOWS 98 README\r\n==================\r\n\r\nThank you for choosing Clawdows 98, the operating system that runs entirely inside a web page.\r\n\r\nSYSTEM REQUIREMENTS\r\n  - A 486DX/66 or better\r\n  - 16 MB of RAM (a browser tab will use rather more)\r\n  - A mouse. A real one, with a ball in it, if possible\r\n\r\nKNOWN ISSUES\r\n  - Drive A: is empty. It has always been empty.\r\n  - Opening C:\\CON\\CON from the Run box is not recommended.\r\n  - The yeti cannot be reasoned with.\r\n\r\nYour files are stored in this browser and nowhere else. To put everything back the way it was, run FORMAT C: from the MS-DOS Prompt.\r\n',
  things: 'THINGS TO TRY\r\n=============\r\n\r\n[ ] Win at Solitaire. It is worth it for the ending.\r\n[ ] Draw something in Paint, then File > Set As Wallpaper (Tiled)\r\n[ ] Right-click the desktop > Properties > Screen Saver > 3D Maze\r\n[ ] Right-click the desktop > Properties > Appearance > Hot Dog Stand\r\n[ ] Connect to the Internet. Mind the noise.\r\n[ ] Sign my guestbook!!\r\n[ ] Defragment drive C: and just watch for a while\r\n[ ] In the MS-DOS Prompt: DIR, TREE, MEM, then QBASIC MAZE.BAS\r\n[ ] Ski too far\r\n[ ] Start > Run > C:\\CON\\CON\r\n[ ] Drag a file to the Recycle Bin\r\n[ ] Ask Clawd for help writing a letter\r\n',
  diary: 'Thursday, 25 June 1998\r\n\r\nDear diary,\r\n\r\nInstalled Clawdows 98 today. It took 38 minutes and asked for the CD four times. The clouds are lovely.\r\n\r\nTried to download a song. 3.4 MB, estimated 19 minutes. Got to 96% and then Mum picked up the phone.\r\n\r\nWill try again tomorrow.\r\n',
  salat: 'Omas Kartoffelsalat\r\n-------------------\r\n1 kg festkochende Kartoffeln\r\n1 Zwiebel, fein gewürfelt\r\n250 ml heiße Brühe\r\n3 EL Essig, 4 EL Öl\r\n1 TL Senf\r\nSalz, Pfeffer, Schnittlauch\r\n\r\nKartoffeln kochen, pellen, noch warm in Scheiben schneiden. Brühe, Essig und Senf darübergießen, ziehen lassen. Öl erst zum Schluss. KEINE MAYONNAISE!!!\r\n',
  crab: '        _~^~^~_\r\n    \\) /  o o  \\ (/\r\n      \'_   -   _\'\r\n      / \'-----\' \\\r\n\r\nYou found the crab. The crab is pleased.\r\n',
  licence: 'CLAWDOWS 98 END USER LICENCE AGREEMENT\r\n\r\n1. You may use this software.\r\n2. You may not use this software to win arguments.\r\n3. By scrolling to the bottom without reading you agree to feed the crab.\r\n4. No warranty, expressed, implied, or shouted at the monitor.\r\n',
  basGuess: '10 REM GUESS THE NUMBER\r\n20 CLS\r\n30 PRINT "GUESS THE NUMBER"\r\n40 LET N = INT(RND * 100) + 1\r\n50 LET T = 0\r\n60 INPUT "YOUR GUESS (1-100)"; G\r\n70 T = T + 1\r\n80 IF G < N THEN PRINT "TOO LOW": GOTO 60\r\n90 IF G > N THEN PRINT "TOO HIGH": GOTO 60\r\n100 PRINT "CORRECT! IT TOOK YOU"; T; "GUESSES."\r\n110 BEEP\r\n120 INPUT "PLAY AGAIN (Y/N)"; A$\r\n130 IF UCASE$(A$) = "Y" THEN GOTO 20\r\n140 END\r\n',
  basMandel: '10 REM THE MANDELBROT SET, THE SLOW WAY\r\n20 CLS\r\n30 LET C$ = " .:-=+*#%@"\r\n40 FOR Y = -1.2 TO 1.2 STEP 0.11\r\n50 LET L$ = ""\r\n60 FOR X = -2.1 TO 0.7 STEP 0.0375\r\n70 LET A = 0: LET B = 0: LET I = 0\r\n80 LET T = A * A - B * B + X\r\n90 LET B = 2 * A * B + Y: LET A = T: LET I = I + 1\r\n100 IF I < 40 AND A * A + B * B < 4 THEN GOTO 80\r\n110 LET K = I MOD 10\r\n120 IF I = 40 THEN LET K = 9\r\n130 LET L$ = L$ + MID$(C$, K + 1, 1)\r\n140 NEXT X\r\n150 PRINT L$\r\n160 NEXT Y\r\n',
  basSine: '10 REM A WAVE\r\n20 FOR I = 0 TO 60\r\n30 COLOR 9 + I MOD 6\r\n40 PRINT TAB(38 + 30 * SIN(I / 5)); "CLAWD"\r\n50 NEXT I\r\n60 COLOR 7\r\n',
  basMaze: '10 REM PRESS ESC TO STOP\r\n20 COLOR 11\r\n30 FOR I = 1 TO 1800\r\n40 IF RND < 0.5 THEN PRINT CHR$(47); ELSE PRINT CHR$(92);\r\n50 NEXT I\r\n60 COLOR 7: PRINT\r\n',
};
