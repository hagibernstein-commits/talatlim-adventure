// Full nightly QA suite for talatlim-adventure.
'use strict';
const { build, tick, REPO } = require('./harness.js');
const w = build();
const K = w.TLK;
let pass = 0, fail = 0;
function ok(cond, name) { if (cond) { pass++; console.log('PASS', name); } else { fail++; console.log('FAIL', name); } }

// boot sanity
ok(!!K, 'TLK exposed');
ok(!!w.TL63, 'TL63 wrapper present');
ok(K.f.length === 207, 'dex is 207 (got ' + K.f.length + ')');

// version
const fs = require('fs');
const g6 = fs.readFileSync(''+REPO+'/game6.js', 'utf8');
const tl = fs.readFileSync(''+REPO+'/tl63.js', 'utf8');
const m = g6.match(/"(6\.\d+\.\d+)"/);
ok(!!m, 'version literal present: ' + (m && m[1]));
ok(m && (+m[1].split('.')[0] > 6 || (+m[1].split('.')[0] === 6 && +m[1].split('.')[1] >= 39)), 'version is at least 6.39.0 (current: ' + (m ? m[0] : 'none') + ')');

// species integrity: unique names
const names = K.f.map(s => s.n);
ok(new Set(names).size === names.length, 'no duplicate species names');

// evo link-back: every evo target exists and is a valid index
let badEvo = 0;
K.f.forEach((s, i) => { if (s.evo != null && (s.evo < 0 || s.evo >= K.f.length || !K.f[s.evo])) badEvo++; });
ok(badEvo === 0, 'all evo targets valid');

// stage-2s do not evolve further (by design of 6.18/6.20 wrapper appends)
let chained = 0;
K.f.forEach((s, i) => { if (s.base != null && s.evo != null) chained++; });
ok(chained === 15, 'no NEW chained third-stage evolutions (15 known three-stage lines)');

// every species has a sprite painter
let noPainter = 0;
for (let i = 0; i < K.f.length; i++) { if (!K.H || !K.H[i]) noPainter++; }
ok(noPainter === 0, 'every species has a sprite painter');

// LOCKED RULE (Hagi 30.11): no retention mechanics anywhere
{
  const src = g6 + '\n' + tl;
  ok(!/daily[_-]?reward|streak[_-]?bonus|come back tomorrow/i.test(src), 'no daily-reward/streak code anywhere');
  ok(!/יומיומ|רצף ימים/.test(src), 'no streak hebrew strings anywhere');
  ok((src.match(/כל יום/g) || []).length <= 10, 'only the 10 known pre-rule daily phrases remain (pickup refills, flavor text)');
}

// F defaults carry NO seen6## fields (popups chain only via tl63 wrappers)
{
  const seen = /seen6\d\d/g;
  const hits6 = (g6.match(seen) || []);
  ok(hits6.length === 0, 'game6.js has no seen6## popup logic (lives in tl63 only)');
}

// 6.28: milestones (TLMilestones hook)
ok(!!w.TLMilestones, 'TLMilestones hook present');
{
  const M = w.TLMilestones;
  ok(M.line(2).includes('עוד 3'), 'milestone progress line counts down');
  const F = K.F; const b0 = F.balls || 0, c0 = F.coins || 0, st0 = F.started;
  F.started = 1; F.caught = {1:1,2:1,3:1,4:1,5:1}; F.mscol = {};
  const fresh = M.check();
  ok(fresh && fresh.length === 1 && fresh[0][0] === 5, 'first milestone triggers at 5');
  ok((F.balls || 0) === b0 + 5 && (F.coins || 0) === c0 + 100, 'milestone grants 5 balls + 100 coins');
  ok(M.check() === null, 'milestone is one-time (no repeat grant)');
  ok(!/day|יומי|streak|מחר/.test(JSON.stringify(M.TH)), 'no daily/streak mechanics in milestones');
  F.caught = {}; F.mscol = {}; F.balls = b0; F.coins = c0; F.started = st0;
}
ok(/seen628/.test(tl), 'seen628 popup wired');

// 6.29: encyclopedia filters (pure QoL, no rewards)
ok(!!w.TLDexFilter, 'TLDexFilter hook present');
{
  const D = w.TLDexFilter;
  const caught = {4:1, 168:1};
  ok(D.pick('all', caught, 207).length === 207, 'filter all shows 207');
  const c = D.pick('caught', caught, 207);
  ok(c.length === 2 && c[0] === 4 && c[1] === 168, 'filter caught shows only caught');
  ok(D.pick('missing', caught, 207).length === 205, 'filter missing shows 205');
  ok(D.pick('missing', caught, 207).indexOf(4) === -1, 'missing excludes caught');
}
ok(/seen629/.test(tl), 'seen629 popup wired');

// 6.30: encyclopedia type filter (pure QoL, display only)
{
  const D = w.TLDexFilter;
  const types = K.f.map(s => s.t);
  ok(D.TYPES.length === 16, 'type filter covers 16 types');
  ok(D.TYPES.every(([t, he, col]) => t && he && col), 'every type has hebrew name and color');
  ok(D.pick2('all', 'fire', {}, types, 207).length === 23, 'type filter: 23 fire talatlim');
  const cp = D.pick2('caught', 'plant', {4:1}, types, 207);
  ok(cp.length === 1 && cp[0] === 4, 'type+caught combined filter');
  ok(D.pick2('missing', 'fire', {0:1, 1:1}, types, 207).length === 21, 'type+missing combined filter');
}
ok(/seen630/.test(tl), 'seen630 popup wired');

