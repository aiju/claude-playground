'use strict';
/* Power-on, splash, log-on, shut down, and what happens when it all goes wrong. */
const Boot = {
  full(cls, ...kids) { $('#full')?.remove(); const el = h('div#full' + (cls ? '.' + cls : ''), ...kids); Screen.el.append(el); return el; },
  /* wait for a key or click, or give up after ms */
  key(ms) { return new Promise(res => { const done = v => { Bus.modal = this.block; window.removeEventListener('pointerdown', click); clearTimeout(t); res(v); }, click = e => done(e), t = ms && setTimeout(() => done(null), ms); Bus.modal = e => { if (e.metaKey || e.ctrlKey || /^(Shift|Alt|Control|Meta)$/.test(e.key)) return; e.preventDefault(); done(e); }; window.addEventListener('pointerdown', click); }); },
  block: e => { if (!e.metaKey && !e.ctrlKey && !/^F\d/.test(e.key)) e.preventDefault(); },
  async start(first) {
    Bus.modal = this.block; Theme.cursors();
    const out = h('div.vga'), el = this.full('post', out); let skip = false; const sk = () => { skip = true; Sound.init(); }; window.addEventListener('pointerdown', sk); window.addEventListener('keydown', sk);
    const say = (s, cls) => { const l = h('div' + (cls ? '.' + cls : ''), s || '\u00a0'); out.append(l); return l; }, nap = async ms => { for (let t = 0; t < ms && !skip; t += 30) await sleep(30); };
    out.append(h('img.crab', { src: logo(3, false).toDataURL(), alt: '' })); say('ClawdBIOS v4.51PG, An Energy Star Ally'); say('Copyright (C) 1984-98, Clawd Software, Inc.'); say(); await nap(350); say('PENTIUM-S CPU at 166MHz'); Sound.play('post');
    const mem = say('Memory Test :     0K'); for (let k = 0; k <= 65536 && !skip; k += 4096) { mem.textContent = `Memory Test : ${String(k).padStart(5)}K`; await sleep(35); } mem.textContent = 'Memory Test : 65536K OK'; say(); await nap(200);
    say('Clawd Plug and Play BIOS Extension v1.0A'); for (const d of ['Primary Master    ... QUANTUM FIREBALL ST2.1A', 'Primary Slave     ... None', 'Secondary Master  ... CLAWD CD-ROM 24X']) { await nap(220); say('    Detecting IDE ' + d); }
    window.removeEventListener('pointerdown', sk); window.removeEventListener('keydown', sk); say(); await nap(250);
    if (first) { say('Keyboard error or no keyboard present', 'hi'); say('Press F1 to continue, DEL to enter SETUP', 'hi'); say(); say('(Any key will do. So will a click.)', 'dim'); const k = await this.key(9000); if (k) Sound.init(); if (k?.key === 'Delete') { say(); say('SETUP is out to lunch.'); await sleep(900); } }
    el.replaceChildren(); el.className = 'post'; el.append(h('div.vga', 'Starting Clawdows 98...')); await sleep(first ? 550 : 400);
    await this.splash(); if (first && !Store.get('seen', 0)) { Store.set('seen', 1); } await this.enter();
  },
  splashArt() {
    const g = new Pixels(320, 200), sky = Wallpapers.Clouds(); for (let x = 0; x < 320; x += 256) g.blit(sky, x, -30, 256, 256);
    const l = logo(5); g.c.drawImage(l, 88 - 60 + 24, 36);
    const T = (t, x, y, px, c, b) => { g.c.font = `${b ? '700 ' : ''}${px}px "Clawdows Sans"`; g.c.fillStyle = '#ffffff80'; g.c.fillText(t, x + 1, y + 1); g.c.fillStyle = c; g.c.fillText(t, x, y); }; T('Clawd Software', 70, 112, 11, '#000'); T('Clawdows', 70, 143, 33, '#000', 1); T('98', 239, 134, 22, '#c02020', 1); return g;
  },
  async splash(ms = 2800) {
    const g = this.splashArt(), el = this.full('splash', g.canvas); const t0 = performance.now(); let skip = false; const sk = () => { skip = true; Sound.init(); }; setTimeout(() => window.addEventListener('pointerdown', sk), 200);
    while (performance.now() - t0 < ms && !skip) { const o = (performance.now() - t0) / 9; for (let x = 0; x < 320; x += 2) { const v = (Math.sin((x - o) / 320 * Math.PI * 2 * 1.5) + 1) / 2; g.rect(x, 192, 2, 8, mix('#00104a', '#58b0ff', Math.round(v * 12) / 12)); } await sleep(40); }
    window.removeEventListener('pointerdown', sk); el.remove();
  },
  async enter() { $('#full')?.remove(); $('#desktop').style.visibility = ''; $('#taskbar').style.display = ''; Bus.modal = null; busy(900, 'wait'); Sound.play('startup'); await sleep(500); if (Settings.welcome) launch('welcome'); if (Settings.assistant) launch('clawd'); },
  async login() {
    const el = this.full('login'); $('#taskbar').style.display = 'none'; $('#desktop').style.visibility = 'hidden'; el.style.zIndex = 50; WM.root.style.zIndex = 60; Sound.play('shutdown');
    const r = await dialog({ title: 'Welcome to Clawdows', center: true, noclose: true }, w => { const u = field(Settings.user, { 'data-focus': '' }), p = field('', { type: 'password', autocomplete: 'new-password' }), ok = () => w.done(u.value.trim() || 'Clawd'); return h('div.dlg', { style: { width: Math.min(390, Screen.w - 8) + 'px' } }, h('div.row.top', { style: { gap: '12px' } }, img('key'), h('div.col.grow', h('div', 'Type a user name and password to log on to Clawdows.'), h('div', { style: { height: '4px' } }), h('div.row', h('span', { style: { width: '66px', 'white-space': 'nowrap', flex: 'none' } }, amp('&User name:')), u), h('div.row', h('span', { style: { width: '66px', flex: 'none' } }, amp('&Password:')), p), h('div', { style: { color: 'var(--sh)' } }, 'Any password works. Nobody ever checked in 1998 either.')), h('div.col', btn('OK', ok, { def: true }), btn('Cancel', ok)))); });
    Settings.user = r.slice(0, 20); saveSettings(); WM.root.style.zIndex = ''; await this.enter();
  },
  async down(kind) {
    Bus.modal = this.block; Sound.play('shutdown'); $('#taskbar').style.display = 'none';
    const g = new Pixels(320, 200); for (let x = 0; x < 320; x += 256) g.blit(Wallpapers.Clouds(), x, -30, 256, 256); g.blit(logo(4), 105, 40); g.c.textAlign = 'center'; const L = (t, y, px = 22) => { g.c.font = `${px}px "Clawdows Sans"`; g.c.fillStyle = '#fff'; g.c.fillText(t, 161, y + 1); g.c.fillStyle = '#000'; g.c.fillText(t, 160, y); }; L(kind === 'dos' ? 'Clawdows is now restarting' : 'Clawdows is shutting down', 122); this.full('splash', g.canvas); await sleep(2300);
    if (kind === 'restart') return this.start(false);
    if (kind === 'dos') { const el = this.full('post'); const t = new Terminal(true); el.append(t.el); Bus.modal = e => t.key(e); t.el.addEventListener('pointerdown', () => t.input.focus()); t.boot('\nClawdows 98 [Version 4.10.1998]\n\nType WIN or EXIT to return to Clawdows.\n'); t.onexit = () => { Bus.modal = this.block; el.remove(); this.splash(1500).then(() => this.enter()); }; return; }
    const k = new Pixels(320, 200).rect(0, 0, 320, 200, 'k'); k.c.textAlign = 'center'; k.c.fillStyle = '#ff8c1a'; k.c.font = '700 22px "Clawdows Sans"'; k.c.fillText("It's now safe to turn off", 160, 92); k.c.fillText('your computer.', 160, 118); this.full('splash', k.canvas); await sleep(700); await this.key(); Sound.init(); this.start(false);
  },
  async standby() { const el = this.full('post'); el.style.background = '#000'; await sleep(400); await this.key(); el.remove(); Bus.modal = null; },
};

