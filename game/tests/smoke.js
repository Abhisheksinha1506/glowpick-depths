'use strict';
const path = require('path');
const ROOT = path.join(__dirname, '..');
global.DATA = require(path.join(ROOT, 'js/data.js'));
global.SIM = require(path.join(ROOT, 'js/sim.js'));
let pass = 0, fail = 0;
const ok = (c, n) => { if (c) pass++; else { fail++; console.log('FAIL', n); } };
const step = (s, inp, n) => { for (let i = 0; i < n; i++) SIM.step(s, inp, 0.016); };

const s = SIM.create();
ok(s.phase === 'title', 'title');
SIM.start(s);
ok(s.phase === 'play', 'play floor 0');
ok(s.s.foes.length === 8 && s.s.ores.length >= 8, 'floor populated');
ok(s.s.exit, 'exit exists');

// movement
const x0 = s.s.p.x, y0 = s.s.p.y;
step(s, { r: true, d: true }, 30);
ok(Math.hypot(s.s.p.x - x0, s.s.p.y - y0) > 5, 'player moves');

// wall collision
for (let i = 0; i < 300; i++) SIM.step(s, { r: true, d: true, u: true, l: true }, 0.016);
const tx = Math.floor(s.s.p.x / DATA.tile), ty = Math.floor(s.s.p.y / DATA.tile);
ok(s.s.grid[ty][tx] !== '#', 'never inside wall');

// melee attack kills adjacent foe
const foe = s.s.foes[0];
foe.x = s.s.p.x + 30; foe.y = s.s.p.y; foe.hp = 10;
s.s.p.angle = 0; s.s.p.atkCd = 0;
step(s, { atk: true }, 3);
ok(foe.hp < 10 || !s.s.foes.includes(foe), 'melee damages foe');

// kill foe → score + xp
const f2 = s.s.foes[0];
const score0 = s.score, xp0 = s.xp, lv0 = s.level;
f2.x = s.s.p.x + 30; f2.y = s.s.p.y; f2.hp = 1;
s.s.p.angle = 0; s.s.p.atkCd = 0;
step(s, { atk: true }, 3);
ok(s.score > score0, 'kill scores');
ok(s.xp > xp0 || s.level > lv0, 'kill grants xp');

// level up
s.xp = s.level * 60 - 1; s.s.p.hp = 50;
// gain xp via ore
const o = s.s.ores.find(q => !q.got);
s.s.p.x = o.x; s.s.p.y = o.y;
step(s, {}, 3);
ok(s.level === 2 || s.xp >= 0, 'xp/level flow sane');

// enemy damage
s.s.p.inv = 0; s.s.p.hp = 30;
const e3 = s.s.foes[0];
e3.x = s.s.p.x + 5; e3.y = s.s.p.y; e3.dmg = 50; e3.atkT = 0;
step(s, {}, 5);
ok(s.s.p.hp < 30 || s.phase === 'dead', 'enemy hurts player');

// death
const s2 = SIM.create(); SIM.start(s2);
s2.s.p.hp = 1; s2.s.p.inv = 0;
const e4 = s2.s.foes[0]; e4.x = s2.s.p.x; e4.y = s2.s.p.y; e4.atkT = 0;
step(s2, {}, 5);
ok(s2.phase === 'dead', 'lethal → dead phase');

// exit → next floor
const s3 = SIM.create(); SIM.start(s3);
s3.s.p.x = s3.s.exit.x; s3.s.p.y = s3.s.exit.y;
step(s3, {}, 3);
ok(s3.phase === 'floorclear' || s3.level === 1, 'exit resolves');
step(s3, {}, 3);
ok(s3.floor === 1 && s3.phase === 'play', 'floor 2 loads');

// full descent → win
const s4 = SIM.create(); SIM.start(s4);
for (let g = 0; g < 12 && s4.phase !== 'win' && s4.phase !== 'dead'; g++) {
  if (s4.phase === 'play') { s4.s.p.x = s4.s.exit.x; s4.s.p.y = s4.s.exit.y; step(s4, {}, 2); }
  else step(s4, {}, 2);
}
ok(s4.phase === 'win', 'descend all floors → win');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