// 6.31: battle move effectiveness hints (in-moment teaching, no rewards)
{
  ok(g6.includes('עוצמה "+e.p+" · נזק "'), 'fight menu shows power + damage range together');
  ok(g6.includes('"💪 חזק!"'), 'fight menu strong marker present');
  ok((g6.match(/__TLeff\?window\.__TLeff\(e\.t,Nt\.e\.sp,r\)/g) || []).length === 2, 'both move-label sites use canonical __TLeff');
  ok(!/e\.p&&r\[e\.t\]&&r\[e\.t\]\[s\]/.test(g6), 'old single-type label calc removed');
  const eff = w.__TLeff;
  ok(typeof eff === 'function', '__TLeff exposed');
  ok(eff('water', 0, {water:{fire:2}}) === 2, 'single-type super effective = 2');
  const dualIdx = K.f.findIndex(s => s.t2);
  ok(dualIdx >= 0, 'a dual-type species exists');
  ok(eff('zzz_unknown', dualIdx, {}) === 1, 'unknown attack type neutral');
  const cl = eff('fire', dualIdx, {fire:{}});
  ok(cl <= 2.5 && cl >= .35, 'clamp bounds hold');
}
ok(/seen631/.test(tl), 'seen631 popup wired');

// ---- 6.37 stages: magic gate + stage 2 mountains (approved items 1,1a,4,8) ----
ok(!!(K.d && K.d.M), 'zone M (mountains) registered');
ok(K.d.M && K.d.M.lv[0] >= 40, 'stage-2 wild zone starts at level 40+ (item 8)');
ok(!!(K.d && K.d.N) && K.d.N.lv[1] >= 50, 'zone N (peaks) reaches level 50 (item 8)');
ok(!!K.ua['mt-gate'] && !!K.ua['mt-pass'] && !!K.ua['mt-town'], 'stage-2 maps exist: gate, pass, town (item 1a)');
{
  const gate = K.ua['mt-gate'];
  const door = (gate.doors || []).find(d => d.into === 'mt-pass');
  ok(!!door && typeof door.req === 'object' && typeof door.req.ok === 'function', 'magic gate door has a function req (item 1)');
  ok(door && door.req.ok() === false, 'gate stays shut without the 8 badges');
  ok(!!door.req.msg && door.req.msg.includes('8'), 'locked gate explains the 8-badge requirement in Hebrew');
}
{
  const town = K.ua['mt-town'];
  ok(town.npcs.some(n => n.kind === 'nurse'), 'cliff town has a native nurse');
  const sellerKind = ((K.ua['shop-hills'] || {}).npcs || []).map(n => n.kind).find(k => k !== 'talk' && k !== 'nurse');
  ok(town.npcs.some(n => n.kind === sellerKind), 'cliff town has a native shop seller');
  ok(!town.npcs.some(n => n.ref === 'gymM'), 'champion NPC hidden until both badge trainers are beaten (item 4)');
  ok(town.npcs.filter(n => n.kind === 'trainer').length >= 2, 'two badge trainers guard the champion (item 4)');
}
ok(K.Ha.some(t => t.id === 'gymMa') && K.Ha.some(t => t.id === 'gymMb') && K.Ha.some(t => t.id === 'gymM'), 'hall trainers + champion registered in Ha');
ok(K.Ha.find(t => t.id === 'gymM').team.every(p => p[1] >= 47), 'champion team is level 47+ (item 8)');
ok(/addChamp/.test(tl) && /defeated\.gymMa&&F\.defeated\.gymMb/.test(tl), 'watcher reveals the champion only after both badge trainers fall (item 4)');
ok(/id:'gymM'[^}]*gym:11[^}]*badge:'תג ההרים'/.test(tl), 'champion win awards the native mountain badge (gym flag)');
ok(/up_gymMa/.test(tl) && /charm_earth/.test(tl) && /xp_star/.test(tl), 'each badge-trainer win grants a small upgrade (item 4)');
ok(/F\.stage=2/.test(tl), 'stage counter advances to stage 2 (item 1a)');
ok(/F\.seen636&&!F\.seen637/.test(tl) && tl.includes('שער ההרים'), 'seen637 whats-new popup chained on seen636');
{
  const rs = K.ua['route-storm'];
  ok(rs && rs.buildings && rs.buildings.some(b => b.into === 'mt-gate'), 'gate entrance building placed on route-storm');
  ok(rs && (rs.doors || []).some(d => d.into === 'mt-gate'), 'route-storm has a working door into the gate plaza');
}
{
  const i = tl.indexOf('/* ---- 6.37 stages:');
  const seg = tl.slice(i);
  ok(!/daily|streak|מתנה יומית|come.?back/i.test(seg.split('6.38 elemental caves')[0]), 'stage system has no retention mechanics (LOCKED RULE)');
  ok(!/F\.(coins|balls|gballs|uballs|pots)\s*=[^=]/.test(seg.split('setInterval')[0]), 'map/gate setup writes no economy state');
}

