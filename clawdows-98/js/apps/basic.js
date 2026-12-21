'use strict';
/* A small BASIC: line numbers, FOR/NEXT, GOSUB, arrays, strings, INPUT.
   Programs compile to a flat list of closures; each returns the next index to
   run, or nothing to carry on. */
class BasicError extends Error { constructor(m, ln) { super(m); this.ln = ln; } }
class Basic {
  constructor(term) { this.term = term; this.prog = new Map(); this.stop = false; }
  static tokens(src) {
    const out = [], re = /\s*(?:(\d+\.?\d*(?:E[+-]?\d+)?|\.\d+)|"([^"]*)"?|([A-Z][A-Z0-9]*[$%]?)|(<=|>=|<>|[-+*\/^()=<>,;:?\\'#]))/iy; let m; re.lastIndex = 0;
    while (re.lastIndex < src.length && (m = re.exec(src))) {
      if (m[1] != null) out.push({ t: 'n', v: +m[1] }); else if (m[2] != null) out.push({ t: 's', v: m[2] }); else if (m[3]) { const v = m[3].toUpperCase(); if (v === 'REM') { break; } out.push({ t: 'i', v }); } else { if (m[4] === "'") break; out.push({ t: 'o', v: m[4] === '?' ? 'PRINT' : m[4] }); if (m[4] === '?') out[out.length - 1].t = 'i'; }
      if (/^\s*$/.test(src.slice(re.lastIndex))) return out;
    }
    if (!m && src.slice(re.lastIndex).trim() && !/^\s*$/.test(src)) throw new BasicError('Syntax error'); return out;
  }
  enter(line) { const m = line.match(/^\s*(\d+)\s?(.*)$/); if (!m) return false; if (m[2].trim()) this.prog.set(+m[1], m[2]); else this.prog.delete(+m[1]); return true; }
  lines() { return [...this.prog].sort((a, b) => a[0] - b[0]); }
  source() { return this.lines().map(([n, s]) => `${n} ${s}`).join('\r\n') + '\r\n'; }
  load(text) { this.prog.clear(); let auto = 10; for (const l of text.split(/\r?\n/)) if (l.trim() && !this.enter(l)) { while (this.prog.has(auto)) auto += 10; this.prog.set(auto, l.trim()); } }
  compile(lines) {
    const code = [], at = new Map(), fix = [], S = this; let tk, i, ln; S.data = [];
    const err = m => { throw new BasicError(m || 'Syntax error', ln); }, peek = v => tk[i] && tk[i].t !== 's' && tk[i].v === v, eat = v => peek(v) && (i++, true), need = v => eat(v) || err(), emit = f => (code.push(f), f.ln = ln, code.length - 1);
    const bin = (next, ops) => () => { let a = next(); for (;;) { const o = tk[i]; if (!o || o.t === 's' || o.t === 'n' || !ops[o.v]) return a; i++; const b = next(), f = ops[o.v], l = a; a = () => f(l(), b()); } };
    const num = v => { if (typeof v !== 'number') throw new BasicError('Type mismatch'); return v; }, T = b => b ? -1 : 0;
    const FN = { RND: [0, 1, () => Math.random()], INT: [1, 1, Math.floor], ABS: [1, 1, Math.abs], SIN: [1, 1, Math.sin], COS: [1, 1, Math.cos], TAN: [1, 1, Math.tan], ATN: [1, 1, Math.atan], SQR: [1, 1, v => v < 0 ? err2('Illegal function call') : Math.sqrt(v)], SGN: [1, 1, Math.sign], LOG: [1, 1, Math.log], EXP: [1, 1, Math.exp], LEN: [1, 1, s => s.length], 'LEFT$': [2, 2, (s, n) => s.slice(0, n)], 'RIGHT$': [2, 2, (s, n) => n ? s.slice(-n) : ''], 'MID$': [2, 3, (s, a, n) => s.substr(a - 1, n)], 'CHR$': [1, 1, n => String.fromCharCode(n)], ASC: [1, 1, s => s.charCodeAt(0) || 0], 'STR$': [1, 1, n => S.fmt(n)], VAL: [1, 1, s => parseFloat(s) || 0], 'UCASE$': [1, 1, s => s.toUpperCase()], 'LCASE$': [1, 1, s => s.toLowerCase()], 'STRING$': [2, 2, (n, s) => (typeof s === 'number' ? String.fromCharCode(s) : s[0] || '').repeat(Math.max(0, n))], 'SPACE$': [1, 1, n => ' '.repeat(Math.max(0, n))], INSTR: [2, 2, (a, b) => a.indexOf(b) + 1], TIMER: [0, 0, () => (Date.now() / 1000) % 86400], 'INKEY$': [0, 0, () => { const k = S.inkey || ''; S.inkey = ''; return k; }] }, err2 = m => { throw new BasicError(m); };
    const args = (min, max) => { const a = []; if (max && peek('(')) { i++; if (!peek(')')) do a.push(expr()); while (eat(',')); need(')'); } if (a.length < min) err(); return a; };
    const atom = () => { const t = tk[i++]; if (!t) err(); if (t.t === 'n' || t.t === 's') return () => t.v; if (t.v === '(') { const e = expr(); need(')'); return e; } if (t.v === '-') { const e = pow(); return () => -num(e()); } if (t.v === '+') return pow(); if (t.t !== 'i') err(); const f = FN[t.v]; if (f) { const a = args(f[0], f[1]); return a.length === 1 ? () => f[2](a[0]()) : () => f[2](...a.map(x => x())); } const n = t.v; if (peek('(')) { const a = args(1, 9); return () => S.arr(n, a.map(x => x()))[0]; } const d = n.endsWith('$') ? '' : 0; return () => S.vars.get(n) ?? d; };
    const pow = bin(atom, { '^': (a, b) => num(a) ** num(b) }), mul = bin(pow, { '*': (a, b) => num(a) * num(b), '/': (a, b) => num(b) ? num(a) / b : err2('Division by zero'), '\\': (a, b) => num(b) ? Math.trunc(num(a) / b) : err2('Division by zero'), MOD: (a, b) => num(b) ? Math.trunc(num(a)) % Math.trunc(b) : err2('Division by zero') }), add = bin(mul, { '+': (a, b) => typeof a === typeof b ? a + b : err2('Type mismatch'), '-': (a, b) => num(a) - num(b) }), same = f => (a, b) => typeof a === typeof b ? T(f(a, b)) : err2('Type mismatch'), cmp = bin(add, { '=': same((a, b) => a === b), '<>': same((a, b) => a !== b), '<': same((a, b) => a < b), '>': same((a, b) => a > b), '<=': same((a, b) => a <= b), '>=': same((a, b) => a >= b) }), not = () => eat('NOT') ? (e => () => ~num(e()))(not()) : cmp(), and = bin(not, { AND: (a, b) => num(a) & num(b) }), expr = bin(and, { OR: (a, b) => num(a) | num(b), XOR: (a, b) => num(a) ^ num(b) });
    const target = () => { const t = tk[i++]; if (t?.t !== 'i') err(); const n = t.v, str = n.endsWith('$'); if (peek('(')) { const a = args(1, 9); return v => { if ((typeof v === 'string') !== str) err2('Type mismatch'); S.arr(n, a.map(x => x()), v); }; } return v => { if ((typeof v === 'string') !== str) err2('Type mismatch'); S.vars.set(n, v); }; };
    const jump = () => { const t = tk[i++]; if (t?.t !== 'n') err(); const l = ln, ref = { to: 0 }; fix.push(() => { if (!at.has(t.v)) throw new BasicError('Undefined line number', l); ref.to = at.get(t.v); }); return ref; };
    const stmt = () => {
      const t = tk[i]; if (!t) return; if (t.v === ':') return; if (t.t !== 'i') err(); const k = t.v; i++;
      switch (k) {
        case 'PRINT': { const parts = []; let nl = true; while (tk[i] && !peek(':') && !peek('ELSE')) { nl = true; if (eat(';')) { nl = false; continue; } if (eat(',')) { parts.push(() => S.tab(Math.floor(S.term.col / 14) * 14 + 14)); nl = false; continue; } if (eat('TAB')) { need('('); const e = expr(); need(')'); parts.push(() => S.tab(Math.floor(e()) - 1)); continue; } const e = expr(); parts.push(() => { const v = e(); S.out(typeof v === 'number' ? S.fmt(v) + ' ' : v); }); } emit(() => { for (const p of parts) p(); if (nl) S.out('\n'); }); break; }
        case 'LET': { const s = target(); need('='); const e = expr(); emit(() => s(e())); break; }
        case 'INPUT': { let p = '? '; if (tk[i]?.t === 's') { p = tk[i++].v; if (eat(';')) p += '? '; else need(','); } const vs = []; do { const n = tk[i]?.v; vs.push([String(n).endsWith('$'), target()]); } while (eat(',')); emit(async () => { for (;;) { S.flush(); S.out(p); S.flush(); const l = await S.term.readLine(); if (l == null) { S.stop = true; return; } const v = vs.length > 1 ? l.split(',') : [l]; if (v.length === vs.length && vs.every(([s], j) => s || v[j].trim() !== '' && !isNaN(v[j]))) { vs.forEach(([s, f], j) => f(s ? v[j].trim() : +v[j])); return; } S.out('?Redo from start\n'); } }); code[code.length - 1].wait = true; break; }
        case 'IF': { const c = expr(); const a = emit(null_); let els = -1; if (!eat('THEN') && !peek('GOTO')) err(); if (tk[i]?.t === 'n') { const r = jump(); emit(() => r.to); } else block(() => peek('ELSE')); if (eat('ELSE')) { const j = emit(null_); els = code.length; if (tk[i]?.t === 'n') { const r = jump(); emit(() => r.to); } else block(() => false); const end = code.length; set(j, () => end); } const no = els >= 0 ? els : code.length; set(a, () => c() ? undefined : no); break; }
        case 'GOTO': { const r = jump(); emit(() => r.to); break; }
        case 'GOSUB': { const r = jump(), me = code.length; emit(() => { if (S.stack.length > 500) err2('Out of memory'); S.stack.push(me + 1); return r.to; }); break; }
        case 'RETURN': emit(() => S.stack.length ? S.stack.pop() : err2('RETURN without GOSUB')); break;
        case 'FOR': { const n = tk[i++]?.v; need('='); const a = expr(); need('TO'); const b = expr(), s = eat('STEP') ? expr() : () => 1, me = code.length; emit(() => { S.vars.set(n, a()); const lim = b(), st = s(); S.loops = S.loops.filter(l => l.n !== n); if (st >= 0 ? S.vars.get(n) > lim : S.vars.get(n) < lim) { let d = 1; for (let q = me + 1; q < code.length; q++) { if (code[q].k === 'FOR') d++; if (code[q].k === 'NEXT' && !--d) return q + 1; } err2('FOR without NEXT'); } S.loops.push({ n, lim, st, pc: me + 1 }); }); code[me].k = 'FOR'; break; }
        case 'NEXT': do { const n = tk[i]?.t === 'i' && !peek('ELSE') ? tk[i++].v : null; emit(() => { let l = S.loops[S.loops.length - 1]; while (n && l && l.n !== n) { S.loops.pop(); l = S.loops[S.loops.length - 1]; } if (!l) err2('NEXT without FOR'); const v = S.vars.get(l.n) + l.st; S.vars.set(l.n, v); if (l.st >= 0 ? v <= l.lim + 1e-9 : v >= l.lim - 1e-9) return l.pc; S.loops.pop(); }); code[code.length - 1].k = 'NEXT'; } while (eat(',')); break;
        case 'WHILE': { const c = expr(), me = code.length; emit(() => { if (c()) return; let d = 1; for (let q = me + 1; q < code.length; q++) { if (code[q].k === 'WHILE') d++; if (code[q].k === 'WEND' && !--d) return q + 1; } err2('WHILE without WEND'); }); code[me].k = 'WHILE'; break; }
        case 'WEND': { let d = 1, q = code.length; while (--q >= 0) { if (code[q].k === 'WEND') d++; if (code[q].k === 'WHILE' && !--d) break; } if (q < 0) err('WEND without WHILE'); emit(() => q); code[code.length - 1].k = 'WEND'; break; }
        case 'DIM': do { const n = tk[i++]?.v, a = args(1, 9); emit(() => { S.arrs.set(n, { dims: a.map(x => Math.floor(x())), d: new Map() }); }); } while (eat(',')); break;
        case 'DATA': do { const neg = eat('-'), t = tk[i++]; if (!t) err(); S.data.push(neg ? -t.v : t.v); } while (eat(',')); break;
        case 'READ': do { const f = target(); emit(() => { if (S.dp >= S.data.length) err2('Out of DATA'); f(S.data[S.dp++]); }); } while (eat(',')); break;
        case 'RESTORE': emit(() => { S.dp = 0; }); break; case 'CLS': emit(() => { S.flush(); S.term.clear(); }); break;
        case 'COLOR': { const c = expr(); if (eat(',')) expr(); emit(() => { S.flush(); S.term.color = VGA[((c() % 16) + 16) % 16]; }); break; }
        case 'BEEP': emit(() => { Sound.play('post'); }); break; case 'RANDOMIZE': if (tk[i] && !peek(':')) expr(); break;
        case 'SOUND': { const f = expr(); need(','); const d = expr(); emit(async () => { S.flush(); const c = Sound.init(), t = d() / 18.2; if (c && !Settings.mute) Sound.tone(Sound.master, clamp(f(), 37, 12000), c.currentTime, t, .07, 'square', { flat: true }); await sleep(t * 1000); }); code[code.length - 1].wait = true; break; }
        case 'SLEEP': { const e = tk[i] && !peek(':') ? expr() : () => 1; emit(async () => { S.flush(); for (let t = e() * 1000; t > 0 && !S.stop; t -= 50) await sleep(Math.min(50, t)); }); code[code.length - 1].wait = true; break; }
        case 'END': case 'STOP': case 'SYSTEM': emit(() => 1e9); break;
        default: if (peek('=') || peek('(')) { i--; const s = target(); need('='); const e = expr(); emit(() => s(e())); } else err();
      }
    }, null_ = () => {}, set = (n, f) => { f.ln = code[n].ln; code[n] = f; }, block = end => { for (;;) { while (eat(':')); if (!tk[i] || end()) return; stmt(); if (tk[i] && !peek(':') && !end()) err(); } };
    for (const [n, s] of lines) { ln = n; at.set(n, code.length); try { tk = Basic.tokens(s); } catch (e) { e.ln = n; throw e; } i = 0; block(() => false); } fix.forEach(f => f()); return code;
  }
  fmt(n) { const s = Number.isInteger(n) && Math.abs(n) < 1e15 ? String(n) : String(+n.toPrecision(7)); return (n < 0 ? '' : ' ') + s.replace(/^(-?)0\./, '$1.').replace('e+', 'E+').replace('e-', 'E-'); }
  arr(n, ix, v) { let a = this.arrs.get(n); if (!a) this.arrs.set(n, a = { dims: ix.map(() => 10), d: new Map() }); ix = ix.map(Math.floor); if (ix.length !== a.dims.length || ix.some((x, i) => x < 0 || x > a.dims[i])) throw new BasicError('Subscript out of range'); const k = ix.join(); if (v !== undefined) a.d.set(k, v); return [a.d.get(k) ?? (n.endsWith('$') ? '' : 0)]; }
  out(s) { this.buf += s; const nl = s.lastIndexOf('\n'); this.term.col = nl < 0 ? this.term.col + s.length : s.length - nl - 1; if (this.buf.length > 4000) this.flush(); }
  tab(n) { if (this.term.col > n) this.out('\n'); this.out(' '.repeat(Math.max(0, n - this.term.col))); }
  flush() { if (this.buf) { const c = this.term.col; this.term.print(this.buf); this.term.col = c; } this.buf = ''; }
  reset() { this.vars = new Map(); this.arrs = new Map(); this.stack = []; this.loops = []; this.dp = 0; this.buf = ''; this.stop = false; this.inkey = ''; }
  async run(lines = this.lines()) {
    if (lines !== this.immediate) this.reset(); this.buf ||= ''; let pc = 0, code, f;
    try {
      code = this.compile(lines); let t = performance.now(), n = 0;
      while (pc < code.length) { f = code[pc]; const r = f.wait ? await f() : f(); if (this.stop) { this.flush(); this.term.print(`\nBreak${f.ln ? ' in ' + f.ln : ''}\n`); return; } pc = r ?? pc + 1; if (!(++n & 255) && performance.now() - t > 24) { this.flush(); await sleep(0); t = performance.now(); } }
      this.flush();
    } catch (e) { this.flush(); if (!(e instanceof BasicError)) { if (e instanceof RangeError) e = new BasicError('Overflow'); else console.error(e); } const l = e.ln || f?.ln; if (this.term.col) this.term.print('\n'); this.term.print(`${e.message}${l ? ' in ' + l : ''}\n`); }
  }
  /* the prompt */
  async shell(file) {
    const T = this.term; this.reset(); T.onbreak = () => { this.stop = true; }; T.onchar = k => { this.inkey = k; };
    const load = p => { const q = [p, p + '.BAS', FS.join(FS.HOME, 'BASIC') + '\\' + p, FS.join(FS.HOME, 'BASIC') + '\\' + p + '.BAS'].find(x => FS.get(x) && !FS.isDir(x)); if (!q) { T.print('File not found\n'); return false; } this.load(FS.get(q).data || ''); return q; };
    T.print('Clawd QBasic 1.1  (C) Copyright Clawd Software 1987-1998\n61440 Bytes free. Type HELP if you are lost.\n'); if (file && load(file)) { T.print(`Loaded ${FS.base(file)}\n`); await this.run(); }
    for (let quiet = false; ;) {
      if (!quiet) T.print('Ok\n'); quiet = false; const l = await T.readLine(true); if (l == null) { this.stop = false; continue; } const s = l.trim(); if (!s) { quiet = true; continue; } if (this.enter(s)) { quiet = true; continue; }
      const [, c, a] = s.match(/^(\S+)\s*(.*)$/), arg = a.replace(/"/g, '').trim();
      switch (c.toUpperCase()) {
        case 'RUN': if (arg && !/^\d+$/.test(arg) && !load(arg)) break; await this.run(); break;
        case 'LIST': { const m = arg.match(/^(\d*)(-?)(\d*)$/) || []; T.print(this.lines().filter(([n]) => !arg || (m[2] ? n >= +m[1] && n <= (+m[3] || 1e9) : n === +m[1])).map(([n, t]) => `${n} ${t}\n`).join('')); break; }
        case 'NEW': this.prog.clear(); this.reset(); break; case 'LOAD': load(arg); break; case 'FILES': T.print(FS.list(FS.join(FS.HOME, 'BASIC')).map(f => f.name).join('\n') + '\n'); break;
        case 'SAVE': { if (!arg) { T.print('Bad file name\n'); break; } const p = (/^[a-z]:/i.test(arg) ? arg : FS.join(FS.isDir(FS.join(FS.HOME, 'BASIC')) ? FS.join(FS.HOME, 'BASIC') : FS.HOME, arg)); FS.write(/\.\w+$/.test(p) ? p : p + '.BAS', this.source()); break; }
        case 'SYSTEM': case 'EXIT': case 'QUIT': case 'BYE': T.onbreak = T.onchar = null; return;
        case 'HELP': T.print('RUN  LIST [n-m]  NEW  LOAD "file"  SAVE "file"  FILES  SYSTEM\nLines that start with a number go into the program. Esc stops it.\nStatements: PRINT INPUT LET IF/THEN/ELSE FOR/NEXT WHILE/WEND GOTO GOSUB\n  RETURN DIM READ DATA RESTORE COLOR CLS BEEP SOUND SLEEP RANDOMIZE END\n'); break;
        default: this.stop = false; this.immediate = [[0, s]]; this.stack = []; this.loops = []; await this.run(this.immediate);
      }
    }
  }
}
app('basic', { title: 'QBasic', icon: 'basic', open: arg => openTerminal('QBasic', 'basic', async (t, win) => { await new Basic(t).shell(arg); win.close(true); }) });
