'use strict';
/* Every picture in the system, drawn at run time on a tiny pixel canvas.
   Letters are the 16 VGA colours plus a few extras. */
const PAL = {
  k: '#000000', w: '#ffffff', g: '#808080', s: '#c0c0c0', e: '#dfdfdf',
  y: '#ffff00', Y: '#808000', b: '#0000ff', B: '#000080', t: '#008080', c: '#00ffff',
  r: '#ff0000', R: '#800000', n: '#00ff00', N: '#008000', m: '#ff00ff', M: '#800080',
  o: '#d97757', O: '#a4502f', f: '#fff39c', F: '#ffce63', D: '#9c6500', l: '#a6caf0', p: '#ffc0cb', u: '#1084d0',
};
const col = c => PAL[c] || c;

class Pixels {
  constructor(w, h = w) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.w = w; this.canvas.height = this.h = h;
    this.c = this.canvas.getContext('2d');
  }
  px(x, y, c) { this.c.fillStyle = col(c); this.c.fillRect(x, y, 1, 1); return this; }
  rect(x, y, w, h, c) { this.c.fillStyle = col(c); this.c.fillRect(x, y, w, h); return this; }
  dither(x, y, w, h, a, b) {
    this.rect(x, y, w, h, a);
    for (let j = 0; j < h; j++) for (let i = (j & 1); i < w; i += 2) this.px(x + i, y + j, b);
    return this;
  }
  frame(x, y, w, h, tl, br = tl) {
    this.rect(x, y, w, 1, tl).rect(x, y, 1, h, tl);
    return this.rect(x, y + h - 1, w, 1, br).rect(x + w - 1, y, 1, h, br);
  }
  /* a raised slab with a dark outline on the shadow side */
  box(x, y, w, h, face = 's', hi = 'w', lo = 'g', out = 'k') {
    this.rect(x, y, w, h, face).frame(x, y, w, h, 'g', out);
    return this.frame(x + 1, y + 1, w - 2, h - 2, hi, lo);
  }
  line(x0, y0, x1, y1, c) {
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    for (let e = dx + dy; ;) {
      this.px(x0, y0, c);
      if (x0 === x1 && y0 === y1) return this;
      const e2 = 2 * e;
      if (e2 >= dy) { e += dy; x0 += sx; }
      if (e2 <= dx) { e += dx; y0 += sy; }
    }
  }
  poly(pts, fill, out) {
    const ys = pts.map(p => p[1]);
    if (fill) for (let y = Math.min(...ys); y <= Math.max(...ys); y++) {
      const xs = [];
      pts.forEach(([x0, y0], i) => {
        const [x1, y1] = pts[(i + 1) % pts.length];
        if ((y0 <= y) !== (y1 <= y)) xs.push(x0 + (y - y0) / (y1 - y0) * (x1 - x0));
      });
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) this.rect(Math.round(xs[i]), y, Math.round(xs[i + 1]) - Math.round(xs[i]) + 1, 1, fill);
    }
    if (out) pts.forEach((p, i) => this.line(...p, ...pts[(i + 1) % pts.length], out));
    return this;
  }
  /* circle/ellipse in a bounding box, hard edged */
  oval(x, y, w, h, fill, out) {
    const cx = x + w / 2, cy = y + h / 2;
    const inside = (i, j) => ((i + .5 - cx) / (w / 2)) ** 2 + ((j + .5 - cy) / (h / 2)) ** 2 <= 1.02;
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (inside(i, j)) {
      const edge = !inside(i - 1, j) || !inside(i + 1, j) || !inside(i, j - 1) || !inside(i, j + 1);
      if (edge && out) this.px(i, j, out); else if (fill) this.px(i, j, fill);
    }
    return this;
  }
  art(x, y, rows, map = {}) {
    rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== '.' && ch !== ' ') this.px(x + i, y + j, map[ch] || ch); }));
    return this;
  }
  blit(src, x, y, w = src.width, h = src.height) {
    this.c.imageSmoothingEnabled = false; this.c.drawImage(src, x, y, w, h); return this;
  }
  url() { return this.canvas.toDataURL(); }
}

const CLAWD = [
  '..ooooooooooo..',
  '..ooooooooooo..',
  '..ookoooookoo..',
  'ooookoooookoooo',
  'ooooooooooooooo',
  '..ooooooooooo..',
  '..ooooooooooo..',
  '...o.o...o.o...',
  '...o.o...o.o...'];
const CLAWD_MINI = ['.ooooooooo.', '.okoooooko.', 'ooooooooooo', '.ooooooooo.', '..o.o.o.o..'];