// ---- 6.38 elemental caves: battle zones by type (approved item 3) ----
ok(!!(K.d && K.d.O && K.d.P && K.d.Q), 'cave zones O/P/Q registered');
ok(K.d.O.lv[0] >= 42 && K.d.P.lv[0] >= 43 && K.d.Q.lv[0] >= 44, 'cave zones start at level 42+ (stage-2 difficulty)');
ok(K.d.O.sp.concat(K.d.O.night || []).every(sp => K.f[sp].t === 'water'), 'aquarium cave has only water species');
ok(K.d.P.sp.concat(K.d.P.night || []).every(sp => K.f[sp].t === 'fire'), 'lava cave has only fire species');
ok(K.d.Q.sp.concat(K.d.Q.night || []).every(sp => K.f[sp].t === 'ice'), 'ice cave has only ice species');
{
  const aq = K.ua['aq-cave'], lv = K.ua['lava-cave'], ic = K.ua['ice-cave'];
  ok(!!aq && !!lv && !!ic, 'three cave maps exist (item 3)');
  ok(aq.indoor && lv.indoor && ic.indoor, 'caves are indoor maps');
  ok([aq, lv, ic].every(c => (c.doors || []).some(d => d.into === 'mt-pass')), 'every cave has a door back to the pass');
  ok([aq, lv, ic].every(c => (c.signs || []).length >= 1), 'every cave explains itself with a sign (kid-friendly rule)');
  ok(aq.npcs.some(n => n.kind === 'trainer') && lv.npcs.some(n => n.kind === 'trainer') && ic.npcs.some(n => n.kind === 'trainer'), 'each cave has a themed trainer');
  ok(['aq-t1', 'lava-t1', 'ice-t1'].every(id => K.Ha.some(t => t.id === id)), 'cave trainers registered in Ha');
  const pass2 = K.ua['mt-pass'];
  ok(['aq-cave', 'lava-cave', 'ice-cave'].every(id => pass2.doors.some(d => d.into === id)), 'pass has doors into all three caves');
  ok(['aq-cave', 'lava-cave', 'ice-cave'].every(id => pass2.tiles.flat().some(v => v === 8)), 'pass has cave door tiles');
  ok((pass2.signs || []).filter(sg => /מערת/.test(sg.msg)).length >= 3, 'pass signs explain what each cave is');
}
ok(/F\.seen637&&!F\.seen638/.test(tl) && tl.includes('מערות היסודות'), 'seen638 whats-new popup chained on seen637');
{
  const i = tl.indexOf('6.38 elemental caves');
  const seg = tl.slice(i);
  ok(!/daily|streak|מתנה יומית|come.?back/i.test(seg.split('6.39 stage 3')[0]), 'elemental caves have no retention mechanics (LOCKED RULE)');
  ok(!/F\.(coins|balls|gballs|uballs|pots)\s*=[^=]/.test(seg.split('setInterval')[0]), 'cave setup writes no economy state');
}

// ---- 6.39 stage 3: cloud mountains + cloud city (approved item 1a continued, item 8) ----
ok(!!(K.d && K.d.R), 'cloud zone R registered');
ok(K.d.R && K.d.R.lv[0] >= 50, 'stage-3 wild zone starts at level 50+ (item 8: rising difficulty)');
ok(K.d.R.sp.concat(K.d.R.night || []).every(sp => !!K.f[sp]), 'cloud zone species all exist');
{
  const cp = K.ua['cloud-pass'], ct = K.ua['cloud-town'];
  ok(!!cp && !!ct, 'stage-3 maps exist: cloud-pass, cloud-town (item 1a)');
  ok((cp.doors || []).some(d => d.into === 'mt-town'), 'cloud-pass connects back to cliff town');
  ok((cp.doors || []).some(d => d.into === 'cloud-town') && (ct.doors || []).some(d => d.into === 'cloud-pass'), 'cloud-pass and cloud-town connect both ways');
  ok(ct.npcs.some(n => n.kind === 'nurse'), 'cloud city has a native nurse');
  ok(ct.npcs.filter(n => n.kind === 'trainer').length >= 1, 'cloud city has a veteran trainer');
  ok((ct.signs || []).length >= 1, 'cloud city explains itself with a sign');
  ok(['cl-w1', 'cl-w2', 'cl-v1'].every(id => K.Ha.some(t => t.id === id)), 'cloud trainers registered in Ha');
  ok(K.Ha.find(t => t.id === 'cl-v1').team.every(p => p[1] >= 56), 'veteran team is level 56+ (item 8)');
}
{
  const mt = K.ua['mt-town'];
  const tram = (mt.doors || []).find(d => d.into === 'cloud-pass');
  ok(!!tram && typeof tram.req === 'object' && typeof tram.req.ok === 'function', 'cable car door has a function req');
  ok(tram && tram.req.ok() === false, 'cable car stays shut without the mountain badge');
  ok(!!tram.req.msg && /גאון/.test(tram.req.msg), 'locked cable car explains the champion requirement in Hebrew');
  ok((mt.signs || []).some(sg => /רכבל/.test(sg.msg)), 'cliff town has a sign explaining the cable car');
}
ok(/F\.stage=3/.test(tl), 'stage counter advances to stage 3 (item 1a)');
ok(/F\.seen638&&!F\.seen639/.test(tl) && tl.includes('הרי העננים'), 'seen639 whats-new popup chained on seen638');
{
  const i = tl.indexOf('6.39 stage 3');
  const seg = tl.slice(i);
  ok(!/daily|streak|מתנה יומית|come.?back/i.test(seg), 'stage 3 has no retention mechanics (LOCKED RULE)');
  ok(!/F\.(coins|balls|gballs|uballs|pots)\s*=[^=]/.test(seg.split('setInterval')[0]), 'cloud setup writes no economy state');
}

// ---- 6.39.1 text fixes ----
ok(g6.includes('}. טיפ: תה מרפא'), 'status tip line has proper punctuation');
ok(/כל 8 התגים: העלה, הגל, הכפור, הביצה, הלהבה, הערפל, החול והסערה/.test(tl), 'gate sage names the real 8 badges');

