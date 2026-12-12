'use strict';
const SIM = (() => {
  const T = DATA.tile;
  function create() { return { phase: 'title', floor: 0, score: 0, ore: 0, xp: 0, level: 1, time: 0, s: null, msg: '', msgT: 0 }; }
  function loadFloor(s) {
    const f = DATA.floors[s.floor];
    const gen = DATA.genFloor(f);
    const rows = gen.map.map(r => r.split(''));
    const W = gen.w, H = gen.h;
    let p = null; const ores = []; const foes = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const c = rows[y][x];
      if (c === 'P') { p = { x: (x + 0.5) * T, y: (y + 0.5) * T }; rows[y][x] = '.'; }
      else if (c === 'o') { ores.push({ x: (x + 0.5) * T, y: (y + 0.5) * T, got: false }); rows[y][x] = '.'; }
      else if (c === 'X') { rows[y][x] = 'X'; }
      else if (c !== '#') rows[y][x] = '.';
    }
    if (!p) p = { x: 1.5 * T, y: 1.5 * T };
    // spawn enemies at random open cells away from player
    const cells = [];
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++)
      if (rows[y][x] === '.' && !(x < 5 && y < 5)) cells.push([x, y]);
    let ci = 0;
    for (const [type, n] of f.enemies) {
      const d = DATA.enemies[type];
      for (let i = 0; i < n && ci < cells.length; i++, ci++) {
        const [ex, ey] = cells[(ci * 7 + s.floor * 3) % cells.length];
        foes.push({ type, x: (ex + 0.5) * T, y: (ey + 0.5) * T, hp: d.hp, maxHp: d.hp, r: d.r,
          speed: d.speed * (0.9 + Math.random() * 0.2), dmg: d.dmg, score: d.score, color: d.color,
          xp: d.xp, boss: !!d.boss, erratic: !!d.erratic, slow: !!d.slow, hitT: 0, atkT: 0.5 + Math.random() });
      }
    }
    let exit = null;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (rows[y][x] === 'X') exit = { x: (x + 0.5) * T, y: (y + 0.5) * T };
    s.s = { W, H, grid: rows, p: { ...p, hp: DATA.player.hp + (s.level - 1) * 20, maxHp: DATA.player.hp + (s.level - 1) * 20,
      angle: 0, atkCd: 0, inv: 0, alive: true }, foes, ores, exit,
      parts: [], swing: 0, swingA: 0 };
    s.phase = 'play'; toast(s, `${f.name} — ${f.depth}`);
  }
  function toast(s, m) { s.msg = m; s.msgT = 1.8; }
  function start(s) { s.floor = 0; s.score = 0; s.ore = 0; s.xp = 0; s.level = 1; loadFloor(s); }
  function tileAt(s, x, y) {
    const tx = Math.floor(x / T), ty = Math.floor(y / T);
    if (tx < 0 || ty < 0 || tx >= s.s.W || ty >= s.s.H) return '#';
    return s.s.grid[ty][tx];
  }
  function walk(s, x, y, r) {
    return tileAt(s, x - r, y - r) !== '#' && tileAt(s, x + r, y - r) !== '#' &&
      tileAt(s, x - r, y + r) !== '#' && tileAt(s, x + r, y + r) !== '#' &&
      tileAt(s, x, y - r) !== '#' && tileAt(s, x, y + r) !== '#' &&
      tileAt(s, x - r, y) !== '#' && tileAt(s, x + r, y) !== '#';
  }
  function burst(s, x, y, color, n) {
    for (let i = 0; i < n; i++) s.s.parts.push({ x, y, vx: (Math.random() - 0.5) * 180, vy: (Math.random() - 0.5) * 180, t: 0.45, color, r: 2 + Math.random() * 3 });
  }
  function gainXp(s, amt) {
    s.xp += amt;
    const need = s.level * 60;
    if (s.xp >= need) {
      s.xp -= need; s.level++;
      s.s.p.maxHp += 20; s.s.p.hp = Math.min(s.s.p.maxHp, s.s.p.hp + 40);
      toast(s, `LEVEL ${s.level}! +20 max HP`);
      burst(s, s.s.p.x, s.s.p.y, '#ffd54f', 20);
    }
  }
  function hurtP(s, dmg) {
    const p = s.s.p;
    if (!p.alive || p.inv > 0) return;
    p.hp -= dmg; p.inv = 0.7; s.s.swing = 0; burst(s, p.x, p.y, '#ef5350', 8);
    if (p.hp <= 0) { p.hp = 0; p.alive = false; s.phase = 'dead'; toast(s, 'YOU DIED IN THE DARK'); }
  }
  function step(s, inp, dt) {
    s.time += dt;
    if (s.msgT > 0 && s.msgT < 900) s.msgT -= dt;
    for (const pt of s.s.parts) { pt.t -= dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; }
    s.s.parts = s.s.parts.filter(q => q.t > 0);
    if (s.phase === 'dead' || s.phase === 'win') return;
    if (s.phase === 'floorclear') {
      s.score += 400;
      if (s.floor + 1 >= DATA.floors.length) { s.phase = 'win'; toast(s, 'THE GLOWPICK DEPTHS IS YOURS'); return; }
      s.floor++; loadFloor(s); return;
    }
    if (s.phase !== 'play') return;
    const g = s.s, p = g.p;
    if (p.inv > 0) p.inv -= dt;
    if (p.atkCd > 0) p.atkCd -= dt;
    if (g.swing > 0) g.swing -= dt;
    // aim: last move dir or explicit aim point
    const mx = (inp.r ? 1 : 0) - (inp.l ? 1 : 0), my = (inp.d ? 1 : 0) - (inp.u ? 1 : 0);
    if (mx || my) { const l = Math.hypot(mx, my); p.angle = Math.atan2(my / l, mx / l); }
    if (inp.aim) p.angle = Math.atan2(inp.aim.y - p.y, inp.aim.x - p.x);
    // move along input vector
    const sp = DATA.player.speed * dt;
    const ivx = mx, ivy = my, il = Math.hypot(ivx, ivy);
    if (il > 0) {
      const tx = p.x + ivx / il * sp, ty = p.y + ivy / il * sp;
      if (walk(s, tx, p.y, DATA.player.radius)) p.x = tx;
      if (walk(s, p.x, ty, DATA.player.radius)) p.y = ty;
    }
    // attack: melee arc
    if (inp.atk && p.atkCd <= 0) {
      p.atkCd = DATA.player.atkCd; g.swing = 0.18; g.swingA = p.angle;
      const reach = DATA.player.atkRange, arc = DATA.player.atkArc;
      for (const f of g.foes) {
        const dx = f.x - p.x, dy = f.y - p.y, d = Math.hypot(dx, dy);
        if (d > reach + f.r) continue;
        const ang = Math.atan2(dy, dx);
        let da = ang - p.angle; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
        if (Math.abs(da) < arc / 2 + Math.atan2(f.r, Math.max(d, 1))) {
          f.hp -= 34; f.hitT = 0.15;
          burst(s, f.x, f.y, '#ffd54f', 4);
          if (f.hp <= 0) killFoe(s, f);
        }
      }
    }
    // enemies
    for (const f of g.foes) {
      if (f.hitT > 0) f.hitT -= dt;
      if (f.atkT > 0) f.atkT -= dt;
      const dx = p.x - f.x, dy = p.y - f.y, d = Math.hypot(dx, dy) || 1;
      const wob = f.erratic ? Math.sin(s.time * 5 + f.x) * 0.7 : 1;
      const mv = f.speed * (f.slow ? 0.6 : 1) * dt;
      const wa = Math.atan2(dy, dx) + (f.erratic ? wob * 0.8 : 0);
      const nx2 = f.x + Math.cos(wa) * mv, ny2 = f.y + Math.sin(wa) * mv;
      const fr = f.r * 0.8;
      const fwalk = (x, y) => tileAt(s, x - fr, y - fr) !== '#' && tileAt(s, x + fr, y - fr) !== '#' && tileAt(s, x - fr, y + fr) !== '#' && tileAt(s, x + fr, y + fr) !== '#' && tileAt(s, x, y - fr) !== '#' && tileAt(s, x, y + fr) !== '#' && tileAt(s, x - fr, y) !== '#' && tileAt(s, x + fr, y) !== '#';
      if (fwalk(nx2, f.y)) f.x = nx2;
      if (fwalk(f.x, ny2)) f.y = ny2;
      // separation
      for (const o of g.foes) { if (o === f) continue; const ox = f.x - o.x, oy = f.y - o.y, od = Math.hypot(ox, oy), min = f.r + o.r; if (od > 0.01 && od < min) { f.x += ox / od * (min - od) * 0.3; f.y += oy / od * (min - od) * 0.3; } }
      // attack
      if (p.alive && d < f.r + DATA.player.radius + 4 && f.atkT <= 0) { f.atkT = 1.1; hurtP(s, f.dmg); }
    }
    // ore pickups
    for (let i = g.ores.length - 1; i >= 0; i--) {
      const o = g.ores[i];
      if (!o.got && Math.hypot(o.x - p.x, o.y - p.y) < DATA.player.radius + 12) {
        o.got = true; s.ore++; s.score += DATA.oreValue; gainXp(s, 5);
        burst(s, o.x, o.y, '#4fc3f7', 6);
      }
    }
    // exit
    if (g.exit && Math.hypot(g.exit.x - p.x, g.exit.y - p.y) < 26) {
      s.phase = 'floorclear'; toast(s, 'LIFT ACTIVATED');
    }
  }
  function killFoe(s, f) {
    const g = s.s;
    g.foes.splice(g.foes.indexOf(f), 1);
    s.score += f.score; s.kills = (s.kills || 0) + 1;
    gainXp(s, f.xp);
    burst(s, f.x, f.y, f.color, f.boss ? 30 : 12);
    toast(s, `${DATA.enemies[f.type].name} slain +${f.score}`);
  }
  return { create, start, step, loadFloor, tileAt };
})();
if (typeof module !== 'undefined') module.exports = SIM;