/* ---------- shapes shared between icons ---------- */
const S = {
  folder(g, y = 0, open = false) {
    g.poly([[2, 8 + y], [4, 6 + y], [12, 6 + y], [14, 8 + y], [28, 8 + y], [28, 26 + y], [2, 26 + y]], 'F', 'D');
    if (open) {
      g.poly([[7, 13 + y], [31, 13 + y], [27, 26 + y], [2, 26 + y]], 'f', 'k').line(8, 14 + y, 29, 14 + y, 'w').rect(3, 27 + y, 26, 1, 'g');
    } else {
      g.rect(3, 10 + y, 25, 16, 'f').rect(3, 10 + y, 25, 1, 'w').rect(3, 10 + y, 1, 16, 'w').rect(27, 11 + y, 1, 15, 'F').rect(4, 25 + y, 24, 1, 'F');
      g.rect(29, 9 + y, 1, 19, 'k').rect(3, 27 + y, 27, 1, 'k');
    }
    return g;
  },
  page(g, x = 6, y = 2, w = 20, h = 28) {
    g.poly([[x, y], [x + w - 7, y], [x + w - 1, y + 6], [x + w - 1, y + h - 1], [x, y + h - 1]], 'w', 'g');
    g.rect(x + w - 1, y + 6, 1, h - 6, 'k').rect(x, y + h - 1, w, 1, 'k');
    return g.poly([[x + w - 7, y], [x + w - 7, y + 6], [x + w - 1, y + 6]], 's', 'k');
  },
  window(g, x, y, w, h, body = 'w') {
    return g.box(x, y, w, h).rect(x + 2, y + 2, w - 4, 3, 'B').rect(x + 2, y + 6, w - 4, h - 8, body).px(x + w - 4, y + 3, 'w');
  },
  drive(g, y = 13) {
    g.poly([[6, y], [30, y], [26, y + 5], [1, y + 5]], 'e', 'g').rect(1, y + 5, 26, 9, 's').frame(1, y + 5, 26, 9, 'w', 'g');
    g.poly([[27, y + 5], [30, y + 1], [30, y + 9], [27, y + 13]], 'g', 'k');
    return g.rect(1, y + 14, 27, 1, 'k');
  },
  monitor(g, x, y, w, h, screen = 't') {
    g.box(x, y, w, h).frame(x + 3, y + 3, w - 6, h - 6, 'g', 'w');
    return g.rect(x + 4, y + 4, w - 8, h - 8, screen);
  },
  globe(g, x, y, d) {
    g.oval(x, y, d, d, 'u', 'B');
    const land = d > 14
      ? ['...nnnn.....', '..nnnnn..n..', '.nnnnn..nnnn', '.nnnn...nnnn', '..nnn....nnn', '...nnn...nn.', '....nnn..n..', '....nnnn....', '.....nnn....', '.....nn.....']
      : ['..nn....', '.nnn.nn.', '.nn..nnn', '..nn..n.', '...nn...', '...n....'];
    const s = d > 20 ? 1.6 : 1;
    land.forEach((r, j) => [...r].forEach((c, i) => { if (c === 'n') g.rect(x + 2 + Math.round(i * s), y + 2 + Math.round(j * s), Math.ceil(s), Math.ceil(s), 'N'); }));
    return g.line(x + (d >> 2), y + 3, x + (d >> 2) + 2, y + 2, 'c');
  },
  clock(g, x, y, d) {
    g.oval(x, y, d, d, 'w', 'k');
    const c = x + (d >> 1), m = y + (d >> 1);
    return g.line(c, m, c, y + 3, 'k').line(c, m, c + (d >> 2), m, 'k').px(c, y + 1, 'g').px(c, y + d - 2, 'g').px(x + 1, m, 'g').px(x + d - 2, m, 'g');
  },
  note(g, x, y, c = 'B') {
    return g.oval(x, y + 11, 6, 5, c).rect(x + 5, y + 1, 2, 13, c).rect(x + 5, y, 10, 3, c).rect(x + 13, y + 1, 2, 11, c).oval(x + 8, y + 9, 6, 5, c);
  },
  speaker(g, x, y, s = 1) {
    g.rect(x, y + 5 * s, 4 * s, 6 * s, 'y').frame(x, y + 5 * s, 4 * s, 6 * s, 'k');
    return g.poly([[x + 4 * s, y + 5 * s], [x + 9 * s, y], [x + 9 * s, y + 16 * s - 1], [x + 4 * s, y + 11 * s - 1]], 'y', 'k');
  },
  mine(g, cx, cy, r) {
    g.line(cx, cy - r - 3, cx, cy + r + 3, 'k').line(cx - r - 3, cy, cx + r + 3, cy, 'k');
    g.line(cx - r, cy - r, cx + r, cy + r, 'k').line(cx - r, cy + r, cx + r, cy - r, 'k');
    return g.oval(cx - r, cy - r, 2 * r + 1, 2 * r + 1, 'k').rect(cx - (r >> 1), cy - (r >> 1), 2, 2, 'w');
  },
  gear(g, cx, cy, c = 's') {
    for (let a = 0; a < 8; a++) {
      const x = Math.round(cx + Math.cos(a * Math.PI / 4) * 6), y = Math.round(cy + Math.sin(a * Math.PI / 4) * 6);
      g.rect(x - 1, y - 1, 3, 3, 'k');
    }
    g.oval(cx - 6, cy - 6, 13, 13, c, 'k').oval(cx - 2, cy - 2, 5, 5, 'w', 'k');
    return g.line(cx - 4, cy - 2, cx - 2, cy - 4, 'w');
  },
};

