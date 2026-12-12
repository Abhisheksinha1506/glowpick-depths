'use strict';
// descend, fight, mine ore, reach the lift each floor.
const DATA = {
  tile: 36,
  player: { speed: 150, hp: 100, atkCd: 0.35, atkRange: 46, atkArc: 1.2, radius: 11 },
  floors: [
    { name: 'UPPER SHAFT', depth: '−40m', w: 22, h: 15, seed: 5,
      enemies: [['crawler', 5], ['bat', 3]], ore: 8, exit: 'lift' },
    { name: 'IRON VEINS', depth: '−120m', w: 24, h: 16, seed: 19,
      enemies: [['crawler', 6], ['bat', 4], ['golem', 2]], ore: 10, exit: 'lift' },
    { name: 'THE MAW', depth: '−300m', w: 26, h: 17, seed: 77,
      enemies: [['maw', 1], ['crawler', 5], ['golem', 2]], ore: 6, exit: 'core' },
  ],
  enemies: {
    crawler: { name: 'Cave Crawler', hp: 30, speed: 75, dmg: 10, r: 10, score: 120, color: '#8d6e63', xp: 20 },
    bat:     { name: 'Gloom Bat',    hp: 15, speed: 130, dmg: 6,  r: 8,  score: 80,  color: '#7e57c2', xp: 15, erratic: true },
    golem:   { name: 'Ore Golem',    hp: 90, speed: 40, dmg: 22, r: 16, score: 400, color: '#546e7a', xp: 60, slow: true },
    maw:     { name: 'THE MAW',      hp: 500,speed: 55, dmg: 30, r: 26, score: 2500,color: '#b71c1c', xp: 300, boss: true },
  },
  oreValue: 25,
  levels: [1, 2, 3], // xp thresholds
};
if (typeof module !== 'undefined') module.exports = DATA;
// deterministic mine generator
function genFloor(f) {
  let s = f.seed >>> 0;
  const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  const w = f.w, h = f.h, g = [];
  for (let y = 0; y < h; y++) { const r = []; for (let x = 0; x < w; x++) r.push('#'); g.push(r); }
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) g[y][x] = '.';
  // ore veins as 2x2 rock clusters (minable look) + scattered single rocks
  const veins = f.ore;
  let placed = 0, guard = 0;
  while (placed < veins && guard++ < 400) {
    const vx = 2 + ((rnd() * (w - 5)) | 0), vy = 2 + ((rnd() * (h - 5)) | 0);
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) g[vy + dy][vx + dx] = 'o';
    placed++;
  }
  const rocks = Math.floor(w * h / 18);
  placed = 0; guard = 0;
  while (placed < rocks && guard++ < 600) {
    const rx = 1 + ((rnd() * (w - 2)) | 0), ry = 1 + ((rnd() * (h - 2)) | 0);
    if (g[ry][rx] !== '.') continue;
    if (rx < 4 && ry < 4) continue;
    g[ry][rx] = '#'; placed++;
  }
  // ensure spawn + exit areas open
  for (let y = 1; y < 5; y++) for (let x = 1; x < 5; x++) g[y][x] = '.';
  g[1][1] = 'P';
  g[h - 2][w - 2] = 'X'; // exit/lift
  return { w, h, map: g.map(r => r.join('')) };
}
DATA.genFloor = genFloor;
if (typeof module !== 'undefined') { /* genFloor attached above */ }
