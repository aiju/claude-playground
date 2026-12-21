'use strict';
/* Colour schemes, control glyphs and wallpapers. */
const SCHEMES = {
  //                      face      desk      cap1      cap2      icap1     icap2     sel       window    text     captext
  'Clawdows Standard': ['#c0c0c0', '#008080', '#000080', '#1084d0', '#808080', '#b5b5b5', '#000080', '#ffffff', '#000000', '#ffffff'],
  'Clawdows 95':       ['#c0c0c0', '#008080', '#000080', '#000080', '#808080', '#808080', '#000080', '#ffffff', '#000000', '#ffffff'],
  'Terracotta':        ['#d8c8b8', '#7a4a38', '#a4502f', '#e8a080', '#8c7c70', '#c0b0a0', '#a4502f', '#fffaf4', '#000000', '#ffffff'],
  'Brick':             ['#c2bfa5', '#420000', '#800000', '#800000', '#898461', '#898461', '#800000', '#ffffff', '#000000', '#ffffff'],
  'Desert':            ['#d5ccbb', '#a28d68', '#008080', '#008080', '#a28d68', '#a28d68', '#008080', '#ffffff', '#000000', '#ffffff'],
  'Eggplant':          ['#90b0a8', '#400040', '#583078', '#583078', '#588078', '#588078', '#583078', '#ffffff', '#000000', '#ffffff'],
  'Hot Dog Stand':     ['#ffff00', '#ffff00', '#000000', '#000000', '#ff0000', '#ff0000', '#000000', '#ff0000', '#000000', '#ffffff'],
  'Lilac':             ['#aeb0dc', '#000000', '#5a4eb1', '#5a4eb1', '#7178c4', '#7178c4', '#5a4eb1', '#ffffff', '#000000', '#ffffff'],
  'Maple':             ['#e6d8ae', '#8c4c17', '#8e2323', '#8e2323', '#c6a646', '#c6a646', '#8e2323', '#ffffff', '#000000', '#ffffff'],
  'Plum':              ['#a89890', '#402840', '#484060', '#484060', '#786058', '#786058', '#484060', '#d8d0c8', '#000000', '#ffffff'],
  'Pumpkin':           ['#d5c9a9', '#420042', '#d7a551', '#d7a551', '#a29050', '#a29050', '#7a5010', '#ffffff', '#000000', '#000000'],
  'Rainy Day':         ['#8399b1', '#000000', '#4f657d', '#4f657d', '#4f657d', '#4f657d', '#4f657d', '#ffffff', '#000000', '#ffffff'],
  'Rose':              ['#cfafb7', '#808080', '#9f6070', '#9f6070', '#a0808a', '#a0808a', '#9f6070', '#ffffff', '#000000', '#ffffff'],
  'Slate':             ['#88c0b8', '#2b5a58', '#489088', '#489088', '#507870', '#507870', '#286058', '#e0f0ee', '#000000', '#ffffff'],
  'Spruce':            ['#a2c8a9', '#213f21', '#599764', '#599764', '#73a47c', '#73a47c', '#2f6f3c', '#ffffff', '#000000', '#ffffff'],
  'Teal':              ['#c0c0c0', '#004040', '#008080', '#008080', '#808080', '#808080', '#008080', '#ffffff', '#000000', '#ffffff'],
  'High Contrast Black': ['#000000', '#000000', '#800080', '#800080', '#008000', '#008000', '#800080', '#000000', '#ffffff', '#ffffff'],
};
const mix = (a, b, t) => {
  const p = x => [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16)), [m, n] = [p(a), p(b)];
  return '#' + m.map((v, i) => Math.round(v + (n[i] - v) * t).toString(16).padStart(2, '0')).join('');
};