async function bluescreen(title = 'Clawdows', body) {
  Menus.close(); Player.pause(); const hex = n => Array.from({ length: n }, () => '0123456789ABCDEF'[rnd(16)]).join('');
  body ||= [`A fatal exception 0E has occurred at 0028:C${hex(7)} in VXD CON(01) +`, `0000${hex(4)}. The current application will be terminated.`, '', '*  Press any key to terminate the current application.', '*  Press CTRL+ALT+DEL again to restart your computer. You will', '   lose any unsaved information in all applications.', '*  Do not look the yeti in the eye.'];
  Boot.full('bsod', h('div.vga', h('div.c', h('span.inv', ` ${title} `)), h('br'), body.map(l => h('div', l || '\u00a0')), h('br'), h('div.c', 'Press any key to continue ', h('span.blink', '_')))); Sound.play('post');
  Bus.modal = Boot.block; await sleep(500); await Boot.key(); $('#full')?.remove(); Bus.modal = null; WM.active?.opt.crashable && WM.active.close(true);
}

document.fonts.load('11px "Clawdows Sans"').then(() => Promise.all(['700 11px "Clawdows Sans"', '16px "IBM VGA"', '16px Fixedsys'].map(f => document.fonts.load(f)))).catch(() => {}).then(() => {
  Screen.el = $('#screen'); Theme.apply(); Screen.fit(); FS.boot(); $('#taskbar').style.display = 'none'; Shell.build(); $('#desktop').style.visibility = 'hidden'; Theme.wallpaper();
  window.addEventListener('resize', () => Screen.fit()); document.addEventListener('contextmenu', e => { if (!/INPUT|TEXTAREA/.test(e.target.tagName)) e.preventDefault(); });
  document.addEventListener('dragstart', e => e.preventDefault());
  if (location.hash === '#desktop') Boot.enter(); else Boot.start(true);                  // #desktop skips the boot sequence
});