/* ---------- 32x32 ---------- */
const BIG = {
  computer: g => {
    S.monitor(g, 5, 1, 22, 18).rect(9, 5, 14, 10, 't').line(10, 6, 14, 6, 'c').px(10, 7, 'c');
    g.rect(12, 19, 8, 2, 'g').box(2, 21, 28, 8).rect(17, 24, 10, 1, 'k').rect(17, 25, 10, 1, 'w').rect(5, 24, 2, 2, 'n').rect(9, 24, 4, 1, 'g').rect(3, 29, 28, 1, 'g');
  },
  folder: g => S.folder(g), folderopen: g => S.folder(g, 0, true),
  programs: g => { S.folder(g); S.window(g, 9, 13, 16, 12); },
  documents: g => { S.folder(g, 0, true); g.poly([[10, 3], [21, 3], [25, 7], [25, 12], [10, 12]], 'w', 'g').line(13, 6, 19, 6, 'B').line(13, 8, 22, 8, 'B').line(13, 10, 22, 10, 'B'); },
  favorites: g => { S.folder(g); g.art(10, 12, ['.....r.....', '....rrr....', 'rrrrrrrrrrr', '.rrrrrrrrr.', '..rrrrrrr..', '..rrrrrrr..', '.rrr...rrr.', '.rr.....rr.']); },
  floppy: g => { S.drive(g).rect(6, 21, 16, 2, 'k').rect(11, 20, 6, 4, 'g').rect(5, 25, 3, 1, 'n'); g.box(9, 2, 14, 13, 'B', 'u', 'k').rect(12, 3, 8, 4, 's').rect(17, 4, 2, 2, 'k').rect(12, 9, 8, 5, 'w').line(13, 11, 18, 11, 'g'); },
  hdd: g => S.drive(g, 9).rect(4, 21, 3, 1, 'n').rect(4, 17, 14, 1, 'g').rect(4, 18, 14, 1, 'w').rect(22, 17, 2, 3, 'g'),
  cdrom: g => { S.drive(g, 13); g.oval(6, 1, 19, 17, 'e', 'g').poly([[15, 9], [22, 4], [24, 8]], 'c').poly([[15, 9], [8, 13], [7, 9]], 'p').poly([[15, 9], [10, 4], [14, 2]], 'f').oval(12, 6, 7, 7, 'w', 'g').rect(4, 22, 17, 2, 'k').rect(5, 25, 2, 1, 'n'); },
  recycle: g => bin(g, false), recyclefull: g => bin(g, true),
  text: g => { S.page(g); for (let i = 0; i < 9; i++) g.rect(9, 9 + i * 2, [12, 13, 10, 13, 12, 7, 13, 11, 6][i], 1, i % 5 ? 'g' : 'B'); },
  notepad: g => {
    g.box(5, 4, 21, 26, 'c', 'w', 't').rect(7, 9, 17, 19, 'w');
    for (let i = 0; i < 8; i++) g.rect(9, 11 + i * 2, 13 - (i * 5 % 6), 1, 'g');
    for (let i = 0; i < 7; i++) g.rect(7 + i * 3, 2, 1, 5, 'k').px(6 + i * 3, 2, 'g');
    g.poly([[28, 11], [30, 13], [21, 27], [18, 29], [19, 25]], 'y', 'k').rect(27, 11, 3, 3, 'r').px(18, 29, 'k').px(19, 28, 'k');
  },
  image: g => { S.page(g); g.rect(9, 10, 14, 14, 'l').frame(9, 10, 14, 14, 'k').oval(17, 12, 4, 4, 'y').poly([[10, 22], [14, 15], [18, 22]], 'N').poly([[15, 22], [19, 18], [21, 22]], 'n'); },
  sound: g => { S.page(g); S.note(g, 9, 11); },
  html: g => { S.page(g); S.globe(g, 8, 10, 16); },
  app: g => S.window(g, 3, 5, 26, 21).rect(6, 13, 8, 1, 'g').rect(6, 15, 12, 1, 'g').rect(6, 17, 10, 1, 'g'),
  bat: g => { S.window(g, 3, 3, 26, 22); S.gear(g, 13, 18); S.gear(g, 22, 23, 'y'); },
  paint: g => {
    g.poly([[3, 14], [9, 7], [18, 5], [27, 9], [29, 17], [23, 20], [22, 25], [13, 28], [5, 24]], 'F', 'k').oval(15, 19, 5, 5, 'w', 'k');
    g.oval(6, 13, 5, 4, 'r').oval(11, 8, 5, 4, 'b').oval(18, 8, 5, 4, 'n').oval(23, 13, 4, 4, 'y', 'Y').oval(7, 19, 5, 4, 'm');
    g.poly([[29, 1], [31, 3], [19, 17], [17, 15]], 'D', 'k').poly([[17, 14], [20, 17], [16, 20], [13, 20]], 'u', 'k');
  },
  mines: g => { g.rect(0, 0, 32, 32, 's').frame(0, 0, 32, 32, 'w', 'g'); S.mine(g, 15, 15, 8); },
  solitaire: g => {
    const card = (x, y, c, rows) => g.rect(x + 1, y, 16, 22, 'w').rect(x, y + 1, 18, 20, 'w').frame(x, y, 18, 22, 'k').px(x, y, 's').px(x + 17, y, 's').px(x, y + 21, 's').px(x + 17, y + 21, 's').art(x + 3, y + 3, rows, { x: c });
    g.dither(3, 1, 18, 22, 'B', 'u').frame(3, 1, 18, 22, 'k');
    card(11, 8, 'r', ['..x..x..', '.xxxxxx.', '.xxxxxx.', '.xxxxxx.', '..xxxx..', '...xx...', '........', '....x..x', '...xxxxx', '...xxxxx', '....xxx.', '.....x..']);
  },
  calc: g => {
    g.box(6, 2, 20, 28).rect(9, 5, 14, 5, 'w').frame(9, 5, 14, 5, 'k', 'e').rect(18, 7, 3, 1, 'k');
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) g.rect(9 + i * 4, 12 + j * 4, 2, 3, i === 3 ? 'r' : 'B').rect(10 + i * 4, 13 + j * 4, 2, 2, i === 3 ? 'R' : 'k');
  },
  dos: g => { S.window(g, 1, 4, 30, 24, 'k').art(4, 13, ['.ww.........w......', 'w..w.w......w......', 'w............w.....', 'w............w.....', 'w..w.w........w....', '.ww...........w....', '...................', '...........wwwww...']); },
  basic: g => { S.window(g, 1, 4, 30, 24, 'B').art(4, 12, ['ww...w...ww', 'w.w.w.w.w..', 'ww..www..w.', 'w.w.w.w...w', 'ww..w.w.ww.'], { w: 'y' }).rect(4, 19, 14, 1, 'w').rect(4, 21, 9, 1, 'w').rect(4, 23, 18, 1, 'w'); },
  media: g => {
    g.box(2, 3, 28, 24).rect(5, 6, 22, 13, 'k').frame(5, 6, 22, 13, 'g', 'w');
    [4, 8, 6, 10, 7, 9, 3].forEach((h, i) => g.rect(7 + i * 3, 18 - h, 2, h, 'n').rect(7 + i * 3, 18 - h, 2, 2, h > 7 ? 'r' : 'y'));
    g.poly([[6, 21], [6, 25], [9, 23]], 'k').rect(12, 21, 2, 4, 'k').rect(15, 21, 2, 4, 'k').rect(20, 21, 4, 4, 'k');
  },
  web: g => { S.globe(g, 4, 4, 24); g.line(1, 23, 8, 25, 'F').line(8, 25, 20, 19, 'F').line(20, 19, 29, 10, 'F').line(29, 10, 30, 6, 'F').line(1, 24, 8, 26, 'k').line(8, 26, 21, 20, 'k').line(21, 20, 30, 10, 'k').rect(28, 4, 3, 3, 'o'); },
  mail: g => { g.poly([[3, 8], [28, 8], [28, 24], [3, 24]], 'w', 'k').line(4, 9, 15, 17, 'g').line(27, 9, 16, 17, 'g').line(4, 23, 12, 16, 's').line(27, 23, 19, 16, 's').rect(4, 25, 26, 1, 'g').rect(23, 10, 3, 4, 'r'); },
  dialup: g => { S.monitor(g, 1, 1, 18, 14, 'B').box(3, 15, 14, 4); g.box(13, 19, 18, 10, 'F', 'w', 'D').rect(18, 22, 8, 4, 'w').frame(18, 22, 8, 4, 'D').poly([[11, 17], [16, 14], [28, 14], [31, 17], [31, 20], [27, 20], [26, 17], [17, 17], [16, 20], [11, 20]], 'F', 'k'); },
  defrag: g => {
    S.drive(g, 13); const c = 'bburcbwbtbrbcwbbub';
    for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) g.rect(4 + i * 4, 1 + j * 4, 3, 3, c[(j * 6 + i) % 18]).frame(3 + i * 4, j * 4, 5, 5, 'k');
  },
  display: g => { S.monitor(g, 2, 2, 28, 22).rect(6, 6, 20, 14, 't').oval(9, 8, 6, 6, 'y').poly([[12, 19], [18, 10], [25, 19]], 'N').rect(11, 24, 10, 3, 'g').box(7, 27, 18, 4); },
  control: g => {
    S.folder(g); g.oval(14, 11, 13, 13, 'w', 'k').line(20, 17, 24, 13, 'r').rect(19, 16, 3, 3, 'k').rect(6, 13, 2, 12, 'g').rect(5, 16, 4, 3, 'r').rect(10, 13, 2, 12, 'g').rect(9, 20, 4, 3, 'b');
  },
  datetime: g => {
    g.box(2, 6, 20, 22, 'w', 'w', 's').rect(3, 7, 18, 4, 'r'); for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) g.rect(4 + i * 3 + (i > 2), 13 + j * 4, 2, 2, (i + j) % 7 ? 'g' : 'B');
    S.clock(g, 14, 13, 17);
  },
  sounds: g => { S.speaker(g, 3, 5, 1.4 | 0 || 1); g.poly([[3, 11], [9, 11], [18, 3], [18, 28], [9, 20], [3, 20]], 'y', 'k').rect(9, 11, 1, 10, 'k').line(10, 12, 17, 6, 'w').rect(4, 18, 5, 2, 'Y').poly([[10, 18], [17, 24], [17, 27], [10, 20]], 'Y'); for (const [x, h] of [[21, 5], [24, 9], [27, 13]]) g.line(x, 15 - h, x + 2, 12, 'B').line(x + 2, 12, x + 2, 19, 'B').line(x + 2, 19, x, 16 + h, 'B'); },
  system: g => { BIG.computer(g); S.gear(g, 23, 22, 'y'); },
  mouse: g => { g.oval(9, 8, 15, 22, 'e', 'k').line(9, 17, 23, 17, 'k').line(16, 9, 16, 17, 'k').line(12, 12, 12, 24, 'w').line(16, 8, 16, 5, 'k').line(16, 5, 22, 2, 'k').line(22, 2, 28, 4, 'k'); },
  addremove: g => { g.box(3, 12, 24, 16, 'F', 'f', 'D').line(15, 13, 15, 26, 'D').oval(13, 2, 16, 15, 'e', 'k').oval(19, 7, 4, 4, 'w', 'k').line(22, 5, 25, 7, 'c'); },
  screensaver: g => { S.monitor(g, 2, 2, 28, 22, 'k').rect(11, 24, 10, 3, 'g').box(7, 27, 18, 4); for (const [x, y, c] of [[8, 8, 'w'], [12, 16, 'c'], [22, 9, 'w'], [18, 14, 'y'], [24, 17, 'w'], [15, 7, 'g'], [9, 13, 'g']]) g.px(x, y, c); g.rect(17, 10, 2, 2, 'w'); },
  ski: g => {
    g.rect(1, 1, 30, 30, 'w').frame(0, 0, 32, 32, 'g', 'k').poly([[23, 4], [18, 14], [28, 14]], 'N', 'k').poly([[23, 9], [17, 20], [29, 20]], 'N', 'k').rect(22, 21, 3, 4, 'D');
    g.oval(9, 6, 5, 5, 'F', 'k').rect(8, 11, 7, 8, 'r').line(7, 12, 4, 17, 'b').line(15, 12, 18, 16, 'b').rect(9, 19, 2, 5, 'B').rect(12, 19, 2, 5, 'B').line(4, 23, 14, 29, 'k').line(9, 22, 19, 28, 'k');
  },
  clawd: g => g.blit(new Pixels(15, 9).art(0, 0, CLAWD).canvas, 1, 7, 30, 18),
  help: g => {
    g.poly([[4, 6], [22, 2], [28, 5], [28, 26], [10, 30], [4, 27]], 'M', 'k').poly([[10, 9], [28, 5], [28, 26], [10, 30]], 'm', 'k').rect(6, 27, 4, 1, 'w');
    g.art(15, 11, ['..yyyy.', '.yy..yy', '.....yy', '....yy.', '...yy..', '...yy..', '.......', '...yy..', '...yy..']);
  },
  run: g => { S.window(g, 7, 9, 24, 19).rect(1, 13, 8, 1, 'k').rect(3, 17, 6, 1, 'k').rect(0, 21, 9, 1, 'k').rect(12, 18, 14, 2, 'B').rect(12, 22, 9, 1, 'g'); },
  find: g => { S.page(g, 3, 2, 18, 24).rect(6, 9, 9, 1, 'g').rect(6, 11, 11, 1, 'g'); g.oval(10, 10, 14, 14, 'l', 'k').oval(11, 11, 12, 12, null, 'g').line(14, 14, 16, 13, 'w').poly([[21, 22], [23, 20], [30, 27], [28, 30]], 'D', 'k'); },
  settings: g => { S.folder(g); S.gear(g, 16, 18); },
  shutdown: g => { S.monitor(g, 2, 3, 24, 19, 'B').rect(9, 22, 10, 3, 'g').box(5, 25, 18, 4); g.oval(18, 15, 13, 13, 'r', 'k').rect(23, 14, 3, 7, 'k').rect(24, 15, 1, 5, 'w').oval(21, 19, 7, 6, null, 'w').rect(23, 19, 3, 2, 'r').rect(24, 17, 1, 5, 'w'); },
  logoff: g => { g.oval(10, 2, 10, 11, 'F', 'k').rect(10, 2, 10, 4, 'D').poly([[5, 28], [7, 17], [13, 14], [18, 14], [23, 17], [25, 28]], 'u', 'k').poly([[14, 14], [17, 14], [16, 22]], 'w', 'k').poly([[27, 14], [27, 18], [31, 13], [27, 8], [27, 12], [22, 12], [22, 14]], 'y', 'k'); },
  error: g => { g.oval(3, 3, 27, 27, 'g').oval(1, 1, 28, 28, 'r', 'R'); for (let i = -2; i <= 2; i++) g.line(9 + Math.max(i, 0), 9 - Math.min(i, 0), 20 + Math.min(i, 0), 20 - Math.max(i, 0), 'w').line(20 - Math.max(i, 0), 9 - Math.min(i, 0), 9 - Math.min(i, 0), 20 - Math.max(i, 0), 'w'); },
  warning: g => { g.poly([[17, 4], [31, 30], [4, 30]], 'g').poly([[15, 2], [29, 28], [1, 28]], 'y', 'k').rect(14, 10, 3, 9, 'k').rect(15, 19, 1, 2, 'k').rect(14, 23, 3, 3, 'k'); },
  info: g => balloon(g).art(12, 6, ['..bb..', '..bb..', '......', '.bbb..', '..bb..', '..bb..', '..bb..', '..bb..', '..bb..', '.bbbb.']),
  question: g => balloon(g).art(11, 6, ['..bbbb..', '.bb..bb.', '.bb..bb.', '.....bb.', '....bb..', '...bb...', '...bb...', '........', '...bb...', '...bb...']),
  network: g => { S.monitor(g, 1, 2, 16, 13, 't').box(1, 15, 16, 4); S.monitor(g, 15, 12, 16, 13, 't').box(15, 25, 16, 4).line(8, 19, 8, 27, 'k').line(8, 27, 14, 27, 'k'); },
  key: g => g.oval(3, 8, 14, 14, 'y', 'Y').oval(6, 12, 5, 5, 'w', 'Y').rect(16, 13, 13, 4, 'y').frame(16, 13, 13, 4, 'Y').rect(22, 17, 3, 4, 'y').rect(26, 17, 3, 5, 'y'),
};
function balloon(g) {
  g.oval(4, 3, 26, 23, 'g').oval(2, 1, 26, 23, 'w', 'k');
  return g.poly([[17, 21], [24, 21], [24, 30]], 'w').line(17, 23, 24, 30, 'k').line(24, 30, 24, 21, 'k').rect(18, 20, 6, 3, 'w');
}
function bin(g, full) {
  if (full) g.poly([[8, 7], [12, 1], [16, 6]], 'w', 'g').poly([[14, 6], [19, 0], [24, 6]], 'w', 'g').poly([[11, 7], [15, 3], [20, 7]], 'e', 'g').line(18, 3, 20, 5, 'B');
  g.poly([[5, 8], [27, 8], [23, 30], [9, 30]], 's', 'g').dither(8, 11, 17, 17, 'e', 's');
  g.poly([[4, 8], [5, 11], [9, 29], [5, 11]], null, 'g').line(27, 9, 23, 30, 'k').line(26, 10, 22, 29, 'g').line(9, 30, 23, 30, 'k');
  g.oval(4, 5, 24, 6, full ? null : 'g', 'k').oval(5, 5, 22, 5, full ? 'w' : 'g', 'w'); if (full) g.dither(8, 6, 16, 3, 'w', 'e');
  g.art(10, 14, ['....NNN....', '...N.N.N...', '..NN...NN..', '..N.....N..', '...........', '.N.......N.', 'NNN.....NNN', '.N.......N.', '.NN.....NN.', '..NNN.NNN..', '.....N.....']);
}

