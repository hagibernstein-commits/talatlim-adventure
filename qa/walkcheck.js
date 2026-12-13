// walkcheck.js — 6.19.0 wandering NPCs regression
'use strict';
const { build } = require('./harness.js');
const w = build(); const K = w.TLK;
let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) { pass++; console.log('PASS', msg); } else { fail++; console.log('FAIL', msg); } };

const TW = w.TLWalk;
ok(TW && Array.isArray(TW.list), 'TLWalk exposed');
ok(TW.list.length >= 14, 'walkers registered >=14, got ' + TW.list.length);

// every walker: corridor free, npc in map npcs, battle walkers have Ha entries
let haOK = true, npcOK = true;
for (const wl of TW.list) {
  if (!wl.m.npcs.includes(wl.npc)) { npcOK = false; console.log('  npc missing on', wl.s.id); }
  if (wl.s.kind === 'battle' && !K.Ha.some(h => h.id === wl.s.id)) { haOK = false; console.log('  Ha missing', wl.s.id); }
}
ok(npcOK, 'all walker npcs in map npcs');
ok(haOK, 'all battle walkers in Ha');

// simulate: force map state, run drive() many times, verify movement in corridor + bounds + no collisions
w.TLK.F.started = true;
for (const wl of TW.list.slice()) {
  // teleport to walker's map
  K.F.map = wl.s.map;
  // drive via direct step calls (bypass Et gate by calling stepW directly)
  const seen = new Set();
  const startPos = (wl.s.axis === 'x' ? wl.npc.x : wl.npc.y);
  for (let i = 0; i < 60; i++) { wl.next = 0; w.TLWalk.step(wl); seen.add(wl.s.axis === 'x' ? wl.npc.x : wl.npc.y); }
  const inCorr = [...seen].every(p => p >= wl.s.a && p <= wl.s.b);
  if (!inCorr) { fail++; console.log('FAIL corridor bounds', wl.s.id, [...seen].join(',')); continue; }
  if (seen.size < 3) { fail++; console.log('FAIL walker did not move', wl.s.id, [...seen].join(',')); continue; }
  pass++;
}
console.log('movement: ' + pass + ' walkers move within corridors');

// collision: walker never shares tile with another npc after steps
let coll = 0;
for (const wl of TW.list) {
  for (let i = 0; i < 30; i++) { wl.next = 0; w.TLWalk.step(wl); }
  const clash = wl.m.npcs.some(n => n !== wl.npc && n.x === wl.npc.x && n.y === wl.npc.y);
  if (clash) { coll++; console.log('COLLISION', wl.s.id); }
}
ok(coll === 0, 'no npc collisions after stepping');

// drive() gate: does nothing when Et!=='map'
K.setNe ? null : 0;
const wl0 = TW.list[0];
const before = wl0.npc.x + ',' + wl0.npc.y;
K.F.map = wl0.s.map;
// Et is 'title' here (no real game started) → drive must be a no-op
for (let i = 0; i < 10; i++) w.TLWalk.drive();
ok(wl0.npc.x + ',' + wl0.npc.y === before, 'drive() gated by Et!==' + "'" + 'map' + "'");

console.log(fail === 0 ? 'ALL WALKCHECK PASS (' + pass + ')' : 'WALKCHECK FAILURES: ' + fail);
process.exit(fail === 0 ? 0 : 1);
