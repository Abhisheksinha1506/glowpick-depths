'use strict';
const RENDER = (() => {
  const VW = 960, VH = 640;
  function draw(ctx, s) {
    ctx.fillStyle = '#0a0a0f'; ctx.fillRect(0, 0, VW, VH);
    if (s.phase === 'title') return drawTitle(ctx, s);
    if (['dead','win','floorclear'].includes(s.phase) && s.phase !== 'floorclear') return drawEnd(ctx, s);
    const g = s.s, T = DATA.tile;
    const mw = g.W * T, mh = g.H * T;
    const ox = (VW - mw) / 2, oy = (VH - mh) / 2 + 8;
    // darkness: light radius around player
    ctx.save();
    // floor
    for (let y = 0; y < g.H; y++) for (let x = 0; x < g.W; x++) {
      const c = g.grid[y][x];
      const X = ox + x * T, Y = oy + y * T;
      if (c === '#') { ctx.fillStyle = '#1c1c26'; ctx.fillRect(X, Y, T, T); ctx.strokeStyle = '#2a2a3a'; ctx.strokeRect(X + .5, Y + .5, T - 1, T - 1); }
      else { ctx.fillStyle = ((x + y) % 2) ? '#14141d' : '#181822'; ctx.fillRect(X, Y, T, T); }
      if (c === 'X') { ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 16px monospace'; ctx.textAlign = 'center'; ctx.fillText('⬆', X + T / 2, Y + T / 2 + 6); ctx.textAlign = 'left'; }
    }
    // ore glints
    for (const o of g.ores) {
      if (o.got) continue;
      const X = ox + o.x, Y = oy + o.y;
      ctx.fillStyle = '#4fc3f7'; ctx.beginPath(); ctx.arc(X, Y, 5, 0, 7); ctx.fill();
      ctx.fillStyle = '#e1f5fe'; ctx.beginPath(); ctx.arc(X - 1.5, Y - 1.5, 2, 0, 7); ctx.fill();
    }
    // enemies
    for (const f of g.foes) {
      const X = ox + f.x, Y = oy + f.y;
      ctx.fillStyle = f.hitT > 0 ? '#fff' : f.color;
      ctx.beginPath(); ctx.arc(X, Y, f.r, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 2; ctx.stroke();
      // eyes toward player
      const a = Math.atan2(g.p.y - f.y, g.p.x - f.x);
      ctx.fillStyle = '#ffeb3b';
      ctx.beginPath(); ctx.arc(X + Math.cos(a - 0.35) * f.r * 0.55, Y + Math.sin(a - 0.35) * f.r * 0.55, f.r * 0.16, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(X + Math.cos(a + 0.35) * f.r * 0.55, Y + Math.sin(a + 0.35) * f.r * 0.55, f.r * 0.16, 0, 7); ctx.fill();
      if (f.boss) { ctx.fillStyle = '#000'; ctx.fillRect(X - f.r, Y - f.r - 9, f.r * 2, 5); ctx.fillStyle = '#ef5350'; ctx.fillRect(X - f.r, Y - f.r - 9, f.r * 2 * f.hp / f.maxHp, 5); ctx.fillStyle = '#fff'; ctx.font = 'bold 9px monospace'; ctx.textAlign = 'center'; ctx.fillText('THE MAW', X, Y - f.r - 13); ctx.textAlign = 'left'; }
      else if (f.hp < f.maxHp) { ctx.fillStyle = '#000'; ctx.fillRect(X - f.r, Y - f.r - 6, f.r * 2, 3); ctx.fillStyle = '#ef5350'; ctx.fillRect(X - f.r, Y - f.r - 6, f.r * 2 * f.hp / f.maxHp, 3); }
    }
    // player: miner with pickaxe
    const p = g.p;
    if (p.alive) {
      const X = ox + p.x, Y = oy + p.y;
      ctx.globalAlpha = p.inv > 0 && ((p.inv * 10) | 0) % 2 ? 0.4 : 1;
      // swing arc
      if (g.swing > 0) {
        ctx.strokeStyle = 'rgba(255,213,79,0.8)'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(X, Y, DATA.player.atkRange * 0.8, g.swingA - 0.6, g.swingA + 0.6); ctx.stroke();
      }
      ctx.fillStyle = '#ffb74d'; ctx.beginPath(); ctx.arc(X, Y, DATA.player.radius, 0, 7); ctx.fill();
      ctx.strokeStyle = '#e65100'; ctx.lineWidth = 2; ctx.stroke();
      // helmet lamp
      const a = p.angle;
      ctx.strokeStyle = '#78909c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X, Y); ctx.lineTo(X + Math.cos(a) * 18, Y + Math.sin(a) * 18); ctx.stroke();
      ctx.fillStyle = '#fff59d'; ctx.beginPath(); ctx.arc(X + Math.cos(a) * 20, Y + Math.sin(a) * 20, 4, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
    }
    // particles
    for (const pt of g.parts) { ctx.globalAlpha = Math.min(1, pt.t * 2); ctx.fillStyle = pt.color; ctx.beginPath(); ctx.arc(ox + pt.x, oy + pt.y, pt.r, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
    // darkness overlay: radial light at player + exit glow
    ctx.globalCompositeOperation = 'multiply';
    const dark = ctx.createRadialGradient(ox + p.x, oy + p.y, 60, ox + p.x, oy + p.y, 320);
    dark.addColorStop(0, 'rgba(255,255,255,1)'); dark.addColorStop(1, 'rgba(40,40,60,1)');
    ctx.fillStyle = dark; ctx.fillRect(0, 0, VW, VH);
    if (g.exit) { const ex = ctx.createRadialGradient(ox + g.exit.x, oy + g.exit.y, 10, ox + g.exit.x, oy + g.exit.y, 140); ex.addColorStop(0, 'rgba(255,255,255,0.9)'); ex.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = ex; ctx.fillRect(ox + g.exit.x - 160, oy + g.exit.y - 160, 320, 320); }
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
    // HUD
    ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(0, 0, VW, 52);
    ctx.font = 'bold 13px monospace'; ctx.textAlign = 'left';
    ctx.fillStyle = '#4fc3f7'; ctx.fillText(DATA.floors[s.floor].name + ' ' + DATA.floors[s.floor].depth, 12, 18);
    ctx.fillStyle = '#ef5350'; ctx.fillText(`HP ${Math.ceil(g.p.hp)}/${g.p.maxHp}`, 12, 36);
    ctx.fillStyle = '#ffd54f'; ctx.fillText(`ORE ${s.ore} (+${DATA.oreValue})`, 140, 36);
    ctx.fillStyle = '#a5d6a7'; ctx.fillText(`LV ${s.level}  XP ${s.xp}  SCORE ${s.score}`, 260, 36);
    ctx.fillStyle = '#7e57c2'; ctx.textAlign = 'right';
    ctx.fillText(`${g.foes.length} foes left`, VW - 12, 18);
    ctx.fillStyle = '#888'; ctx.font = '11px monospace';
    ctx.fillText('WASD move · J/Space mine-swing', VW - 12, 36);
    if (s.msgT > 0 && s.phase === 'play') { ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 18px monospace'; ctx.textAlign = 'center'; ctx.fillText(s.msg, VW / 2, VH - 14); }
    if (['dead','win'].includes(s.phase)) drawEnd(ctx, s);
    else if (s.phase === 'floorclear') { ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, VW, VH); ctx.textAlign = 'center'; ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 34px monospace'; ctx.fillText('LIFT DOWN', VW / 2, VH / 2); ctx.font = '16px monospace'; ctx.fillStyle = '#fff'; ctx.fillText('descend…', VW / 2, VH / 2 + 40); }
  }
  function drawTitle(ctx, s) {
    ctx.fillStyle = '#050508'; ctx.fillRect(0, 0, VW, VH);
    for (let i = 0; i < 70; i++) { ctx.fillStyle = `rgba(120,144,200,${0.15 + (i % 4) * 0.1})`; ctx.fillRect((i * 113) % VW, (i * 67) % VH, 2, 2); }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#4fc3f7'; ctx.font = 'bold 48px monospace';
    ctx.fillText('GLOWPICK DEPTHS', VW / 2, VH / 2 - 80);
    ctx.fillStyle = '#8d6e63'; ctx.font = 'bold 20px monospace';
    ctx.fillText('Follow the glow down', VW / 2, VH / 2 - 48);
    ctx.fillStyle = '#aaa'; ctx.font = '14px monospace';
    ctx.fillText('Descend the mine. Mine ore. Slay what stirs below.', VW / 2, VH / 2 - 8);
    ctx.fillText('Three floors. Something waits at −300m.', VW / 2, VH / 2 + 14);
    ctx.fillStyle = '#ccc'; ctx.font = '14px monospace';
    ctx.fillText('WASD move · J/Space swing pick · reach the lift ⬆', VW / 2, VH / 2 + 50);
    ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 18px monospace';
    ctx.fillText('— PRESS ENTER —', VW / 2, VH / 2 + 104);
  }
  function drawEnd(ctx, s) {
    ctx.fillStyle = 'rgba(0,0,0,0.85)'; ctx.fillRect(0, 0, VW, VH);
    ctx.textAlign = 'center';
    ctx.fillStyle = s.phase === 'win' ? '#ffd54f' : '#ef5350';
    ctx.font = 'bold 38px monospace';
    ctx.fillText(s.phase === 'win' ? 'THE MAW FALLS' : 'YOU DIED IN THE DARK', VW / 2, VH / 2 - 30);
    ctx.fillStyle = '#fff'; ctx.font = '18px monospace';
    ctx.fillText(`SCORE ${s.score} — ORE ${s.ore} — LEVEL ${s.level} — reached ${DATA.floors[s.floor].name}`, VW / 2, VH / 2 + 12);
    ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 16px monospace';
    ctx.fillText('ENTER — title', VW / 2, VH / 2 + 58);
  }
  return { draw, VW, VH };
})();