/* ---------- 16x16 ---------- */
const page16 = ['..gggggggg......', '..gwwwwwwgk.....', '..gwwwwwwgsk....', '..gwwwwwwkkkk...', '..gwwwwwwwwwk...', '..gwwwwwwwwwk...', '..gwwwwwwwwwk...', '..gwwwwwwwwwk...', '..gwwwwwwwwwk...', '..gwwwwwwwwwk...', '..gwwwwwwwwwk...', '..gwwwwwwwwwk...', '..gwwwwwwwwwk...', '..gwwwwwwwwwk...', '..kkkkkkkkkkk...'];
const small16 = {
  folder(g) { g.art(0, 2, ['..DDDDD.........', '.DffffFD........', '.DFFFFFFDDDDDDD.', '.DffffffffffffDk', '.DfwwwwwwwwwwfDk', '.DfwfFfFfFfFfFDk', '.DwfFfFfFfFfFfDk', '.DfFfFfFfFfFfFDk', '.DwfFfFfFfFfFfDk', '.DfFfFfFfFfFfFDk', '.DDDDDDDDDDDDDDk', '..kkkkkkkkkkkkkk']); return g; },
  win(g, body = 'w') { g.rect(1, 2, 14, 12, 's').frame(1, 2, 14, 12, 'w', 'k').frame(2, 3, 12, 10, 's', 'g').rect(3, 4, 10, 2, 'B').rect(3, 7, 10, 5, body); return g; },
};
const LITTLE = {
  computer: g => g.art(1, 1, ['..gggggggggg..', '..gwwwwwwwwsk.', '..gwkkkkkkgsk.', '..gwktccttesk.', '..gwktttttesk.', '..gwktttttesk.', '..gwktttttesk.', '..gwgeeeeeesk.', '..gsssssssssk.', '..kkkkkkkkkkk.', '.gwwwwwwwwwwsk', '.gwnsssgkkkksk', '.gssssssssssgk', '.kkkkkkkkkkkkk']),
  folder: g => small16.folder(g),
  folderopen: g => g.art(0, 2, ['...DDDD.........', '..DffffD........', '..DfffffDDDDD...', '..DffffffffffD..', '..DfDkkkkkkkkkkk', '..DfkfwfwfwfwfFk', '..DkfwfwfwfwfFk.', '..DkwfwfwfwfFfk.', '..kfwfwfwfwfFk..', '..kwfwfwfwfFfk..', '..kkkkkkkkkkk...']),
  programs: g => { small16.folder(g); g.rect(4, 6, 9, 7, 's').frame(4, 6, 9, 7, 'w', 'k').rect(5, 7, 7, 1, 'B').rect(5, 9, 6, 3, 'w'); },
  documents: g => { small16.folder(g); g.rect(5, 1, 8, 6, 'w').frame(5, 1, 8, 6, 'g').rect(7, 3, 4, 1, 'B').rect(7, 5, 4, 1, 'B'); },
  floppy: g => g.art(0, 2, ['....kkkkkkk.....', '....kBssBBk.....', '....kBBBBBk.....', '....kBwwwBk.....', '..gggggggggggg..', '.geeeeeeeeeeegk.', 'gwwwwwwwwwwwsgk.', 'gwskkkkkkkkssgk.', 'gwssssssssnssgk.', 'gssssssssssssk..', 'kkkkkkkkkkkkk...']),
  hdd: g => g.art(0, 4, ['...gggggggggggg.', '..geeeeeeeeeegk.', '.geeeeeeeeeeggk.', 'gwwwwwwwwwwwsgk.', 'gwsssssssssssgk.', 'gwsggggggssnsgk.', 'gsssssssssssgk..', 'kkkkkkkkkkkkk...']),
  cdrom: g => { g.oval(3, 0, 11, 10, 'e', 'g').line(9, 3, 11, 2, 'c').line(5, 6, 7, 6, 'm').rect(7, 4, 3, 2, 'w').px(8, 4, 'g'); g.art(0, 8, ['gwwwwwwwwwwwwsgk', 'gwskkkkkkkkksssk', 'gwsssssssssnsssk', 'gsssssssssssssgk', 'kkkkkkkkkkkkkkkk']); },
  recycle: g => g.art(2, 1, ['..ggggggg...', '.gwgggggwk..', '.gwwwwwwwk..', '.gsesesesk..', '.gesNNNesk..', '.gsNesNsek..', '..gNsesNk...', '..gsesesk...', '..gNNsNNk...', '..gsNNNsk...', '..gsesesk...', '...gsesk....', '...kkkkk....']),
  recyclefull: g => g.art(2, 0, ['...gg.gg....', '..gwwgwwg...', '.gwwBwwwwk..', '.gwwwwwwwk..', '.gsesesesk..', '.gesNNNesk..', '.gsNesNsek..', '..gNsesNk...', '..gsesesk...', '..gNNsNNk...', '..gsNNNsk...', '..gsesesk...', '...gsesk....', '...kkkkk....']),
  text: g => g.art(0, 0, page16).rect(4, 4, 3, 1, 'B').rect(4, 6, 6, 1, 'g').rect(4, 8, 7, 1, 'g').rect(4, 10, 5, 1, 'g').rect(4, 12, 6, 1, 'g'),
  notepad: g => g.art(1, 0, ['..k.k.k.k.k...', '.gkgkgkgkgkg..', '.gccccccccctk.', '.gcwwwwwwwwtk.', '.gcwggggggwtk.', '.gcwwwwwwwwtk.', '.gcwgggggwwtk.', '.gcwwwwwwwwtk.', '.gcwggggggwtk.', '.gcwwwwwwwwtk.', '.gcwggggwwwtk.', '.gcwwwwwwwwtk.', '.gcwwwwwwwwtk.', '.gttttttttttk.', '.kkkkkkkkkkkk.']),
  image: g => { g.art(0, 0, page16).rect(4, 5, 7, 7, 'l').frame(4, 5, 7, 7, 'k').px(9, 6, 'y').poly([[5, 10], [7, 7], [9, 10]], 'N'); },
  sound: g => { g.art(0, 0, page16).rect(6, 5, 1, 6, 'B').rect(9, 5, 1, 5, 'B').rect(6, 5, 4, 2, 'B').rect(4, 10, 3, 2, 'B').rect(8, 9, 2, 2, 'B'); },
  html: g => { g.art(0, 0, page16); g.oval(3, 5, 8, 8, 'u', 'B').rect(5, 7, 2, 2, 'n').rect(7, 9, 2, 2, 'n'); },
  app: g => small16.win(g),
  bat: g => { small16.win(g).oval(5, 6, 7, 7, 'y', 'k').rect(8, 9, 1, 1, 'k').px(4, 9, 'k').px(12, 9, 'k').px(8, 5, 'k').px(8, 13, 'k'); },
  paint: g => g.art(0, 1, ['.............kk.', '....kkkkkk..kDk.', '..kkFFFFFFkkDk..', '.kFFbbFFnnFkDk..', '.kFFbbFFnnkDkk..', 'kFrrFFFFFkukFFk.', 'kFrrFFFFkuukyyFk', 'kFFFFFFFkukFyyFk', 'kFmmFFwwkkFFFFk.', '.kmmFwwwwFFFkk..', '.kFFFFwwFFFk....', '..kkFFFFFFFk....', '....kkkkkkk.....']),
  mines: g => { g.rect(0, 0, 16, 16, 's').frame(0, 0, 16, 16, 'w', 'g'); S.mine(g, 7, 7, 4); },
  solitaire: g => g.art(1, 1, ['kkkkkkkk......', 'kBuBuBuk......', 'kuBukkkkkkkkk.', 'kBukwwwwwwwwwk', 'kuBkwrwwrwwwwk', 'kBukrrrrrrwwwk', 'kuBkrrrrrrwwwk', 'kBukwrrrrwwwwk', 'kuBkwwrrwwwwwk', 'kBukwwwwwwwrwk', 'kukkwwwwwwrrrk', '..kwwwwwwwwrwk', '...kwwwwwwwwwk', '....kkkkkkkkk.']),
  calc: g => g.art(2, 1, ['gggggggggggk', 'gwwwwwwwwwsk', 'gwkkkkkkkwsk', 'gwkwwwwwkwsk', 'gwwwwwwwwwsk', 'gwsssssssssk', 'gwBsBsBsrssk', 'gwsssssssssk', 'gwBsBsBsrssk', 'gwsssssssssk', 'gwBsBsBsrssk', 'gwsssssssssk', 'gsssssssssgk', 'kkkkkkkkkkkk']),
  dos: g => { small16.win(g, 'k').rect(3, 6, 10, 6, 'k').art(4, 7, ['.w..w..', 'w...w..', 'w....w.', '.w...w.']); },
  basic: g => { small16.win(g, 'B').rect(3, 6, 10, 6, 'B').rect(4, 7, 5, 1, 'y').rect(4, 9, 7, 1, 'w').rect(4, 11, 4, 1, 'w'); },
  media: g => { g.rect(1, 2, 14, 12, 's').frame(1, 2, 14, 12, 'w', 'k').rect(3, 4, 10, 6, 'k').rect(4, 7, 1, 3, 'n').rect(6, 5, 1, 5, 'n').rect(8, 6, 1, 4, 'y').rect(10, 5, 1, 5, 'r').poly([[4, 11], [4, 13], [5, 12]], 'k').rect(8, 11, 2, 2, 'k'); },
  web: g => { S.globe(g, 1, 1, 13); g.line(0, 12, 4, 12, 'F').line(4, 12, 11, 8, 'F').line(11, 8, 15, 3, 'F').px(15, 2, 'o').px(14, 2, 'o'); },
  mail: g => g.rect(1, 3, 14, 10, 'w').frame(1, 3, 14, 10, 'g', 'k').line(2, 4, 7, 8, 'g').line(13, 4, 8, 8, 'g').rect(11, 5, 2, 2, 'r'),
  dialup: g => { g.rect(1, 1, 9, 7, 's').frame(1, 1, 9, 7, 'w', 'k').rect(3, 3, 5, 3, 'B').rect(2, 9, 8, 2, 's').frame(2, 9, 8, 2, 'g', 'k'); g.rect(6, 11, 9, 4, 'F').frame(6, 11, 9, 4, 'D', 'k').rect(5, 8, 11, 2, 'F').rect(5, 10, 2, 1, 'D').rect(14, 10, 2, 1, 'D'); },
  defrag: g => { const c = 'burbcbwbtbrbbwcb'; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) g.rect(1 + i * 4, 1 + j * 4, 3, 3, c[j * 4 + i]).frame(i * 4, j * 4, 5 - (i > 2), 5 - (j > 2), 'k'); },
  display: g => g.rect(1, 1, 14, 11, 's').frame(1, 1, 14, 11, 'w', 'k').rect(3, 3, 10, 7, 't').rect(4, 4, 2, 2, 'y').poly([[6, 9], [8, 5], [11, 9]], 'n').rect(6, 12, 4, 1, 'g').rect(3, 13, 10, 2, 's').frame(3, 13, 10, 2, 'w', 'k'),
  control: g => { small16.folder(g).oval(6, 5, 8, 8, 'w', 'k').line(10, 9, 12, 7, 'r').rect(3, 7, 1, 5, 'k').rect(2, 8, 3, 2, 'r'); },
  datetime: g => S.clock(g, 1, 1, 14),
  sounds: g => S.speaker(g, 1, 0).line(12, 4, 12, 11, 'k').line(14, 2, 14, 13, 'k'),
  system: g => { LITTLE.computer(g); g.oval(8, 8, 8, 8, 'y', 'k').rect(11, 11, 2, 2, 'k'); },
  mouse: g => g.oval(4, 4, 8, 11, 'e', 'k').line(4, 8, 11, 8, 'k').line(8, 0, 8, 8, 'k'),
  screensaver: g => g.rect(1, 1, 14, 11, 's').frame(1, 1, 14, 11, 'w', 'k').rect(3, 3, 10, 7, 'k').px(5, 5, 'w').px(9, 4, 'w').px(11, 8, 'c').px(7, 8, 'y').rect(6, 12, 4, 1, 'g').rect(3, 13, 10, 2, 's').frame(3, 13, 10, 2, 'w', 'k'),
  ski: g => g.rect(0, 0, 16, 16, 'w').frame(0, 0, 16, 16, 'g').poly([[11, 2], [8, 8], [14, 8]], 'N').rect(11, 9, 1, 2, 'D').rect(4, 3, 2, 2, 'F').rect(3, 5, 4, 4, 'r').rect(4, 9, 1, 3, 'B').rect(6, 9, 1, 3, 'B').line(2, 11, 6, 14, 'k').line(5, 11, 9, 14, 'k'),
  clawd: g => g.art(0, 3, CLAWD),
  help: g => { g.poly([[2, 3], [10, 1], [14, 3], [14, 12], [5, 15], [2, 13]], 'M', 'k').poly([[5, 5], [14, 3], [14, 12], [5, 15]], 'm', 'k').art(8, 5, ['yyy', '..y', '.y.', '...', '.y.']); },
  run: g => { g.rect(4, 4, 11, 10, 's').frame(4, 4, 11, 10, 'w', 'k').rect(5, 5, 9, 2, 'B').rect(6, 8, 7, 4, 'w').rect(0, 6, 4, 1, 'k').rect(1, 8, 3, 1, 'k').rect(0, 10, 4, 1, 'k'); },
  find: g => g.oval(1, 1, 10, 10, 'l', 'k').line(4, 3, 5, 3, 'w').line(9, 9, 13, 13, 'k').line(10, 9, 14, 13, 'D').line(9, 10, 13, 14, 'k'),
  error: g => { g.oval(1, 1, 14, 14, 'r', 'R').line(5, 5, 10, 10, 'w').line(5, 6, 9, 10, 'w').line(10, 5, 5, 10, 'w').line(10, 6, 6, 10, 'w'); },
  warning: g => g.poly([[8, 1], [15, 14], [1, 14]], 'y', 'k').rect(7, 6, 2, 4, 'k').rect(7, 11, 2, 2, 'k'),
  modem: g => { for (const [x, y] of [[1, 1], [7, 6]]) g.rect(x, y, 8, 6, 's').frame(x, y, 8, 6, 'w', 'k').rect(x + 2, y + 2, 4, 2, 'n'); g.rect(3, 8, 1, 5, 'k').rect(3, 12, 4, 1, 'k'); },
  showdesktop: g => g.rect(1, 3, 14, 10, 't').frame(1, 3, 14, 10, 'g', 'k').rect(4, 5, 8, 6, 'w').frame(4, 5, 8, 6, 'g', 'k').line(8, 9, 13, 3, 'r').line(9, 9, 14, 3, 'k'),
  favorites: g => { small16.folder(g).art(4, 6, ['...r...', 'rrrrrrr', '.rrrrr.', '.rrrrr.', '.r...r.']); },
};

