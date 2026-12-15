'use strict';
// Glowpick Depths — canvas renderer.
// Mine descent: layered rock strata, ore veins glinting, dark
// caverns lit by the miner's helmet lamp, pickaxe swing arc,
// detailed foes (crawler/bat/golem/boss maw), particles, HUD.
const RENDER = (() => {
  const VW = 960, VH = 640;
  const FX = (typeof window !== 'undefined' ? window.FX : require('./fx.js'));
  let CLOCK = 0; // seconds of animation; T inside draw() is the tile size

  function draw(ctx, s) {
    CLOCK += 1 / 60;
    ctx.fillStyle = '#0a0a0f'; ctx.fillRect(0, 0, VW, VH);
    if (s.phase === 'title') return drawTitle(ctx, s);
    if (['dead', 'win'].includes(s.phase)) return drawEnd(ctx, s);
    if (s.phase === 'floorclear') return drawFloorClear(ctx, s);
    const g = s.s, T = DATA.tile;
    const mw = g.W * T, mh = g.H * T;
    const ox = (VW - mw) / 2, oy = (VH - mh) / 2 + 8;

    ctx.save();
    // ---- rock walls: strata layers ----
    for (let y = 0; y < g.H; y++) for (let x = 0; x < g.W; x++) {
      const c = g.grid[y][x];
      const X = ox + x * T, Y = oy + y * T;
      if (c === '#') {
        const strata = Math.sin(x * 0.4 + y * 0.9) * 0.5 + 0.5;
        const rr = 26 + strata * 14 | 0, gg = 24 + strata * 12 | 0, bb = 34 + strata * 16 | 0;
        ctx.fillStyle = `rgb(${rr},${gg},${bb})`;
        ctx.fillRect(X, Y, T, T);
        // strata line
        ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(X, Y + T * (0.3 + strata * 0.4)); ctx.lineTo(X + T, Y + T * (0.3 + strata * 0.4)); ctx.stroke();
        // edge highlight where wall meets floor
        if (g.grid[y + 1] && g.grid[y + 1][x] !== '#') {
          ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(X, Y + T - 3, T, 3);
        }
        if (x > 0 && g.grid[y][x - 1] !== '#') { ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(X, Y, 2, T); }
      } else {
        // carved floor with subtle noise
        const n = ((x * 31 + y * 17) % 9) / 9;
        ctx.fillStyle = n > 0.85 ? '#1d1d28' : ((x + y) % 2 ? '#14141d' : '#181822');
        ctx.fillRect(X, Y, T, T);
        // pebbles
        if (n > 0.6) {
          ctx.fillStyle = 'rgba(255,255,255,0.05)';
          ctx.fillRect(X + T * 0.3, Y + T * 0.4, 3, 3);
        }
      }
      if (c === 'X') {
        // lift shaft marker
        const pulse = 0.6 + 0.4 * Math.sin(CLOCK * 4);
        FX.glow(ctx, X + T / 2, Y + T / 2, T * 0.9, '#69f0ae', 0.4 * pulse);
        ctx.fillStyle = '#69f0ae';
        ctx.font = 'bold 18px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('⬆', X + T / 2, Y + T / 2);
      }
    }

    // ---- ore veins ----
    for (const o of g.ores) {
      if (o.got) continue;
      const X = ox + o.x, Y = oy + o.y;
      const tw = 0.6 + 0.4 * Math.sin(CLOCK * 6 + o.x * 0.1);
      // crystal cluster
      FX.glow(ctx, X, Y, 16, '#4fc3f7', 0.5 * tw);
      ctx.fillStyle = '#0288d1';
      ctx.beginPath(); ctx.moveTo(X, Y - 8); ctx.lineTo(X + 5, Y - 2); ctx.lineTo(X + 3, Y + 6); ctx.lineTo(X - 3, Y + 6); ctx.lineTo(X - 5, Y - 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#b3e5fc';
      ctx.beginPath(); ctx.moveTo(X, Y - 8); ctx.lineTo(X + 5, Y - 2); ctx.lineTo(X, Y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e1f5fe';
      ctx.beginPath(); ctx.arc(X - 1.5, Y - 3, 1.8, 0, 7); ctx.fill();
      // side shard
      ctx.fillStyle = '#4fc3f7';
      ctx.beginPath(); ctx.moveTo(X + 6, Y + 2); ctx.lineTo(X + 11, Y + 5); ctx.lineTo(X + 6, Y + 8); ctx.closePath(); ctx.fill();
    }

    // ---- foes ----
    for (const f of g.foes) {
      const X = ox + f.x, Y = oy + f.y;
      const flash = f.hitT > 0;
      const wob = Math.sin(CLOCK * 5 + f.x) * 1.5;
      // shadow
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath(); ctx.ellipse(X, Y + f.r * 0.8, f.r * 1.1, f.r * 0.4, 0, 0, 7); ctx.fill();
      ctx.save(); ctx.translate(X, Y + wob * 0.3);
      const col = flash ? '#ffffff' : f.color;
      const a = Math.atan2(g.p.y - f.y, g.p.x - f.x);
      if (f.boss || f.type === 'maw') {
        // THE MAW: giant furnace maw creature
        const pulse = 1 + Math.sin(CLOCK * 3) * 0.06;
        ctx.scale(pulse, pulse);
        // body
        const bg = ctx.createRadialGradient(-f.r * 0.3, -f.r * 0.3, f.r * 0.3, 0, 0, f.r * 1.2);
        bg.addColorStop(0, '#e57373'); bg.addColorStop(1, '#5d1414');
        ctx.fillStyle = flash ? '#fff' : bg;
        ctx.beginPath(); ctx.ellipse(0, 0, f.r * 1.2, f.r, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = '#3a0d0d'; ctx.lineWidth = 3; ctx.stroke();
        // maw mouth facing player
        ctx.save(); ctx.rotate(a);
        ctx.fillStyle = '#1a0505';
        ctx.beginPath(); ctx.ellipse(f.r * 0.5, 0, f.r * 0.55, f.r * 0.4, 0, 0, 7); ctx.fill();
        // teeth
        ctx.fillStyle = '#fff';
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath(); ctx.moveTo(f.r * 0.2, i * f.r * 0.16 - 3); ctx.lineTo(f.r * 0.35, i * f.r * 0.16); ctx.lineTo(f.r * 0.2, i * f.r * 0.16 + 3); ctx.fill();
        }
        // glowing throat
        const tg = 0.5 + 0.5 * Math.sin(CLOCK * 8);
        FX.glow(ctx, f.r * 0.6, 0, f.r * 0.4, '#ff7043', 0.6 * tg);
        ctx.fillStyle = '#ff7043';
        ctx.beginPath(); ctx.arc(f.r * 0.7, 0, f.r * 0.18 + tg * 3, 0, 7); ctx.fill();
        ctx.restore();
        // eyes
        FX.glow(ctx, -f.r * 0.5, -f.r * 0.4, 10, '#ffeb3b', 0.8);
        ctx.fillStyle = '#ffeb3b';
        ctx.beginPath(); ctx.arc(-f.r * 0.5, -f.r * 0.4, 4, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(-f.r * 0.1, -f.r * 0.45, 4, 0, 7); ctx.fill();
        ctx.fillStyle = '#000';
        ctx.beginPath(); ctx.arc(-f.r * 0.5 + Math.cos(a) * 1.5, -f.r * 0.4 + Math.sin(a) * 1.5, 2, 0, 7); ctx.fill();
      } else if (f.type === 'bat' || f.erratic) {
        // bat: flapping wings
        const flap = Math.abs(Math.sin(CLOCK * 14 + f.x)) * 0.7 + 0.3;
        ctx.save(); ctx.rotate(a + Math.PI / 2);
        ctx.fillStyle = col;
        for (const s of [-1, 1]) {
          ctx.save(); ctx.scale(s * flap, 1);
          ctx.beginPath(); ctx.ellipse(f.r * 0.9, -f.r * 0.3, f.r * 0.9, f.r * 0.35, -0.5, 0, 7); ctx.fill();
          ctx.restore();
        }
        ctx.beginPath(); ctx.ellipse(0, 0, f.r * 0.4, f.r * 0.55, 0, 0, 7); ctx.fill();
        // ears
        ctx.beginPath(); ctx.moveTo(-f.r * 0.2, -f.r * 0.4); ctx.lineTo(-f.r * 0.1, -f.r * 0.8); ctx.lineTo(0, -f.r * 0.45); ctx.fill();
        ctx.beginPath(); ctx.moveTo(f.r * 0.2, -f.r * 0.4); ctx.lineTo(f.r * 0.1, -f.r * 0.8); ctx.lineTo(0, -f.r * 0.45); ctx.fill();
        // eyes
        FX.glow(ctx, -f.r * 0.15, -f.r * 0.1, 6, '#ff5252', 0.8);
        FX.glow(ctx, f.r * 0.15, -f.r * 0.1, 6, '#ff5252', 0.8);
        ctx.fillStyle = '#ff5252';
        ctx.beginPath(); ctx.arc(-f.r * 0.15, -f.r * 0.1, 2, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(f.r * 0.15, -f.r * 0.1, 2, 0, 7); ctx.fill();
        ctx.restore();
      } else if (f.type === 'golem' || f.slow) {
        // ore golem: rocky humanoid with crystal core
        ctx.fillStyle = col;
        // legs
        ctx.fillRect(-f.r * 0.35, f.r * 0.2, f.r * 0.28, f.r * 0.6);
        ctx.fillRect(f.r * 0.07, f.r * 0.2, f.r * 0.28, f.r * 0.6);
        // torso
        ctx.fillRect(-f.r * 0.55, -f.r * 0.5, f.r * 1.1, f.r * 0.8);
        // rocky texture
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
        ctx.fillRect(-f.r * 0.55, -f.r * 0.1, f.r * 1.1, f.r * 0.15);
        ctx.fillStyle = col;
        // head
        ctx.beginPath(); ctx.arc(0, -f.r * 0.65, f.r * 0.4, 0, 7); ctx.fill();
        // crystal core in chest
        const cg = 0.5 + 0.5 * Math.sin(CLOCK * 4);
        FX.glow(ctx, 0, -f.r * 0.1, f.r * 0.5, '#4fc3f7', 0.5 * cg);
        ctx.fillStyle = '#4fc3f7';
        ctx.save(); ctx.translate(0, -f.r * 0.1); ctx.rotate(Math.PI / 4);
        ctx.fillRect(-f.r * 0.18, -f.r * 0.18, f.r * 0.36, f.r * 0.36);
        ctx.restore();
        // eyes
        ctx.fillStyle = '#ffeb3b';
        ctx.beginPath(); ctx.arc(-f.r * 0.15, -f.r * 0.7, 2.5, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(f.r * 0.15, -f.r * 0.7, 2.5, 0, 7); ctx.fill();
      } else {
        // crawler: segmented worm-ish
        for (let i = 2; i >= 0; i--) {
          const sx = -i * f.r * 0.55, sy = Math.sin(CLOCK * 10 - i * 0.9) * f.r * 0.15;
          ctx.fillStyle = flash ? '#fff' : col;
          ctx.beginPath(); ctx.arc(sx, sy, f.r * (0.55 - i * 0.08), 0, 7); ctx.fill();
        }
        // head
        ctx.beginPath(); ctx.arc(f.r * 0.9, 0, f.r * 0.5, 0, 7); ctx.fill();
        // mandibles
        ctx.strokeStyle = col; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(f.r * 1.3, -f.r * 0.2); ctx.lineTo(f.r * 1.6, -f.r * 0.45); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(f.r * 1.3, f.r * 0.2); ctx.lineTo(f.r * 1.6, f.r * 0.45); ctx.stroke();
        // eyes
        ctx.fillStyle = '#ffeb3b';
        ctx.beginPath(); ctx.arc(f.r * 1.0, -f.r * 0.15, 2.5, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(f.r * 1.0, f.r * 0.15, 2.5, 0, 7); ctx.fill();
      }
      ctx.restore();
      // hp bar
      if (f.hp < f.maxHp) {
        ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(X - f.r, Y - f.r - 10, f.r * 2, 4);
        ctx.fillStyle = f.boss ? '#ffd54f' : '#ef5350';
        ctx.fillRect(X - f.r, Y - f.r - 10, f.r * 2 * Math.max(0, f.hp / f.maxHp), 4);
      }
      if (f.boss) {
        ctx.fillStyle = '#ff5252'; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center';
        ctx.fillText('THE MAW', X, Y - f.r - 16); ctx.textAlign = 'left';
      }
    }

    // ---- player ----
    const p = g.p;
    if (p.alive) {
      const X = ox + p.x, Y = oy + p.y;
      const blink = p.inv > 0 && ((p.inv * 10) | 0) % 2 === 0;
      ctx.globalAlpha = blink ? 0.4 : 1;
      // swing arc
      if (g.swing > 0) {
        ctx.strokeStyle = 'rgba(255,213,79,0.85)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(X, Y, DATA.player.atkRange * 0.8, g.swingA - 0.7, g.swingA + 0.7); ctx.stroke();
        // pick head spark
        const pa = g.swingA;
        FX.glow(ctx, X + Math.cos(pa) * DATA.player.atkRange * 0.8, Y + Math.sin(pa) * DATA.player.atkRange * 0.8, 10, '#fff9c4', 0.8);
      }
      // shadow
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath(); ctx.ellipse(X, Y + DATA.player.radius * 0.8, DATA.player.radius, DATA.player.radius * 0.4, 0, 0, 7); ctx.fill();
      ctx.save(); ctx.translate(X, Y); ctx.rotate(p.angle);
      // body
      const bg = ctx.createRadialGradient(-3, -3, 2, 0, 0, DATA.player.radius);
      bg.addColorStop(0, '#ffd180'); bg.addColorStop(1, '#ff8f00');
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.arc(0, 0, DATA.player.radius, 0, 7); ctx.fill();
      ctx.strokeStyle = '#e65100'; ctx.lineWidth = 2; ctx.stroke();
      // helmet + lamp
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath(); ctx.arc(0, -DATA.player.radius * 0.3, DATA.player.radius * 0.75, Math.PI, 0); ctx.fill();
      FX.glow(ctx, DATA.player.radius * 1.1, -DATA.player.radius * 0.3, 14, '#fff9c4', 0.9);
      ctx.fillStyle = '#fff9c4';
      ctx.beginPath(); ctx.arc(DATA.player.radius * 1.1, -DATA.player.radius * 0.3, 4, 0, 7); ctx.fill();
      // pickaxe
      ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(DATA.player.radius * 0.5, DATA.player.radius * 0.4); ctx.lineTo(DATA.player.radius * 1.6, -DATA.player.radius * 0.6); ctx.stroke();
      ctx.strokeStyle = '#90a4ae'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(DATA.player.radius * 1.35, -DATA.player.radius * 0.35); ctx.lineTo(DATA.player.radius * 1.85, -DATA.player.radius * 0.85); ctx.stroke();
      // eyes
      ctx.fillStyle = '#3e2723';
      ctx.beginPath(); ctx.arc(DATA.player.radius * 0.3, -DATA.player.radius * 0.1, 2.5, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(DATA.player.radius * 0.55, -DATA.player.radius * 0.1, 2.5, 0, 7); ctx.fill();
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    // ---- particles ----
    for (const pt of g.parts) {
      ctx.globalAlpha = Math.min(1, pt.t * 2);
      FX.glow(ctx, ox + pt.x, oy + pt.y, pt.r * 2.5, pt.color, 0.5);
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(ox + pt.x, oy + pt.y, pt.r, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    // ---- darkness: lamp light ----
    ctx.globalCompositeOperation = 'multiply';
    const lx = ox + p.x, ly = oy + p.y;
    const dark = ctx.createRadialGradient(lx, ly, 50, lx, ly, 300);
    dark.addColorStop(0, 'rgba(255,255,255,1)');
    dark.addColorStop(0.6, 'rgba(120,120,160,0.85)');
    dark.addColorStop(1, 'rgba(30,30,50,1)');
    ctx.fillStyle = dark; ctx.fillRect(0, 0, VW, VH);
    // exit glow punches through darkness
    if (g.exit) {
      const ex = ctx.createRadialGradient(ox + g.exit.x, oy + g.exit.y, 8, ox + g.exit.x, oy + g.exit.y, 150);
      ex.addColorStop(0, 'rgba(255,255,255,1)'); ex.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = ex; ctx.fillRect(ox + g.exit.x - 170, oy + g.exit.y - 170, 340, 340);
    }
    ctx.globalCompositeOperation = 'source-over';

    // ---- HUD ----
    FX.panel(ctx, 8, 6, VW - 16, 52, { radius: 10, fill: 'rgba(5,6,12,0.9)', border: 'rgba(79,195,247,0.4)' });
    FX.text(ctx, DATA.floors[s.floor].name + ' ' + DATA.floors[s.floor].depth, 16, 22, 14, '#4fc3f7', { align: 'left', bold: true });
    // hp bar
    FX.bar(ctx, 16, 30, 130, 14, Math.max(0, g.p.hp / g.p.maxHp), { fg: g.p.hp / g.p.maxHp > 0.35 ? '#7ee08a' : '#ef5350', fg2: '#a8e8b8', bg: 'rgba(80,30,30,0.6)' });
    FX.text(ctx, `HP ${Math.ceil(g.p.hp)}`, 150, 37, 11, '#fff', { align: 'left' });
    FX.text(ctx, `ORE ${s.ore} (+${DATA.oreValue})`, 240, 37, 12, '#ffd54f', { align: 'left', bold: true });
    FX.text(ctx, `LV ${s.level}  XP ${s.xp}  SCORE ${s.score}`, 380, 37, 12, '#a5d6a7', { align: 'left' });
    FX.text(ctx, `${g.foes.length} foes left`, VW - 14, 22, 13, '#ef5350', { align: 'right', bold: true });
    FX.text(ctx, 'WASD move · J/Space mine-swing', VW - 14, 40, 11, '#7a8aa0', { align: 'right' });
    if (s.msgT > 0 && s.phase === 'play') {
      FX.panel(ctx, VW / 2 - 180, VH - 46, 360, 32, { radius: 9, fill: 'rgba(5,6,12,0.9)', border: '#ffd54f' });
      FX.text(ctx, s.msg, VW / 2, VH - 30, 15, '#ffd54f', { bold: true });
    }
    FX.vignette(ctx, VW, VH, 0.4);
  }

  function drawFloorClear(ctx, s) {
    ctx.fillStyle = 'rgba(0,0,0,0.72)'; ctx.fillRect(0, 0, VW, VH);
    FX.panel(ctx, VW / 2 - 220, VH / 2 - 90, 440, 180, { radius: 18, fill: 'rgba(8,12,20,0.95)', border: '#ffd54f' });
    FX.text(ctx, 'LIFT DOWN', VW / 2, VH / 2 - 50, 38, '#ffd54f', { bold: true });
    FX.text(ctx, DATA.floors[s.floor].name + ' ' + DATA.floors[s.floor].depth + ' cleared', VW / 2, VH / 2 - 8, 17, '#c8d4e8');
    FX.text(ctx, `ore ${s.ore} · score ${s.score} · level ${s.level}`, VW / 2, VH / 2 + 22, 14, '#9ab0a0');
    FX.text(ctx, 'descend…', VW / 2, VH / 2 + 58, 13, '#7a9ab0');
    FX.vignette(ctx, VW, VH, 0.5);
  }

  function drawTitle(ctx, s) {
    // starfield + depth gradient
    const g = ctx.createLinearGradient(0, 0, 0, VH);
    g.addColorStop(0, '#0d1526'); g.addColorStop(0.5, '#080a14'); g.addColorStop(1, '#03040a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    for (let i = 0; i < 90; i++) {
      const tw = 0.3 + 0.7 * Math.abs(Math.sin(CLOCK * 1.5 + i));
      ctx.globalAlpha = tw * 0.8;
      ctx.fillStyle = i % 6 === 0 ? '#4fc3f7' : '#c8d4e8';
      ctx.fillRect((i * 137) % VW, (i * 89) % VH, i % 5 === 0 ? 2 : 1, i % 5 === 0 ? 2 : 1);
    }
    ctx.globalAlpha = 1;
    // pickaxe silhouette
    ctx.strokeStyle = '#4a5568'; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(VW / 2 - 60, VH / 2 + 80); ctx.lineTo(VW / 2 + 40, VH / 2 - 60); ctx.stroke();
    ctx.strokeStyle = '#90a4ae'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(VW / 2 + 20, VH / 2 - 80); ctx.lineTo(VW / 2 + 80, VH / 2 - 140); ctx.stroke();
    FX.glow(ctx, VW / 2 + 50, VH / 2 - 110, 30, '#4fc3f7', 0.4);
    FX.text(ctx, 'GLOWPICK DEPTHS', VW / 2, VH / 2 - 90, 48, '#4fc3f7', { bold: true, stroke: true, strokeColor: 'rgba(0,0,0,0.85)' });
    FX.text(ctx, '— follow the glow down —', VW / 2, VH / 2 - 56, 19, '#8d6e63', { bold: true });
    FX.text(ctx, 'Descend the mine. Mine ore. Slay what stirs below.', VW / 2, VH / 2 - 18, 15, '#9aa8c0');
    FX.text(ctx, 'Three floors. Something waits at −300m.', VW / 2, VH / 2 + 8, 14, '#7a8aa0');
    FX.text(ctx, 'WASD move · J/Space swing pick · reach the lift ⬆', VW / 2, VH / 2 + 44, 14, '#c8d4e8');
    FX.text(ctx, '— PRESS ENTER —', VW / 2, VH / 2 + 92, 17, '#ffd54f', { bold: true });
    FX.vignette(ctx, VW, VH, 0.55);
  }

  function drawEnd(ctx, s) {
    const win = s.phase === 'win';
    ctx.fillStyle = 'rgba(0,0,0,0.85)'; ctx.fillRect(0, 0, VW, VH);
    FX.panel(ctx, VW / 2 - 280, VH / 2 - 100, 560, 200, { radius: 18, fill: 'rgba(8,10,16,0.95)', border: win ? '#ffd54f' : '#ef5350' });
    FX.text(ctx, win ? 'THE MAW FALLS' : 'YOU DIED IN THE DARK', VW / 2, VH / 2 - 56, 38, win ? '#ffd54f' : '#ef5350', { bold: true });
    FX.text(ctx, `SCORE ${s.score} — ORE ${s.ore} — LEVEL ${s.level} — reached ${DATA.floors[s.floor].name}`, VW / 2, VH / 2 - 8, 17, '#eef2fa');
    FX.text(ctx, win ? 'The depths are yours.' : 'The dark keeps its ore…', VW / 2, VH / 2 + 24, 13, '#9aa8c0');
    FX.text(ctx, 'ENTER — title', VW / 2, VH / 2 + 66, 15, '#ffd54f', { bold: true });
    FX.vignette(ctx, VW, VH, 0.55);
  }

  return { draw, VW, VH };
})();
if (typeof module !== 'undefined') module.exports = RENDER;