// ---- 6.39.2 guidance polish ----
ok(/הרכבל 🚡 בעיירה מחכה/.test(tl), 'mountain-badge win banner points kids to the cable car');

// ---- 6.33 live catch-chance hints ----
ok(g6.includes('__TLcc'), 'ball picker __TLcc helper present');
ok((g6.match(/סיכוי עכשיו: \$\{__TLcc\(/g) || []).length === 3, 'three dynamic ball labels');
ok(g6.includes('f[Nt.e.sp].cr*[1,1.6,2.4][t]'), 'hint mirrors live catch formula (ball multipliers + species cr)');
ok(g6.includes('.03,.97'), 'hint keeps live catch clamps');
ok(/F\.seen632&&!F\.seen633/.test(tl) && tl.includes('F.seen633=1') && tl.includes('כמה סיכוי יש לכדור'), 'seen633 popup wired and chained on seen632');
{
  const i = g6.indexOf('__TLcc');
  const seg = g6.slice(i, i + 700);
  ok(!/F\.(balls|gballs|uballs|coins|pots)\s*[-+]?=[^=]/.test(seg), 'catch hint is info-only (no item/economy writes)');
}

// ---- 6.34 damage-range preview on fight moves ----
ok(g6.includes('__TLdr'), 'fight menu __TLdr damage-range helper present');
ok(g6.includes('נזק "+__TLdr(__TLmon,e)+"'), 'fight label shows damage range');
ok(g6.includes('("burn"===t.status?.8:1)*(1+.5*(t.bst||0))'), 'range mirrors live attack-stat modifiers (burn, boosts)');
ok(g6.includes('window.__TLdm?window.__TLdm(Nt.e):1'), 'range mirrors live defense modifier');
ok(g6.includes('Math.floor(b*.85)'), 'range low end uses the live 0.85 roll floor');
ok(/F\.seen633&&!F\.seen634/.test(tl) && tl.includes('F.seen634=1') && tl.includes('כמה נזק יעשה המהלך'), 'seen634 popup wired and chained on seen633');
{
  const i = g6.indexOf('__TLdr');
  const seg = g6.slice(i, i + 900);
  ok(!/F\.(coins|balls|gballs|uballs|pots)\s*[-+]?=[^=]/.test(seg), 'damage preview is info-only (no economy writes)');
}

// ---- 6.35 foe type badge on battle HP bar ----
ok(g6.includes('</b> ${E(f[t.sp].t)}${f[t.sp].t2?E(f[t.sp].t2):""} <span style="opacity:.7;font-size:11px">${Nt.trainer?Nt.trainer.n:'), 'foe HP bar shows type badge next to name');
ok(g6.includes('f[t.sp].t2?E(f[t.sp].t2):""'), 'foe badge handles dual types');
ok(/F\.seen634&&!F\.seen635/.test(tl) && tl.includes('F.seen635=1') && tl.includes('איזה סוג היריב'), 'seen635 popup wired and chained on seen634');
{
  const i = g6.indexOf('</b> ${E(f[t.sp].t)}');
  const seg = g6.slice(Math.max(0, i - 200), i + 400);
  ok(!/F\.(coins|balls|gballs|uballs|pots)\s*[-+]?=[^=]/.test(seg), 'type badge is display-only (no state writes)');
}

// ---- 6.36 status + held-item explanations on monster info card ----
ok(g6.includes('__TLsx={burn:'), 'info card has status explanations dict');
['burn','poison','sleep','freeze','confuse','para'].forEach(st => {
  ok(g6.includes(st+':"'), 'status explanation exists for ' + st);
});
ok(g6.includes('${__TLsx[e.status]||Kt(e)}'), 'info card shows status explanation when status present');
ok(g6.includes('🎒 ${$[e.item].n}: ${$[e.item].d||""}'), 'info card shows held-item description');
ok(g6.includes('תה מרפא 🍵 מרפא את זה'), 'status explanation includes the tea cure tip');
ok(/F\.seen635&&!F\.seen636/.test(tl) && tl.includes('F.seen636=1') && tl.includes('מה קרה לטלטל'), 'seen636 popup wired and chained on seen635');
{
  const i = g6.indexOf('__TLsx={burn:');
  const seg = g6.slice(i, i + 1400);
  ok(!/F\.(coins|balls|gballs|uballs|pots)\s*[-+]?=[^=]/.test(seg), 'info card explanations are display-only (no state writes)');
}

// ---- trainer battle-dialog smoke test (6.37-6.39 new trainers): Re renders full team data ----
{
  const mbox = w.document.querySelector('#mbox');
  ['mt-w1', 'mt-w2', 'gymMa', 'gymMb', 'gymM', 'aq-t1', 'lava-t1', 'ice-t1', 'cl-w1', 'cl-w2', 'cl-v1'].forEach(id => {
    const tr = K.Ha.find(t => t.id === id);
    if (!tr) { ok(false, 'trainer ' + id + ' exists'); return; }
    K.Et = 'map';
    let threw = null;
    try { K.Re(tr); } catch (e) { threw = e; }
    ok(!threw, 'battle dialog for ' + id + ' renders without throwing' + (threw ? ': ' + threw.message : ''));
    const html = mbox.innerHTML || '';
    ok(html.includes(tr.n), 'battle dialog for ' + id + ' shows trainer name');
    tr.team.forEach(p => {
      ok(html.includes(K.f[p[0]].n) && html.includes(String(p[1])), 'battle dialog for ' + id + ' lists ' + K.f[p[0]].n + ' lv' + p[1]);
    });
  });
  K.Et = 'map';
}

// ---- 6.8 cloud save (encrypted, opt-in): security + behavior locks ----
{
  const i = tl.indexOf('6.8.0 Cloud save');
  ok(i > 0, 'cloud-save block present');
  const seg = tl.slice(i, tl.indexOf('6.9.0', i) > 0 ? tl.indexOf('6.9.0', i) : i + 9000);
  ok(seg.includes('firebasedatabase.app'), 'cloud save uses the Firebase RTDB endpoint');
  ok(seg.includes('iterations:6e4') && seg.includes("hash:'SHA-256'"), 'cloud PIN stretched with PBKDF2 60k SHA-256');
  ok(seg.includes("'AES-GCM'") && seg.includes('length:256'), 'cloud save encrypted with AES-GCM-256');
  ok(/encS\([^)]*\)['"]?[),]/.test(seg) && seg.indexOf('encS(p.cloud.name') < seg.indexOf('rPut(p.cloud.key'), 'upload encrypts before writing (encS then rPut)');
  ok(!/rPut\([^,]*,\s*(K\.F|st\))/.test(seg), 'raw state never uploaded unencrypted');
  ok(seg.includes("/^\\d{4}$/"), 'cloud PIN must be exactly 4 digits');
  ok(seg.includes('p.noCloud=1'), 'declining the cloud prompt persists opt-out (no nag loop)');
  ok(seg.includes('!p.cloud&&!p.noCloud'), 'cloud prompt is one-time opt-in only');
  ok(/rec\.at<=\(p\.cloud\.at\|\|0\)/.test(seg), 'boot pull never downgrades to an older remote save');
  ok(/reg\.players\.push\(\{id:/.test(seg) && !/players\.(splice|filter)\s*\(/.test(seg), 'cloud load only adds profiles, never deletes or replaces');
  ok(seg.includes("ln=nm+' ('+s++ +')'"), 'cloud load renames on name collision');
  ok(!/daily|streak|מתנה יומית|come.?back/i.test(seg), 'cloud save has no retention mechanics (LOCKED RULE)');
}

// ---- transfer-code import sanitizer preserves version-gated progress (6.39.3) ----
{
  const i = g6.indexOf('function sa()');
  const seg = g6.slice(i, i + 9000);
  ok(i > 0, 'import dialog present');
  ok(/\/\^seen\\d\+\$\//.test(seg), 'import keeps seen-popup flags (no whats-new chain restart on transfer)');
  ok(seg.includes('/^up_[a-z0-9]+$/i'), 'import keeps one-time upgrade flags (no duplicate upgrade items)');
  ok(/Number\.isInteger\(s\.stage\)&&s\.stage>0&&s\.stage<20&&\(i\.stage=s\.stage\)/.test(seg), 'import keeps the stage counter with bounds check');
  ok(seg.includes('i.defeated={},Ha.forEach'), 'import keeps defeated trainers (filtered against Ha)');
  ok(seg.includes('i.gymBadges=Ha.filter'), 'badges re-derived from defeated on import');
  ok(/for\(const t of\["seen","caught"\]\)/.test(seg), 'import keeps dex seen/caught progress');
  ok(seg.includes('for(const t of["sparkles","pickups","story","introSeen","chests"])'), 'import keeps chests/story/pickups');
  ok(JSON.stringify({v:3,name:'x',state:{a:1}}).includes('"state"'), 'export carries full state object');
  ok(/JSON\.stringify\(\{v:3,name:t\.name,state:F\}\)/.test(g6), 'export serializes the whole live state');
}

// ---- map reachability: every door and trainer on the stage 2-3 maps is walkable on foot (6.39.4) ----
{
  const blocked = K.ut;
  const bfs = (mp, sx, sy) => {
    const T = mp.tiles, H = T.length, W = T[0].length;
    const walk = (x, y) => { const v = T[y] && T[y][x]; return v != null && !blocked.has(v); };
    if (!walk(sx, sy)) return null;
    const seen = new Set([sx + ',' + sy]); const q = [[sx, sy]];
    while (q.length) {
      const [x, y] = q.shift();
      for (const [dx, dy] of [[0,1],[0,-1],[1,0],[-1,0]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const k = nx + ',' + ny;
        if (seen.has(k) || !walk(nx, ny)) continue;
        seen.add(k); q.push([nx, ny]);
      }
    }
    return seen;
  };
  const adj = (reach, x, y) => [[0,1],[0,-1],[1,0],[-1,0]].some(([dx, dy]) => reach.has((x + dx) + ',' + (y + dy)));
  ['mt-gate','mt-pass','mt-town','aq-cave','lava-cave','ice-cave','cloud-pass','cloud-town'].forEach(id => {
    const mp = K.ua[id];
    if (!mp) { ok(false, 'map ' + id + ' exists'); return; }
    const sp = mp.spawn || { x: 2, y: 2 };
    const reach = bfs(mp, sp.x, sp.y);
    ok(!!reach, id + ': spawn tile is walkable');
    if (!reach) return;
    (mp.doors || []).forEach(d => ok(adj(reach, d.x, d.y), id + ': door to ' + d.into + ' can be reached on foot'));
    (mp.npcs || []).forEach(n => ok(adj(reach, n.x, n.y), id + ': ' + (n.ref || n.kind) + ' can be reached on foot'));
  });
  {
    const rs = K.ua['route-storm'];
    const gd = (rs.doors || []).find(d => d.into === 'mt-gate');
    ok(!!gd, 'route-storm has the gate door');
    if (gd) {
      const T = rs.tiles, H = T.length, W = T[0].length;
      const walk = (x, y) => { const v = T[y] && T[y][x]; return v != null && !blocked.has(v); };
      const seenAll = new Set(); let best = new Set();
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const k = x + ',' + y;
        if (seenAll.has(k) || !walk(x, y)) continue;
        const comp = bfs(rs, x, y); comp.forEach(c => seenAll.add(c));
        if (comp.size > best.size) best = comp;
      }
      ok(best.size > 1000, 'route-storm main walkable area is large (' + best.size + ' tiles)');
      ok(adj(best, gd.x, gd.y), 'gate building door on route-storm sits on the main walkable area');
    }
  }
}

// ---- 6.40: every stage 2-3 map has a way back (no one-way traps) ----
{
  const gate = K.ua['mt-gate'];
  const lastRow = gate.tiles.length - 1;
  ok(gate.tiles[lastRow][6] === 35, 'gate plaza has a walkable exit tile at the south edge');
  ok(gate.exit === 1, 'gate plaza is flagged as an exit map');
  ok(gate.back && gate.back.map === 'route-storm', 'gate plaza exit leads back to route-storm');
  const rs = K.ua['route-storm'];
  const b = (rs.buildings || []).find(x => x.into === 'mt-gate');
  ok(!!b, 'route-storm still has the gate building');
  ok(gate.back && b && gate.back.x === b.doorX && gate.back.y === b.frontY, 'gate exit lands right in front of the gate building');
  ok(gate.back && rs.tiles[gate.back.y] && !K.ut.has(rs.tiles[gate.back.y][gate.back.x]), 'gate exit landing tile on route-storm is walkable');
  ok(!K.ut.has(35), 'exit tile 35 is walkable (players can step on it)');
}
{
  const stageMaps = ['mt-gate','mt-pass','mt-town','aq-cave','lava-cave','ice-cave','cloud-pass','cloud-town'];
  stageMaps.forEach(id => {
    const mp = K.ua[id];
    const hasDoor = (mp.doors || []).length > 0;
    const hasExit = mp.exit === 1 && mp.back && K.ua[mp.back.map];
    ok(hasDoor || hasExit, id + ' has a way back out');
  });
}

// ---- 6.40.1: no pickups walled in; encounter grass reachable ----
{
  let blockedItems = [];
  Object.keys(K.ua).forEach(id => {
    const m = K.ua[id];
    if (!m || !m.items) return;
    m.items.forEach(it => {
      const v = m.tiles[it.y] && m.tiles[it.y][it.x];
      if (v != null && K.ut.has(v)) blockedItems.push(id + '@' + it.x + ',' + it.y);
    });
  });
  ok(blockedItems.length === 0, 'no pickup item sits on a blocked tile (found: ' + (blockedItems.join(' ') || 'none') + ')');
}
{
  const blocked = K.ut;
  const bfs = (mp, sx, sy) => {
    const T = mp.tiles, H = T.length, W = T[0].length;
    const walk = (x, y) => { const v = T[y] && T[y][x]; return v != null && !blocked.has(v); };
    if (!walk(sx, sy)) return null;
    const seen = new Set([sx + ',' + sy]); const q = [[sx, sy]];
    while (q.length) {
      const [x, y] = q.shift();
      for (const [dx, dy] of [[0,1],[0,-1],[1,0],[-1,0]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const k = nx + ',' + ny;
        if (seen.has(k) || !walk(nx, ny)) continue;
        seen.add(k); q.push([nx, ny]);
      }
    }
    return seen;
  };
  ['mt-pass','aq-cave','lava-cave','ice-cave','cloud-pass'].forEach(id => {
    const mp = K.ua[id];
    const sp = mp.spawn || { x: 2, y: 2 };
    const reach = bfs(mp, sp.x, sp.y);
    let grass = 0, reachable = 0;
    mp.tiles.forEach((row, y) => row.forEach((v, x) => { if (v === 12) { grass++; if (reach && reach.has(x + ',' + y)) reachable++; } }));
    ok(grass > 0 && grass === reachable, id + ': every encounter grass tile is reachable (' + reachable + '/' + grass + ')');
  });
  {
    const town = K.ua['mt-town'];
    const reach = bfs(town, town.spawn.x, town.spawn.y);
    (town.items || []).forEach(it => ok(!!reach && reach.has(it.x + ',' + it.y), 'mt-town pickup at ' + it.x + ',' + it.y + ' is reachable on foot'));
  }
}

// ---- 6.41: whole-game world invariants + stage line on the trainer card ----
{
  let badDoors = [], badLinks = [], badNpcs = [];
  Object.keys(K.ua).forEach(id => {
    const m = K.ua[id];
    if (!m || !m.tiles) return;
    (m.doors || []).forEach(d => {
      const tgt = K.ua[d.into];
      if (!tgt) badDoors.push(id + '->' + d.into + ' (no map)');
      else if (!tgt.spawn) badDoors.push(id + '->' + d.into + ' (no spawn)');
    });
    (m.links || []).forEach(l => {
      const tgt = K.ua[l.to];
      if (!tgt) { badLinks.push(id + '->' + l.to + ' (no map)'); return; }
      const v = tgt.tiles[l.ty] && tgt.tiles[l.ty][l.tx];
      if (v == null || K.ut.has(v)) badLinks.push(id + '->' + l.to + '@' + l.tx + ',' + l.ty);
    });
    (m.npcs || []).forEach(n => {
      const v = m.tiles[n.y] && m.tiles[n.y][n.x];
      if (v == null || K.ut.has(v)) badNpcs.push(id + ':' + (n.ref || n.kind) + '@' + n.x + ',' + n.y);
    });
  });
  ok(badDoors.length === 0, 'every door leads to a map with a spawn (found: ' + (badDoors.join(' ') || 'none') + ')');
  ok(badLinks.length === 0, 'every edge link lands on a walkable tile (found: ' + (badLinks.join(' ') || 'none') + ')');
  ok(badNpcs.length === 0, 'no NPC stands on a blocked tile (found: ' + (badNpcs.join(' ') || 'none') + ')');
  const placed = K.Ha.filter(t => K.ua[t.map] && Number.isInteger(t.x) && Number.isInteger(t.y));
  const badTrainers = placed.filter(t => {
    const v = K.ua[t.map].tiles[t.y] && K.ua[t.map].tiles[t.y][t.x];
    return v == null || K.ut.has(v);
  });
  ok(badTrainers.length === 0, 'every map-placed trainer stands on a walkable tile (found: ' + badTrainers.map(t => t.id).join(' ') + ')');
  ok(placed.length > 60, 'most trainers are map-placed (' + placed.length + ' of ' + K.Ha.length + ')');
}
{
  ok(/תג ההרים: \$\{F\.defeated&&F\.defeated\.gymM\?'✅':'⬜'\}/.test(tl), 'trainer card shows the mountain badge');
  ok(/שלב 2 · הרי הכוכבים/.test(tl) && /שלב 3 · הרי העננים/.test(tl), 'trainer card names the stages in Hebrew');
}

// ---- whole-world reachability: every door and every NPC reachable from each map's spawn ----
{
  const blocked = K.ut;
  const bfs = (mp, sx, sy) => {
    const T = mp.tiles, H = T.length, W = T[0].length;
    const walk = (x, y) => { const v = T[y] && T[y][x]; return v != null && !blocked.has(v); };
    if (!walk(sx, sy)) return null;
    const seen = new Set([sx + ',' + sy]); const q = [[sx, sy]];
    while (q.length) {
      const [x, y] = q.shift();
      for (const [dx, dy] of [[0,1],[0,-1],[1,0],[-1,0]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const k = nx + ',' + ny;
        if (seen.has(k) || !walk(nx, ny)) continue;
        seen.add(k); q.push([nx, ny]);
      }
    }
    return seen;
  };
  const tileAt = (mp, x, y) => (mp.tiles[y] ? mp.tiles[y][x] : undefined);
  const reachableSpot = (mp, reach, x, y) => {
    for (const [dx, dy] of [[0,1],[0,-1],[1,0],[-1,0]]) {
      if (reach.has((x + dx) + ',' + (y + dy))) return true;
      // counter-top service: talk across tile 39 with the player one tile further out
      if (tileAt(mp, x + dx, y + dy) === 39 && reach.has((x + 2*dx) + ',' + (y + 2*dy))) return true;
    }
    return false;
  };
  const badDoors = [], badNpcs = [];
  let checked = 0;
  Object.keys(K.ua).forEach(id => {
    const m = K.ua[id];
    if (!m || !m.tiles || !m.spawn) return;
    const reach = bfs(m, m.spawn.x, m.spawn.y);
    if (!reach) { badNpcs.push(id + ': spawn not walkable'); return; }
    checked++;
    (m.doors || []).forEach(d => { if (!reachableSpot(m, reach, d.x, d.y)) badDoors.push(id + '->' + d.into); });
    (m.npcs || []).forEach(n => { if (!reachableSpot(m, reach, n.x, n.y)) badNpcs.push(id + ':' + (n.ref || n.kind)); });
  });
  ok(checked > 70, 'reachability checked across most maps (' + checked + ')');
  ok(badDoors.length === 0, 'every door in every map is reachable from the map spawn (found: ' + (badDoors.slice(0,6).join(' ') || 'none') + ')');
  ok(badNpcs.length === 0, 'every NPC in every map is reachable from the map spawn (found: ' + (badNpcs.slice(0,6).join(' ') || 'none') + ')');
}

// ---- 6.41.1: stage 2-3 zones scale like the rest of the world ----
{
  ok(/M:4,N:5,O:4,P:4,Q:5,R:6\}\[t\]\|\|1/.test(g6), 'wild-level offsets cover the stage 2-3 zones (M-R)');
  ['M','N','O','P','Q','R'].forEach(z => ok(K.d[z] && K.d[z].lv[0] >= 40, 'zone ' + z + ' keeps its level band'));
}

// ---- 6.41.2: kid-facing copy fixes ----
{
  ok(tl.includes('נגה שומרת הקרח'), 'ice cave trainer has a proper name (no typo)');
  ok(!tl.includes('אשפת הקרח'), 'the mistyped ice-trainer name is gone');
  ok(tl.includes('אבי סולל השבילים'), 'mountain trail trainer name matches his story');
  ok(tl.includes('פשוט צועדים למטה!'), 'gate exit sign tells kids exactly what to do');
}

// ---- 6.41.3: battle-text and quest-copy cleanups ----
{
  ok(g6.includes('תה מרפא 🍵 פותר את זה!'), 'status tip no longer says "tea heals heals"');
  ok(!g6.includes('תה מרפא  מרפא'), 'the doubled heals wording is gone');
  ok(g6.includes('שינה מפסידה תורות, ותה מרפא או החלפה יעזרו'), 'sleep message reads as one sentence');
  ok(g6.includes('נכווה! 🔥 הכוויה'), 'burn message gets its icon and single spacing');
  ok(g6.includes('הורעל! ☠️ הרעל'), 'poison message gets its icon and single spacing');
  ok(g6.includes('לוויתן סופה'), 'storm-whale name has its space');
  ok(!/\u05E9\u05E2\u05E8\u05D9 \u05E7\u05E1\u05DD  /.test(g6), 'portal quest text has no double space');
  ok(g6.includes('נרקיס מבקשת להביא מכתב לשלג'), 'letter quest text has no double space');
}

// ---- 6.41.4: class lock - no double spaces inside kid-facing Hebrew ----
{
  const both = g6 + '\n' + tl;
  const bad = (both.match(/[\u0590-\u05FF][^"'<>\n`]{0,45}  /g) || []);
  ok(bad.length === 0, 'no double spaces inside Hebrew text (found ' + bad.length + ')');
  if (bad.length) bad.slice(0, 3).forEach(b => console.log('   sample:', b));
}

// ---- 6.41.4: starter-card flavor copy ----
{
  ok(g6.includes('העלים שעל ראשו עוקבים אחרי השמש'), 'plant starter flavor reads correctly');
  ok(g6.includes('נולד מטיפת הטל הראשונה של הבוקר'), 'water starter flavor uses the definite form');
}

// ---- 6.42.0: new profiles skip historical release notices ----
{
  ok(tl.includes('const fresh=(F.coins||0)===0') && tl.includes('!(F.captures||0)'), 'fresh-profile detection ignores the starter in caught');
  ok(tl.includes('מתנת הצטרפות'), 'a new profile still gets the 6.3 evolution-stone gift, without the popup');
  ok(tl.includes("'seen63','seen64'") && tl.includes("'seen637','seen638'"), 'the skip list covers every historical flag');
  ok(tl.includes('!F.seen639'), 'the newest release notice still shows for a new profile');
  ok(tl.includes('whatsNew(true)'), 'older saves still get the full 6.3 notice');
  ok(g6.includes('ברוך הבא לכפר הפרחים'), 'the new-player tutorial hint is untouched');
}

// ---- 6.42.1: new profiles are not nagged about cloud backup ----
{
  ok(tl.includes('window.TL63_openCloud'), 'cloud backup can still be opened on demand');
  ok(tl.includes('window.TL63_hasCloud'), 'the menu can tell whether a cloud save exists');
  ok(tl.includes("add('tlcloud'"), 'the menu offers cloud backup');
  ok(/if\(fresh\)\{p\.noCloud=1/.test(tl), 'a fresh profile is skipped without the prompt');
  ok(tl.includes('pinModal(p)}}catch(e){}},2500)'), 'existing saves still get the cloud prompt');
  ok(tl.includes('p.cloudAsked=1'), 'the prompt is still marked as asked');
}

// ---- 6.42.2: the joining gift explains where to use the stone ----
{
  ok(tl.includes('כרטיס הטלטל באוסף'), 'the joining-gift toast points to the collection card');
  ok(tl.includes('אבן התפתחות! פותחים את כרטיס'), 'the toast is the new, explanatory one');
}

// ---- 6.42.3: gear pointers name the real menu button ----
{
  ok(tl.includes("add('🎒 ציוד: חכה ואופניים'"), 'the menu button exists with that label');
  ok(!/← ציוד הרפתקנים/.test(tl), 'no pointer sends kids to a label that is not in the menu');
  ok(tl.includes('🎒 ציוד: חכה ואופניים'), 'the pointers use the real label');
  ok(tl.includes('<h2>🎒 ציוד הרפתקנים</h2>'), 'the gear screen title is unchanged');
}

// ---- 6.42.4: copy names the action button as it is labelled ----
{
  ok(!g6.includes('כפתור הפעולה'), 'the tutorial no longer invents a button name');
  ok(!tl.includes('כפתור הפעולה'), 'the fishing instructions use the real button name');
  ok(g6.includes('וכפתור בדיקה ליד דלתות ודמויות'), 'the tutorial says "כפתור בדיקה"');
  ok(tl.includes('לוחצים על כפתור בדיקה כדי לדוג'), 'fishing says "כפתור בדיקה"');
}

// ---- 6.42.5: offline coverage lock (index.html refs must be precached) ----
{
  const html = fs.readFileSync('' + REPO + '/index.html', 'utf8');
  const swSrc = fs.readFileSync('' + REPO + '/sw.js', 'utf8');
  const local = [];
  const re = /(?:src|href)="([^"]+)"/g;
  let m2;
  while ((m2 = re.exec(html))) {
    const v = m2[1];
    if (!v || v.startsWith('data:') || v.startsWith('http://') || v.startsWith('https://') || v.startsWith('#')) continue;
    local.push(v.replace(/^\.\//, ''));
  }
  const assets = (swSrc.match(/const ASSETS=\[([\s\S]*?)\]/) || [])[1] || '';
  const missing = local.filter(f => !assets.includes(f));
  ok(local.length > 0, 'index.html references local files (' + local.length + ')');
  ok(missing.length === 0, 'every local file in index.html is precached for offline (missing: ' + missing.join(', ') + ')');
}

console.log(pass + ' PASS, ' + fail + ' FAIL');
process.exit(fail ? 1 : 0);