/* tool bar pictures */
Object.assign(LITTLE, {
  tback: g => g.poly([[1, 8], [7, 2], [7, 5], [14, 5], [14, 11], [7, 11], [7, 14]], 'n', 'N').line(3, 7, 7, 3, 'w'),
  tfwd: g => g.poly([[14, 8], [8, 2], [8, 5], [1, 5], [1, 11], [8, 11], [8, 14]], 'n', 'N').line(2, 6, 8, 6, 'w'),
  tup: g => { small16.folder(g).poly([[8, 5], [5, 8], [11, 8]], 'N').rect(8, 8, 1, 3, 'N').rect(8, 10, 4, 1, 'N'); },
  tcut: g => g.art(3, 1, ['.k.....k.', '.k.....k.', '.kk...kk.', '..k...k..', '..kk.kk..', '...k.k...', '...kkk...', '....k....', '..BBkBB..', '.B..B..B.', 'B..B.B..B', 'B..B.B..B', 'B..B.B..B', '.BB...BB.']),
  tcopy: g => g.rect(1, 1, 8, 10, 'w').frame(1, 1, 8, 10, 'k').rect(3, 3, 4, 1, 'B').rect(3, 5, 4, 1, 'B').rect(6, 5, 9, 10, 'w').frame(6, 5, 9, 10, 'B').rect(8, 7, 5, 1, 'B').rect(8, 9, 5, 1, 'B').rect(8, 11, 5, 1, 'B'),
  tpaste: g => g.rect(1, 2, 11, 12, 'Y').frame(1, 2, 11, 12, 'k').rect(4, 1, 5, 3, 's').frame(4, 1, 5, 3, 'k').rect(6, 6, 8, 9, 'w').frame(6, 6, 8, 9, 'B').rect(8, 8, 4, 1, 'B').rect(8, 10, 4, 1, 'B').rect(8, 12, 3, 1, 'B'),
  tdel: g => { for (const i of [0, 1, 2]) g.line(3 + i, 3, 11 + i, 12, 'r').line(11 + i, 3, 3 + i, 12, 'r'); g.line(3, 4, 11, 13, 'R').line(13, 4, 5, 13, 'R'); },
  tprops: g => g.rect(2, 1, 10, 14, 'w').frame(2, 1, 10, 14, 'k').rect(4, 4, 6, 1, 'B').rect(4, 6, 6, 1, 'B').rect(4, 8, 4, 1, 'B').poly([[7, 10], [13, 6], [15, 8], [9, 12]], 'F', 'k'),
  tviews: g => { g.rect(1, 2, 14, 12, 'w').frame(1, 2, 14, 12, 'k').rect(2, 3, 12, 2, 'B'); for (const [x, y] of [[3, 6], [3, 10], [8, 6], [8, 10]]) g.rect(x, y, 2, 2, 'u').rect(x + 3, y + 1, 2, 1, 'k'); },
  tundo: g => g.art(1, 3, ['...B........', '..BB........', '.BBBBBBB....', 'BBBBBBBBB...', '.BBB....BB..', '..BB.....BB.', '...B.....BB.', '.........BB.', '........BB..', '......BBB...']),
  tstop: g => g.oval(1, 1, 14, 14, 'r', 'R').line(5, 5, 10, 10, 'w').line(5, 6, 9, 10, 'w').line(10, 5, 5, 10, 'w').line(10, 6, 6, 10, 'w'),
  trefresh: g => { g.art(0, 0, page16); g.art(3, 4, ['..nn.n.', '.N..nn.', '.N.nnn.', '.......', '.nnn.N.', '.nn..N.', '.n.nn..'], { n: 'N' }); },
  thome: g => g.poly([[8, 1], [15, 8], [1, 8]], 'R', 'k').rect(3, 8, 10, 7, 'f').frame(3, 8, 10, 7, 'k').rect(7, 10, 3, 5, 'D').rect(11, 2, 2, 4, 'R'),
  tsearch: g => LITTLE.find(g),
  tnew: g => g.art(0, 0, page16),
  topen: g => LITTLE.folderopen(g),
  tsave: g => g.rect(1, 1, 14, 14, 'B').frame(1, 1, 14, 14, 'k').rect(4, 2, 8, 6, 'w').rect(4, 10, 8, 5, 's').rect(9, 11, 2, 3, 'k'),
});

