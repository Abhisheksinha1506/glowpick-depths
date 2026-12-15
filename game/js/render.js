'use strict';
/* Glowpick Depths renderer: a dark mine seen from above. Rough rock walls,
   rails and timber props, glowing ore, a miner with a helmet lamp and a
   swinging pick, and the things that live down there. Darkness is a fog layer
   with holes cut for the lamp, the ore and the lift. Reads the simulation
   state and draws it; it never changes the rules. */
const RENDER = (() => {
  const VW = 960, VH = 640;            // canvas size game.js starts with
  const T = DATA.tile;
  const MX = 40, MY = 96;              // map origin on the stage
  const TAU = Math.PI * 2;
  const rnd = n => FX.rnd(n);
  const INK = '#07060a';
  const MONO = "'Consolas','SF Mono','Menlo',monospace";
  const FONT = "'Trebuchet MS','Segoe UI',sans-serif";
  const THEME = [
    { rock: ['#5b5348', '#3a342d'], floor: ['#2c2620', '#231e19'], tint: 'rgba(255,190,120,.10)' },
    { rock: ['#5a4e4a', '#3b302c'], floor: ['#2d2421', '#241c1a'], tint: 'rgba(255,140,90,.10)' },
    { rock: ['#4d3a3f', '#30222a'], floor: ['#2a1a1f', '#1f1317'], tint: 'rgba(255,60,60,.12)' },
  ];
  const look = { phase: '', floor: -1, hp: 0, hurt: 0, swing: 0, ores: 0, foes: [], level: 1 };
  let fog = null, fctx = null;

  function stageOf(s) { const g = s.s; return { w: g.W * T + MX * 2, h: g.H * T + MY + 40 }; }
  function wall(g, x, y) { return x < 0 || y < 0 || x >= g.W || y >= g.H || g.grid[y][x] === '#'; }

  // ---------- mine floor and rock (cached per floor and window size) ----------
  function paintMine(c, s, v) {
    const g = s.s, th = THEME[s.floor] || THEME[0], n0 = s.floor * 101;
    c.fillStyle = '#0a0908'; c.fillRect(v.x, v.y, v.w, v.h);
    for (let y = 0; y < g.H; y++) for (let x = 0; x < g.W; x++) {
      if (wall(g, x, y)) continue;
      const px = MX + x * T, py = MY + y * T, n = n0 + x * 31 + y * 17;
      c.fillStyle = (x + y) % 2 ? th.floor[0] : th.floor[1]; c.fillRect(px, py, T, T);
      for (let k = 0; k < 7; k++) { c.fillStyle = rnd(n + k) < 0.5 ? 'rgba(0,0,0,.25)' : 'rgba(255,230,190,.06)'; FX.disc(c, px + rnd(n + k * 3) * T, py + rnd(n + k * 5) * T, 1 + rnd(n + k * 7) * 2.5, 1 + rnd(n + k * 9) * 1.8); c.fill(); }
    }
    // rails along the open row that leads to the lift
    const ry = g.H - 2;
    c.strokeStyle = '#3e2a1a'; c.lineWidth = 6;
    for (let x = 1; x < g.W - 1; x++) if (!wall(g, x, ry)) { c.beginPath(); for (let k = 0; k < 3; k++) { c.moveTo(MX + x * T + 4 + k * 12, MY + ry * T + 6); c.lineTo(MX + x * T + 4 + k * 12, MY + ry * T + T - 6); } c.stroke(); }
    c.strokeStyle = '#8a8f99'; c.lineWidth = 2.5;
    let run = false;
    c.beginPath();
    for (let x = 1; x < g.W - 1; x++) { const open = !wall(g, x, ry); if (open && !run) { c.moveTo(MX + x * T, MY + ry * T + 11); run = true; } if (!open && run) { c.lineTo(MX + x * T, MY + ry * T + 11); run = false; } }
    if (run) c.lineTo(MX + (g.W - 1) * T, MY + ry * T + 11);
    run = false;
    for (let x = 1; x < g.W - 1; x++) { const open = !wall(g, x, ry); if (open && !run) { c.moveTo(MX + x * T, MY + ry * T + T - 11); run = true; } if (!open && run) { c.lineTo(MX + x * T, MY + ry * T + T - 11); run = false; } }
    if (run) c.lineTo(MX + (g.W - 1) * T, MY + ry * T + T - 11);
    c.stroke();
    // rock: shadow, then lumpy boulders with a lit top edge
    for (let y = 0; y < g.H; y++) for (let x = 0; x < g.W; x++) if (wall(g, x, y)) { c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(MX + x * T + 5, MY + y * T + 7, T, T); }
    for (let y = 0; y < g.H; y++) for (let x = 0; x < g.W; x++) {
      if (!wall(g, x, y)) continue;
      const px = MX + x * T, py = MY + y * T, n = n0 + x * 13 + y * 7;
      c.fillStyle = th.rock[1]; c.fillRect(px - 1, py - 1, T + 2, T + 2);
      for (let k = 0; k < 4; k++) {
        const bx = px + 6 + rnd(n + k) * (T - 12), by = py + 6 + rnd(n + k + 4) * (T - 12), r = 9 + rnd(n + k + 8) * 7;
        c.beginPath(); c.ellipse(bx, by, r, r * 0.82, rnd(n + k) * 3, 0, TAU);
        c.fillStyle = FX.fade(c, bx - r, by - r, bx + r, by + r, [th.rock[0], th.rock[1]]); c.fill();
        c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 1.2; c.stroke();
        c.fillStyle = 'rgba(255,240,210,.10)'; c.beginPath(); c.ellipse(bx - r * 0.25, by - r * 0.35, r * 0.45, r * 0.2, -0.3, 0, TAU); c.fill();
      }
      if (rnd(n + 50) < 0.15) { c.fillStyle = 'rgba(79,195,247,.5)'; c.fillRect(px + T * 0.3, py + T * 0.5, 3, 3); c.fillRect(px + T * 0.6, py + T * 0.35, 2, 2); }
    }
  }
  function mine(ctx, s, v) {
    const cv = FX.layer('mine' + s.floor, v.w, v.h, c => { c.translate(-v.x, -v.y); paintMine(c, s, v); });
    ctx.drawImage(cv, v.x, v.y, v.w, v.h);
  }

  // ---------- things in the mine ----------
  function ore(ctx, o, t, i) {
    if (o.got) return;
    const x = MX + o.x, y = MY + o.y, pulse = 0.7 + Math.sin(t * 3 + i) * 0.3;
    FX.glow(ctx, x, y, 34, '#4fc3f7', 0.55 * pulse);
    const shards = [[-6, 3, 7, 0.2], [4, 4, 9, -0.3], [0, -2, 11, 0.05], [-2, 6, 6, 0.8]];
    for (const [dx, dy, h, a] of shards) {
      ctx.save(); ctx.translate(x + dx, y + dy); ctx.rotate(a);
      FX.poly(ctx, [0, -h, 3.5, -h * 0.4, 3, 2, -3, 2, -3.5, -h * 0.4]);
      FX.ink(ctx, FX.fade(ctx, -3, -h, 3, 2, ['#e1f5fe', '#4fc3f7', '#0277bd']), 1.2, INK);
      ctx.restore();
    }
    if (!FX.view.calm && Math.random() < 0.02) FX.emit({ x: x + (Math.random() - 0.5) * 14, y: y - 6, vy: -12, life: 0.8, size: 1.8, color: '#e1f5fe', kind: 'dot' });
  }
  function lift(ctx, s, t) {
    const g = s.s; if (!g.exit) return;
    const x = MX + g.exit.x, y = MY + g.exit.y, core = DATA.floors[s.floor].exit === 'core';
    if (core) {
      FX.glow(ctx, x, y, 80, '#ff5252', 0.6 + Math.sin(t * 4) * 0.2);
      ctx.save(); ctx.translate(x, y); ctx.rotate(t);
      for (let k = 0; k < 6; k++) { ctx.rotate(TAU / 6); FX.poly(ctx, [0, -20, 6, -6, -6, -6]); FX.ink(ctx, '#ff8a80', 1.5, INK); }
      ctx.restore();
      FX.disc(ctx, x, y, 9); FX.ink(ctx, '#ffebee', 2, INK);
      return;
    }
    FX.glow(ctx, x, y, 60, '#ffd54f', 0.45 + Math.sin(t * 3) * 0.15);
    FX.box(ctx, x - 16, y - 16, 32, 32, 3); FX.ink(ctx, '#3b3226', 2.5, INK);
    ctx.strokeStyle = '#ffd54f'; ctx.lineWidth = 2;
    for (let k = -12; k <= 12; k += 6) { ctx.beginPath(); ctx.moveTo(x + k, y - 14); ctx.lineTo(x + k, y + 14); ctx.stroke(); }
    ctx.strokeStyle = '#a1887f'; ctx.lineWidth = 3; ctx.strokeRect(x - 16, y - 16, 32, 32);
    FX.text(ctx, '▲', x, y + 1 + Math.sin(t * 4) * 2, { size: 16, weight: 900, color: '#fff8e1', line: INK, width: 3 });
  }
  function crawler(ctx, f, t, hit) {
    const a = Math.atan2(look.py - f.y, look.px - f.x), r = f.r;
    ctx.rotate(a);
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    for (let k = -1; k <= 1; k++) for (const sd of [-1, 1]) { const w = Math.sin(t * 16 + k * 2) * 3; ctx.beginPath(); ctx.moveTo(k * r * 0.5, sd * r * 0.5); ctx.lineTo(k * r * 0.5 + w, sd * r * 1.3); ctx.stroke(); }
    for (let k = 2; k >= 0; k--) { FX.disc(ctx, -k * r * 0.65, 0, r * (1 - k * 0.12)); FX.ink(ctx, hit ? '#fff' : FX.fade(ctx, -r, -r, r, r, ['#bcaaa4', '#8d6e63', '#4e342e']), 1.6, INK); }
    ctx.strokeStyle = '#d7ccc8'; ctx.lineWidth = 2; for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(r * 0.7, sd * 3); ctx.quadraticCurveTo(r * 1.4, sd * 8, r * 1.2, sd * 1); ctx.stroke(); }
    ctx.fillStyle = '#ffeb3b'; FX.disc(ctx, r * 0.45, -3, 2); ctx.fill(); FX.disc(ctx, r * 0.45, 3, 2); ctx.fill();
  }
  function bat(ctx, f, t, hit) {
    const flap = Math.sin(t * 22 + f.x) , r = f.r;
    for (const sd of [-1, 1]) {
      FX.poly(ctx, [0, 0, sd * r * 2.4, -r * (0.6 + flap * 0.7), sd * r * 1.8, r * 0.2, sd * r * 1.2, -r * 0.1 * flap, sd * r * 0.6, r * 0.4]);
      FX.ink(ctx, hit ? '#fff' : '#5e35b1', 1.4, INK);
    }
    FX.disc(ctx, 0, 0, r * 0.75); FX.ink(ctx, hit ? '#fff' : '#7e57c2', 1.6, INK);
    for (const sd of [-1, 1]) { FX.poly(ctx, [sd * r * 0.2, -r * 0.5, sd * r * 0.55, -r * 1.1, sd * r * 0.6, -r * 0.4]); ctx.fillStyle = '#5e35b1'; ctx.fill(); }
    ctx.fillStyle = '#ff5252'; FX.disc(ctx, -3, -1, 1.8); ctx.fill(); FX.disc(ctx, 3, -1, 1.8); ctx.fill();
    FX.glow(ctx, 0, 0, 14, '#ff5252', 0.3);
  }
  function golem(ctx, f, t, hit) {
    const r = f.r, step = Math.sin(t * 5 + f.x) * 2;
    for (const sd of [-1, 1]) { FX.disc(ctx, sd * r * 0.95, step * sd, r * 0.45); FX.ink(ctx, hit ? '#fff' : '#607d8b', 1.6, INK); }
    FX.poly(ctx, [-r, -r * 0.4, -r * 0.5, -r, r * 0.5, -r * 0.95, r, -r * 0.3, r * 0.8, r * 0.8, -r * 0.7, r * 0.9]);
    FX.ink(ctx, hit ? '#fff' : FX.fade(ctx, -r, -r, r, r, ['#90a4ae', '#546e7a', '#263238']), 2, INK);
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-r * 0.4, -r * 0.7); ctx.lineTo(0, 0); ctx.lineTo(r * 0.4, r * 0.6); ctx.stroke();
    for (const [dx, dy] of [[-0.4, 0.3], [0.45, -0.3], [0.1, 0.6]]) { ctx.fillStyle = '#4fc3f7'; FX.poly(ctx, [dx * r, dy * r - 4, dx * r + 3, dy * r, dx * r, dy * r + 4, dx * r - 3, dy * r]); ctx.fill(); }
    FX.glow(ctx, 0, -r * 0.35, 18, '#ffab40', 0.6);
    ctx.fillStyle = '#ffab40'; ctx.fillRect(-r * 0.4, -r * 0.45, r * 0.25, 3); ctx.fillRect(r * 0.15, -r * 0.45, r * 0.25, 3);
  }
  function maw(ctx, f, t, hit) {
    const r = f.r, open = 0.35 + Math.max(0, Math.sin(t * 3)) * 0.45, a = Math.atan2(look.py - f.y, look.px - f.x);
    ctx.rotate(a);
    for (let k = 4; k >= 1; k--) { const wob = Math.sin(t * 4 - k) * 5; FX.disc(ctx, -k * r * 0.55, wob, r * (1 - k * 0.14)); FX.ink(ctx, hit ? '#fff' : (k % 2 ? '#8e1b1b' : '#b71c1c'), 2, INK); }
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r, open, TAU - open); ctx.closePath();
    FX.ink(ctx, hit ? '#fff' : FX.fade(ctx, -r, -r, r, r, ['#ef5350', '#b71c1c', '#4a0707']), 2.5, INK);
    ctx.fillStyle = '#2b0303'; ctx.beginPath(); ctx.moveTo(-r * 0.2, 0); ctx.arc(-r * 0.2, 0, r * 0.75, open, TAU - open); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff8e1';
    for (const sd of [-1, 1]) for (let k = 0; k < 5; k++) { const aa = sd * (open + k * 0.12); const ox = Math.cos(aa) * r * 0.95, oy = Math.sin(aa) * r * 0.95; FX.poly(ctx, [ox, oy, ox - 6, oy - sd * 2, ox - 3, oy - sd * 8]); ctx.fill(); }
    for (const sd of [-1, 1]) { FX.disc(ctx, -r * 0.3, sd * r * 0.6, 4); FX.ink(ctx, '#ffeb3b', 1.2, INK); }
    FX.glow(ctx, r * 0.3, 0, r * 1.2, '#ff1744', 0.35);
  }
  function foe(ctx, f, t, i) {
    const x = MX + f.x, y = MY + f.y, hit = f.hitT > 0;
    FX.shadow(ctx, x + 2, y + f.r * 0.8, f.r * 1.1, f.r * 0.4, 0.4);
    ctx.save(); ctx.translate(x, y + (f.type === 'bat' ? Math.sin(t * 6 + i) * 3 - 6 : 0));
    if (f.type === 'crawler') crawler(ctx, f, t, hit);
    else if (f.type === 'bat') bat(ctx, f, t, hit);
    else if (f.type === 'golem') golem(ctx, f, t, hit);
    else maw(ctx, f, t, hit);
    ctx.restore();
    if (f.boss) {
      FX.text(ctx, 'THE MAW', x, y - f.r - 26, { size: 13, font: MONO, weight: 700, color: '#ff8a80', line: INK, width: 3 });
      FX.bar(ctx, x - 40, y - f.r - 16, 80, 7, f.hp / f.maxHp, ['#ff8a80', '#c62828']);
    } else if (f.hp < f.maxHp) FX.bar(ctx, x - f.r, y - f.r - 10, f.r * 2, 4, f.hp / f.maxHp, ['#ff8a80', '#c62828']);
  }
  function miner(ctx, s, t) {
    const g = s.s, p = g.p; if (!p.alive) return;
    const x = MX + p.x, y = MY + p.y, a = p.angle, moving = Math.hypot(p.x - (look.mx ?? p.x), p.y - (look.my ?? p.y)) > 0.01;
    look.mx = p.x; look.my = p.y;
    FX.shadow(ctx, x + 2, y + 9, 12, 5, 0.45);
    if (p.inv > 0 && Math.floor(t * 20) % 2 === 0) ctx.globalAlpha = 0.45;
    ctx.save(); ctx.translate(x, y);
    const step = moving ? Math.sin(t * 16) * 3 : 0;
    ctx.save(); ctx.rotate(a);
    for (const sd of [-1, 1]) { FX.box(ctx, -5 + step * sd, sd * 5 - 3, 9, 6, 2); FX.ink(ctx, '#3e2723', 1.2, INK); }
    FX.box(ctx, -8, -9, 15, 18, 5); FX.ink(ctx, FX.fade(ctx, -8, -9, 7, 9, ['#ffb74d', '#e65100']), 1.6, INK);
    ctx.fillStyle = '#c0ca33'; ctx.fillRect(-8, -2, 15, 3);
    // pick: rests on the shoulder, sweeps through the arc when swinging
    const sw = g.swing > 0 ? 1 - g.swing / 0.18 : -1;
    const pa = sw >= 0 ? (g.swingA - a) - 0.9 + sw * 1.8 : -1.6;
    ctx.save(); ctx.rotate(pa);
    ctx.strokeStyle = '#6d4c2f'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(4, 6); ctx.lineTo(26, 6); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.stroke();
    FX.poly(ctx, [24, -4, 30, 6, 24, 16, 22, 6]); FX.ink(ctx, '#cfd8dc', 1.5, INK);
    ctx.restore();
    ctx.restore();
    FX.disc(ctx, 0, 0, 8.5); FX.ink(ctx, FX.fade(ctx, -8, -8, 8, 8, ['#fff59d', '#fbc02d']), 2, INK);
    ctx.fillStyle = '#fff'; FX.disc(ctx, Math.cos(a) * 6, Math.sin(a) * 6, 3); ctx.fill();
    FX.glow(ctx, Math.cos(a) * 7, Math.sin(a) * 7, 16, '#fff59d', 0.8);
    ctx.restore();
    ctx.globalAlpha = 1;
    if (g.swing > 0) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = `rgba(255,213,79,${g.swing / 0.18})`; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(x, y, DATA.player.atkRange * 0.8, g.swingA - 0.6, g.swingA + 0.6); ctx.stroke(); ctx.restore();
    }
  }

  // ---------- darkness ----------
  function hole(g, x, y, r, a) {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(0.6, `rgba(0,0,0,${a * 0.75})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
  function darkness(ctx, s, v, t) {
    const c = ctx.canvas, g = s.s, p = g.p;
    if (!fog || fog.width !== c.width || fog.height !== c.height) { fog = document.createElement('canvas'); fog.width = c.width; fog.height = c.height; fctx = fog.getContext('2d'); }
    const f = fctx;
    f.setTransform(1, 0, 0, 1, 0, 0); f.globalCompositeOperation = 'source-over';
    f.clearRect(0, 0, fog.width, fog.height);
    f.fillStyle = 'rgba(4,3,8,.82)'; f.fillRect(0, 0, fog.width, fog.height);
    f.setTransform(v.k, 0, 0, v.k, -v.x * v.k, -v.y * v.k);
    f.globalCompositeOperation = 'destination-out';
    const x = MX + p.x, y = MY + p.y, flick = v.calm ? 1 : 0.96 + Math.sin(t * 17) * 0.02 + Math.sin(t * 5.3) * 0.02;
    hole(f, x, y, 120 * flick, 1);
    const len = 300 * flick, a = p.angle, gr = f.createRadialGradient(x, y, 10, x, y, len);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.7, 'rgba(0,0,0,.8)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    f.fillStyle = gr; f.beginPath(); f.moveTo(x, y); f.arc(x, y, len, a - 0.55, a + 0.55); f.closePath(); f.fill();
    for (const o of g.ores) if (!o.got) hole(f, MX + o.x, MY + o.y, 40, 0.55);
    if (g.exit) hole(f, MX + g.exit.x, MY + g.exit.y, 110, 0.85);
    for (const fo of g.foes) if (fo.type === 'golem' || fo.boss) hole(f, MX + fo.x, MY + fo.y, fo.r * 2.4, 0.4);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(fog, 0, 0); ctx.restore();
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.1;
    ctx.fillStyle = '#ffe0a0'; ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, len * 0.8, a - 0.55, a + 0.55); ctx.closePath(); ctx.fill(); ctx.restore();
    // eyes keep shining in the dark
    for (const fo of g.foes) { const ex = MX + fo.x, ey = MY + fo.y; if (Math.hypot(ex - x, ey - y) > 140) { ctx.fillStyle = fo.boss ? '#ff1744' : '#ffeb3b'; FX.disc(ctx, ex - 3, ey - 2, 1.6); ctx.fill(); FX.disc(ctx, ex + 3, ey - 2, 1.6); ctx.fill(); } }
  }

  // ---------- HUD ----------
  function hud(ctx, s, st) {
    const g = s.s, p = g.p, f = DATA.floors[s.floor], v = FX.view, top = Math.max(v.y + 10, 8), w = st.w - MX * 2;
    FX.box(ctx, MX, top, w, 72, 12); FX.ink(ctx, 'rgba(10,9,8,.88)', 1.5, 'rgba(255,213,79,.4)');
    FX.text(ctx, f.name, MX + 18, top + 26, { size: 20, align: 'left', font: MONO, weight: 700, color: '#ffe082' });
    FX.text(ctx, `depth ${f.depth} · floor ${s.floor + 1}/${DATA.floors.length}`, MX + 18, top + 52, { size: 13, align: 'left', font: MONO, color: '#bcaaa4' });
    const hx = MX + w * 0.36;
    FX.text(ctx, '♥', hx, top + 26, { size: 18, color: '#ff8a80' });
    FX.bar(ctx, hx + 16, top + 16, 160, 18, p.hp / p.maxHp, ['#ff8a80', '#c62828']);
    FX.text(ctx, `${Math.ceil(p.hp)}/${p.maxHp}`, hx + 96, top + 26, { size: 12, font: MONO, weight: 700, color: '#fff' });
    const need = s.level * 60;
    FX.text(ctx, `LV ${s.level}`, hx, top + 54, { size: 13, align: 'left', font: MONO, weight: 700, color: '#ffd54f' });
    FX.bar(ctx, hx + 46, top + 48, 130, 10, s.xp / need, ['#fff59d', '#f9a825']);
    const ox = MX + w * 0.68;
    ctx.save(); ctx.translate(ox, top + 26); FX.poly(ctx, [0, -10, 5, -2, 0, 8, -5, -2]); FX.ink(ctx, '#4fc3f7', 1.2, INK); ctx.restore();
    FX.text(ctx, `${s.ore}`, ox + 14, top + 27, { size: 20, align: 'left', font: MONO, weight: 700, color: '#b3e5fc' });
    FX.text(ctx, `${g.foes.length} foes`, ox, top + 54, { size: 13, align: 'left', font: MONO, color: '#bcaaa4' });
    FX.text(ctx, `${s.score}`, MX + w - 18, top + 28, { size: 24, align: 'right', font: MONO, weight: 700, color: '#ffe082' });
    FX.text(ctx, 'WASD move · J/Space swing', MX + w - 18, top + 54, { size: 11, align: 'right', font: MONO, color: '#8d7f75' });
    if (s.msgT > 0 && s.phase === 'play') {
      ctx.globalAlpha = Math.min(1, s.msgT * 2);
      const y = MY + g.H * T + 20;
      FX.text(ctx, s.msg, st.w / 2, y, { size: 18, font: MONO, weight: 700, color: '#ffe082', line: INK, width: 4, fit: st.w - 100 });
      ctx.globalAlpha = 1;
    }
  }

  // ---------- title / end ----------
  function drawTitle(ctx) {
    const v = FX.begin(ctx, 1280, 760), t = v.t;
    const c = FX.layer('title', v.w, v.h, g => {
      g.translate(-v.x, -v.y);
      g.fillStyle = FX.fade(g, 0, v.y, 0, v.y + v.h, ['#0c0a09', '#17120f', '#060505']); g.fillRect(v.x, v.y, v.w, v.h);
      // a shaft dropping away in rings of rock
      for (let k = 9; k >= 0; k--) {
        const r = 70 + k * 70, cx = 640, cy = 470;
        g.beginPath(); g.ellipse(cx, cy, r * 1.4, r * 0.6, 0, 0, TAU);
        g.fillStyle = `rgb(${40 + k * 6},${33 + k * 5},${27 + k * 4})`; g.fill();
        for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; g.fillStyle = 'rgba(0,0,0,.25)'; FX.disc(g, cx + Math.cos(a) * r * 1.38, cy + Math.sin(a) * r * 0.59, 10 + rnd(i + k * 30) * 12, 6); g.fill(); }
      }
      g.fillStyle = '#030202'; g.beginPath(); g.ellipse(640, 470, 90, 38, 0, 0, TAU); g.fill();
      // ladder and cable
      g.strokeStyle = '#6d4c2f'; g.lineWidth = 6; g.beginPath(); g.moveTo(600, 760); g.lineTo(620, 470); g.moveTo(660, 760); g.lineTo(650, 470); g.stroke();
      g.lineWidth = 4; for (let y = 490; y < 760; y += 26) { const k = (y - 470) / 290; g.beginPath(); g.moveTo(620 - 20 * k, y); g.lineTo(650 + 10 * k, y); g.stroke(); }
    });
    ctx.drawImage(c, v.x, v.y, v.w, v.h);
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + t * 0.05, x = 640 + Math.cos(a) * 470, y = 470 + Math.sin(a) * 200; FX.glow(ctx, x, y, 40, '#4fc3f7', 0.5 + Math.sin(t * 2 + i) * 0.2); ctx.save(); ctx.translate(x, y); FX.poly(ctx, [0, -10, 5, -2, 0, 8, -5, -2]); FX.ink(ctx, '#b3e5fc', 1.2, INK); ctx.restore(); }
    FX.glow(ctx, 640, 470, 120, '#ff5252', 0.25 + Math.sin(t * 2) * 0.1);
    if (!v.calm && Math.random() < 0.3) FX.emit({ x: 640 + (Math.random() - 0.5) * 900, y: 760, vy: -30 - Math.random() * 30, life: 6, size: 1.6, color: '#ffcc80', kind: 'dot' });
    FX.particles(ctx);
    FX.vignette(ctx, 0.6);
    FX.text(ctx, 'GLOWPICK', 640, 120, { size: 96, font: MONO, weight: 900, color: FX.fade(ctx, 0, 70, 0, 160, ['#e1f5fe', '#4fc3f7', '#0277bd']), line: INK, width: 10 });
    FX.text(ctx, 'DEPTHS', 640, 210, { size: 72, font: MONO, weight: 900, color: '#ffb74d', line: INK, width: 8 });
    FX.text(ctx, 'Follow the glow down', 640, 266, { size: 24, color: '#ffe0b2', line: INK, width: 4 });
    FX.box(ctx, 400, 300, 480, 116, 14); FX.ink(ctx, 'rgba(10,9,8,.85)', 1.5, 'rgba(255,213,79,.45)');
    FX.text(ctx, 'Mine the ore. Slay what stirs. Reach the lift.', 640, 330, { size: 18, color: '#fff3e0', weight: 700 });
    FX.text(ctx, 'Three floors. Something waits at −300 m.', 640, 358, { size: 16, color: '#bcaaa4' });
    FX.text(ctx, 'WASD move · J or Space swing the pick', 640, 390, { size: 16, font: MONO, color: '#ffe082' });
    ctx.globalAlpha = v.calm ? 1 : 0.7 + Math.sin(t * 4) * 0.3;
    FX.text(ctx, 'PRESS ENTER TO DESCEND', 640, 700, { size: 30, font: MONO, weight: 900, color: '#ffd54f', line: INK, width: 6 });
    ctx.globalAlpha = 1;
  }
  function drawEnd(ctx, s, st) {
    const v = FX.view, win = s.phase === 'win', cx = st.w / 2, cy = MY + s.s.H * T / 2;
    ctx.fillStyle = win ? 'rgba(20,14,4,.7)' : 'rgba(24,0,2,.78)'; ctx.fillRect(v.x, v.y, v.w, v.h);
    FX.box(ctx, cx - 280, cy - 110, 560, 220, 16); FX.ink(ctx, 'rgba(10,9,8,.95)', 2, win ? '#ffd54f' : '#ef5350');
    FX.text(ctx, win ? 'THE MAW FALLS' : 'YOU DIED IN THE DARK', cx, cy - 50, { size: 40, font: MONO, weight: 900, color: win ? '#ffd54f' : '#ef5350', line: INK, width: 6, fit: 520 });
    FX.text(ctx, `SCORE ${s.score}  ·  ORE ${s.ore}  ·  LEVEL ${s.level}`, cx, cy + 4, { size: 22, font: MONO, weight: 700, color: '#fff3e0' });
    FX.text(ctx, `reached ${DATA.floors[s.floor].name}`, cx, cy + 36, { size: 15, font: MONO, color: '#bcaaa4' });
    FX.text(ctx, 'ENTER — title screen', cx, cy + 80, { size: 17, font: MONO, color: '#ffe082' });
  }

  // ---------- frame ----------
  function watch(s) {
    const g = s.s, p = g.p;
    if (look.floor !== s.floor || look.phase === 'title') { FX.clear(); look.floor = s.floor; look.hp = p.hp; look.ores = s.ore; look.level = s.level; look.foes = g.foes.slice(); }
    look.phase = s.phase; look.px = p.x; look.py = p.y;
    if (p.hp < look.hp) look.hurt = 0.35;
    look.hp = p.hp; look.hurt = Math.max(0, (look.hurt || 0) - FX.view.dt);
    for (const f of look.foes) if (!g.foes.includes(f)) {
      const big = f.boss ? 3 : f.type === 'golem' ? 1.7 : 1;
      FX.burst(Math.round(14 * big), 200 * big, { x: MX + f.x, y: MY + f.y, life: 0.7, size: 4, color: f.type === 'golem' ? '#90a4ae' : f.color, kind: 'chunk', drag: 3 });
      FX.emit({ x: MX + f.x, y: MY + f.y, life: 0.4, size: 6, grow: 90 * big, color: '#ffd54f', kind: 'ring', width: 4 });
      FX.emit({ x: MX + f.x, y: MY + f.y - 14, vy: -30, life: 1, size: 14, color: '#ffe082', kind: 'text', str: `+${f.score}` });
    }
    look.foes = g.foes.slice();
    if (s.ore > look.ores) { FX.burst(10, 140, { x: MX + p.x, y: MY + p.y, life: 0.6, size: 3, color: '#4fc3f7', kind: 'spark' }); FX.emit({ x: MX + p.x, y: MY + p.y - 18, vy: -30, life: 0.9, size: 13, color: '#b3e5fc', kind: 'text', str: `+${DATA.oreValue}` }); }
    look.ores = s.ore;
    if (s.level > look.level) { FX.emit({ x: MX + p.x, y: MY + p.y, life: 0.7, size: 10, grow: 160, color: '#ffd54f', kind: 'ring', width: 6 }); FX.burst(24, 220, { x: MX + p.x, y: MY + p.y, life: 0.8, size: 3, color: '#fff59d', kind: 'spark' }); }
    look.level = s.level;
  }
  function draw(ctx, s) {
    if (s.phase === 'title' || !s.s) { look.phase = 'title'; drawTitle(ctx); return; }
    const st = stageOf(s), v = FX.begin(ctx, st.w, st.h), t = v.t, g = s.s;
    watch(s);
    mine(ctx, s, v);
    g.ores.forEach((o, i) => ore(ctx, o, t, i));
    lift(ctx, s, t);
    g.foes.forEach((f, i) => foe(ctx, f, t, i));
    miner(ctx, s, t);
    for (const pt of g.parts) { ctx.globalAlpha = Math.min(1, pt.t * 2); ctx.fillStyle = pt.color; FX.disc(ctx, MX + pt.x, MY + pt.y, pt.r); ctx.fill(); }
    ctx.globalAlpha = 1;
    FX.particles(ctx);
    darkness(ctx, s, v, t);
    ctx.fillStyle = (THEME[s.floor] || THEME[0]).tint; ctx.fillRect(v.x, v.y, v.w, v.h);
    if (look.hurt > 0) { ctx.fillStyle = `rgba(220,0,20,${look.hurt * 0.4})`; ctx.fillRect(v.x, v.y, v.w, v.h); }
    hud(ctx, s, st);
    if (s.phase === 'floorclear') {
      ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(v.x, v.y, v.w, v.h);
      FX.text(ctx, 'LIFT DOWN', st.w / 2, MY + g.H * T / 2, { size: 48, font: MONO, weight: 900, color: '#ffd54f', line: INK, width: 7 });
    }
    if (s.phase === 'dead' || s.phase === 'win') drawEnd(ctx, s, st);
  }
  return { draw, VW, VH };
})();