const Theme = {
  colors(name) {
    const [face, desk, cap1, cap2, icap1, icap2, sel, win, text, captext] = SCHEMES[name] || SCHEMES['Clawdows Standard'];
    const dark = name === 'High Contrast Black';
    return {
      face, desk, cap1, cap2, icap1, icap2, sel, win, text, captext, wtext: name === 'Hot Dog Stand' ? '#ffffff' : text,
      hi: '#ffffff', lt: dark ? '#c0c0c0' : face === '#c0c0c0' ? '#dfdfdf' : mix(face, '#ffffff', .4), sh: dark ? '#808080' : face === '#c0c0c0' ? '#808080' : mix(face, '#000000', .38),
      dk: dark ? '#404040' : '#000000', seltext: '#ffffff', icaptext: face === '#c0c0c0' ? '#c0c0c0' : dark ? '#ffffff' : mix(icap1, '#ffffff', .75),
    };
  },
  apply(name = Settings.scheme) {
    const c = this.now = this.colors(name), root = document.documentElement.style;
    for (const [k, v] of Object.entries(c)) root.setProperty('--' + k, v);
    for (const [k, v] of Object.entries(this.glyphs(c))) root.setProperty('--g-' + k, `url(${v.url()})`);
    this.wallpaper();
  },
  glyphs(c) {
    const G = (w, h, rows, map = { k: c.text }) => new Pixels(w, h).art(0, 0, rows, map);
    const radio = on => new Pixels(12).art(0, 0, [
      '....dddd....', '..ddkkkkdd..', '.dkkwwwwkkh.', '.dkwwwwwwlh.', 'dkwwwwwwwwlh', 'dkwwwwwwwwlh', 'dkwwwwwwwwlh', 'dkwwwwwwwwlh', '.dkwwwwwwlh.', '.dllwwwwllh.', '..hhllllhh..', '....hhhh....',
    ], { d: c.sh, k: c.dk, w: c.win, l: c.lt, h: c.hi }).art(4, 4, on ? ['.kk.', 'kkkk', 'kkkk', '.kk.'] : [], { k: c.wtext });
    const check = ['......k', '.....kk', 'k...kkk', 'kk.kkk.', 'kkkkk..', '.kkk...', '..k....'];
    const up = ['...k...', '..kkk..', '.kkkkk.', 'kkkkkkk'], flip = r => [...r].reverse();
    const side = ['k...', 'kk..', 'kkk.', 'kkkk', 'kkk.', 'kk..', 'k...'];
    const arrow = (rows, x, y, m) => new Pixels(16).art(x, y, rows, m || { k: c.text });
    return {
      check: G(7, 7, check, { k: c.wtext }), radio: radio(false), radioon: radio(true), mcheck: G(7, 7, check), mdot: G(6, 6, ['.kkkk.', 'kkkkkk', 'kkkkkk', 'kkkkkk', 'kkkkkk', '.kkkk.']),
      up: arrow(up, 4, 5), down: arrow(flip(up), 4, 6), left: arrow(side.map(r => [...r].reverse().join('')), 5, 4), right: arrow(side, 6, 4),
      sub: G(4, 7, side), subw: G(4, 7, side, { k: c.seltext }), spinup: G(5, 3, ['..k..', '.kkk.', 'kkkkk']), spindown: G(5, 3, ['kkkkk', '.kkk.', '..k..']),
      min: G(8, 7, ['', '', '', '', '', 'kkkkkk', 'kkkkkk']),
      max: G(9, 9, ['kkkkkkkkk', 'kkkkkkkkk', 'k.......k', 'k.......k', 'k.......k', 'k.......k', 'k.......k', 'k.......k', 'kkkkkkkkk']),
      maxoff: new Pixels(10).frame(1, 1, 9, 9, c.hi).rect(1, 2, 9, 1, c.hi).frame(0, 0, 9, 9, c.sh).rect(0, 1, 9, 1, c.sh),
      restore: G(8, 9, ['..kkkkkk', '..kkkkkk', '..k....k', 'kkkkkk.k', 'kkkkkk.k', 'k....kkk', 'k....k..', 'k....k..', 'kkkkkk..']),
      close: G(8, 7, ['kk....kk', '.kk..kk.', '..kkkk..', '...kk...', '..kkkk..', '.kk..kk.', 'kk....kk']),
      help: G(6, 9, ['.kkkk.', 'kk..kk', 'kk..kk', '...kk.', '..kk..', '..kk..', '......', '..kk..', '..kk..']),
      track: new Pixels(2).dither(0, 0, 2, 2, c.face, c.hi), deskmask: new Pixels(2).px(0, 0, c.sel).px(1, 1, c.sel),
      grip: (() => { const g = new Pixels(12); for (let k = 0; k < 3; k++) for (let i = 0; i <= 3 + k * 4; i++) g.px(12 - 4 - k * 4 + i, 11 - i, c.hi).px(12 - 3 - k * 4 + i, 11 - i, c.sh).px(12 - 2 - k * 4 + i, 11 - i, c.sh); return g; })(),
      thumb: new Pixels(11, 21).art(0, 0, ['hhhhhhhhhhk', ...Array(14).fill('hlfffffffsk'), 'hlfffffffsk', '.hlfffffsk.', '..hlfffsk..', '...hlfsk...', '....hsk....', '.....k.....'], { h: c.hi, l: c.lt, f: c.face, s: c.sh, k: c.dk }),
    };
  },
  cursors() {
    const set = cursorSet(Screen.scale), root = document.documentElement.style;
    for (const [k, v] of Object.entries(set)) root.setProperty('--cur-' + k, v);
  },
  wallpaper(el = $('#desktop'), name = Settings.wallpaper, mode = Settings.wallMode, k = 1) {
    if (!el) return;
    const src = Wallpapers[name]?.() || (name.includes('\\') ? FS.get(name)?.data : null);
    if (!src) { el.style.background = this.now.desk; return; }
    const url = typeof src === 'string' ? src : src.toDataURL(), set = size => {
      el.style.background = `${this.now.desk} url(${url}) ${mode === 'Tile' ? '0 0 repeat' : 'center no-repeat'}`;
      el.style.backgroundSize = size;
    };
    set(mode === 'Stretch' ? '100% 100%' : 'auto');
    if (mode !== 'Stretch') { const im = new Image(); im.onload = () => set(`${im.width * k}px ${im.height * k}px`); im.src = url; }
  },
};