const iconCache = {};
/* icon(name, size) -> data URL; 16px falls back to a shrunken 32px drawing */
function icon(name, size = 32) {
  const key = name + size;
  if (iconCache[key]) return iconCache[key];
  const g = new Pixels(size);
  if (name.endsWith('@lnk')) {                                       // a shortcut: the icon plus the little arrow
    const base = new Pixels(size), n = name.slice(0, -4);
    if (size === 32) (BIG[n] || BIG.app)(base); else if (LITTLE[n]) LITTLE[n](base); else return iconCache[key] = icon(n, size);
    g.blit(base.canvas, 0, 0);
    if (size === 32) g.rect(0, 21, 11, 11, 'w').frame(0, 21, 11, 11, 'g', 'k').art(2, 23, ['...kkkk', '....kkk', '...kkkk', '..kkk.k', '.kk....', '.kk....', '..k....']);
    else g.rect(0, 8, 8, 8, 'w').frame(0, 8, 8, 8, 'g', 'k').art(2, 10, ['.kkk', '..kk', '.k.k', 'k...']);
    return iconCache[key] = g.url();
  }
  if (size === 32) (BIG[name] || BIG.app)(g);
  else if (LITTLE[name]) LITTLE[name](g);
  else {
    const big = new Pixels(32); (BIG[name] || BIG.app)(big);
    g.c.drawImage(big.canvas, 0, 0, 16, 16);
    const d = g.c.getImageData(0, 0, 16, 16);                       // keep hard edges
    for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 110 ? 255 : 0;
    g.c.putImageData(d, 0, 0);
  }
  return iconCache[key] = g.url();
}