/* Tileable value noise, used by clouds */
function noiseTile(n, seed = 7, first = 4) {
  let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const out = new Float32Array(n * n);
  for (let cells = first, amp = .5; cells <= n / 4; cells *= 2, amp *= .55) {
    const g = Array.from({ length: cells * cells }, r), sm = t => t * t * (3 - 2 * t);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const fx = x / n * cells, fy = y / n * cells, x0 = fx | 0, y0 = fy | 0, x1 = (x0 + 1) % cells, y1 = (y0 + 1) % cells, u = sm(fx - x0), v = sm(fy - y0);
      out[y * n + x] += amp * ((g[y0 * cells + x0] * (1 - u) + g[y0 * cells + x1] * u) * (1 - v) + (g[y1 * cells + x0] * (1 - u) + g[y1 * cells + x1] * u) * v);
    }
  }
  return out;
}
const memo = f => { let v; return () => v ||= f(); };
const Wallpapers = {
  '(None)': () => null,
  'Clouds': memo(() => {
    const n = 640, g = new Pixels(n), d = g.c.createImageData(n, n), z = noiseTile(n, 11, 7);
    for (let i = 0; i < n * n; i++) {
      const t = clamp((z[i] - .55) * 3.2, 0, 1);
      const q = v => Math.round(v / 6) * 6;                          // banded, like a 256-colour bitmap
      d.data.set([q(84 + 154 * t), q(140 + 104 * t), q(208 + 42 * t), 255], i * 4);
    }
    g.c.putImageData(d, 0, 0); return g.canvas;
  }),
  'Black Thatch': memo(() => new Pixels(8).rect(0, 0, 8, 8, 'k').art(0, 0, ['g...g...', '.g...g.g', '..g.g.g.', '...g.g..', '..g...g.', '.g.g...g', 'g.g.g...', '.g...g..']).canvas),
  'Blue Rivets': memo(() => new Pixels(16).rect(0, 0, 16, 16, '#3a5a9c').oval(4, 4, 8, 8, '#3a5a9c').line(5, 5, 9, 4, '#8aa8e0').line(4, 6, 4, 9, '#8aa8e0').line(6, 11, 10, 11, '#182c58').line(11, 6, 11, 10, '#182c58').rect(0, 0, 16, 1, '#4f70b4').rect(0, 0, 1, 16, '#4f70b4').canvas),
  'Bubbles': memo(() => { const g = new Pixels(48).rect(0, 0, 48, 48, '#5c3c78'); for (const [x, y, d] of [[2, 3, 20], [26, 1, 12], [28, 18, 17], [8, 28, 16], [1, 26, 7], [40, 38, 8], [27, 37, 9]]) g.oval(x, y, d, d, '#8860a8', '#b890d0').line(x + (d >> 2), y + 3, x + (d >> 1), y + 2, 'w'); return g.canvas; }),
  'Clawds': memo(() => new Pixels(48, 40).rect(0, 0, 48, 40, '#e8d8c0').art(4, 5, CLAWD).art(28, 25, CLAWD).canvas),
  'Houndstooth': memo(() => new Pixels(8).rect(0, 0, 8, 8, '#d8d0b8').art(0, 0, ['kkkk...k', 'kkkk..k.', 'kkkk.k..', 'kkkkk...', '...kkkkk', '..k.kkkk', '.k..kkkk', 'k...kkkk'], { k: '#5a4632' }).canvas),
  'Red Blocks': memo(() => { const g = new Pixels(32); for (const [x, y] of [[0, 0], [16, 16]]) g.rect(x, y, 16, 16, '#a02020').frame(x, y, 16, 16, '#d86050', '#500808').rect((x + 16) % 32, y, 16, 16, '#881818').frame((x + 16) % 32, y, 16, 16, '#b84030', '#400000'); return g.canvas; }),
  'Setup': memo(() => { const g = new Pixels(8, 256); for (let i = 0; i < 64; i++) g.rect(0, i * 4, 8, 4, mix('#0000e0', '#000010', i / 63)); return g.canvas; }),
  'Triangles': memo(() => new Pixels(24, 21).poly([[0, 0], [23, 0], [11, 20]], '#2e8b8b').poly([[0, 1], [11, 20], [0, 20]], '#1f6a6a').poly([[23, 1], [23, 20], [12, 20]], '#57b0a8').canvas),
};