/* ---------- mouse pointers ---------- */
const HOURGLASS = ['kkkkkkkkkkkkk', 'kswwwwwwwwwgk', 'kkkkkkkkkkkkk', '.kwwwwwwwwwk.', '.kwwwwwwwwwk.', '.kwwkwkwkwwk.', '.kwwwkwkwwwk.', '..kwwwkwwwk..', '...kwwkwwk...', '....kwkwk....', '....kwwwk....', '...kwwkwwk...', '..kwwwwwwwk..', '.kwwwwkwwwwk.', '.kwwwkwkwwwk.', '.kwwkwkwkwwk.', '.kwkwkwkwkwk.', 'kkkkkkkkkkkkk', 'kswwwwwwwwwgk', 'kkkkkkkkkkkkk'];
const ARROW = ['k', 'kk', 'kwk', 'kwwk', 'kwwwk', 'kwwwwk', 'kwwwwwk', 'kwwwwwwk', 'kwwwwwwwk', 'kwwwwwwwwk', 'kwwwwwkkkkk', 'kwwkwwk', 'kwk.kwwk', 'kk..kwwk', 'k....kwwk', '.....kwwk', '......kwwk', '......kwwk', '.......kk'];
const HAND = ['.....kk.........', '....kwwk........', '....kwwk........', '....kwwk........', '....kwwk........', '....kwwkkk......', '....kwwkwwkkk...', '....kwwkwwkwwkk.', '....kwwkwwkwwkwk', 'kkk.kwwkwwkwwkwk', 'kwwkkwwwwwwwwkwk', 'kwwwkwwwwwwwwwwk', '.kwwkwwwwwwwwwwk', '..kwkwwwwwwwwwwk', '..kwwwwwwwwwwwwk', '...kwwwwwwwwwwwk', '...kwwwwwwwwwwk.', '....kwwwwwwwwwk.', '....kwwwwwwwwk..', '.....kwwwwwwwk..', '.....kwwwwwwwk..', '.....kkkkkkkkk..'];
function resizeArt(kind) {
  const g = new Pixels(23), m = 11;
  const spans = kind === 'move' ? [[1, 0], [0, 1]] : { ew: [[1, 0]], ns: [[0, 1]], nwse: [[1, 1]], nesw: [[1, -1]] }[kind];
  for (const c of ['w', 'k']) for (const [dx, dy] of spans) {
    const n = dx && dy ? 6 : kind === 'move' ? 9 : 8, r = c === 'w' ? 1 : 0, head = kind === 'move' ? 3 : 4;
    for (let i = -n; i <= n; i++) g.rect(m + i * dx - r, m + i * dy - r, 1 + 2 * r, 1 + 2 * r, c);
    for (const s of [-1, 1]) for (let k = 0; k <= head; k++) {
      const x = m + s * n * dx, y = m + s * n * dy;
      if (dx && dy) g.rect(x - s * dx * k - r, y - r, 1 + 2 * r, 1 + 2 * r, c).rect(x - r, y - s * dy * k - r, 1 + 2 * r, 1 + 2 * r, c);
      else for (let j = -k; j <= k; j++) g.rect(x - s * dx * k + j * dy - r, y - s * dy * k + j * dx - r, 1 + 2 * r, 1 + 2 * r, c);
    }
  }
  return g;
}
function cursorSet(scale) {
  const make = (g, hx, hy, fallback) => {
    const s = Math.max(1, Math.min(4, Math.round(scale)));
    const big = new Pixels(g.w * s, g.h * s).blit(g.canvas, 0, 0, g.w * s, g.h * s);
    return `url(${big.url()}) ${hx * s} ${hy * s}, ${fallback}`;
  };
  const out = {
    arrow: make(new Pixels(12, 20).art(0, 0, ARROW), 0, 0, 'default'),
    wait: make(new Pixels(13, 20).art(0, 0, HOURGLASS), 6, 10, 'wait'),
    busy: make(new Pixels(26, 21).art(0, 0, ARROW).art(12, 0, HOURGLASS), 0, 0, 'progress'),
    hand: make(new Pixels(16, 22).art(0, 0, HAND), 5, 0, 'pointer'),
  };
  for (const k of ['ew', 'ns', 'nwse', 'nesw', 'move']) out[k] = make(resizeArt(k), 11, 11, k === 'move' ? 'move' : k + '-resize');
  return out;
}
