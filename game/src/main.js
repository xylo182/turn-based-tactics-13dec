// Emberfall Banner — game state, input, enemy phase sequencing, synthesized sound,
// and the deterministic screenshot poses (?shot=title|battle|intent|victory).
import { W, H, COLS, ROWS, TILE, BX, BY, CLASSES, HEROES } from './config.js';
import { MAPS } from './maps.js';
import { key, dist, makeUnit, unitAt, moveRange, pathTo, attackTiles, canHit, forecast, resolveAttack, planIntents, bestEnemyAction, terrainAt } from './rules.js';
import { drawBattle, drawTitle, drawEnd } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);

// Seeded RNG so screenshot poses and replays are deterministic.
let seed = Number(params.get('seed') || 7) >>> 0;
function rng() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }

// ---- tiny synthesized sound (no audio files) ----
let audio = null;
function tone(freq, dur, type = 'sine', gain = 0.08, slide = 0) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = freq;
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), audio.currentTime + dur);
    g.gain.setValueAtTime(gain, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
    o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + dur);
  } catch (e) { /* sound is optional */ }
}
const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.05),
  move: () => tone(330, 0.12, 'triangle', 0.05, 120),
  hit: () => { tone(180, 0.16, 'square', 0.07, -90); tone(90, 0.2, 'sine', 0.1, -30); },
  crit: () => { tone(880, 0.2, 'square', 0.07, -420); tone(1320, 0.24, 'triangle', 0.06); },
  miss: () => tone(520, 0.14, 'sine', 0.05, -260),
  heal: () => { tone(523, 0.18, 'sine', 0.06); setTimeout(() => tone(784, 0.22, 'sine', 0.06), 90); },
  fall: () => tone(220, 0.4, 'sawtooth', 0.06, -160),
  turn: () => tone(440, 0.12, 'triangle', 0.06),
  win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.07), i * 130)),
};

const state = {
  screen: 'title', phase: 'player', mapIndex: 0, map: MAPS[0], units: [],
  round: 1, selected: null, hover: null, hoverUnit: null,
  moveTiles: null, movePrev: null, attackTiles: null,
  forecast: null, forecastTarget: null,
  log: [], particles: [], floaters: [], banner: null,
  stats: { battlesWon: 0, rounds: 0, kills: 0, damage: 0, healing: 0 },
  queue: [], busyUntil: 0,
};

function logLine(s) { state.log.push(s); if (state.log.length > 40) state.log.shift(); }
function floater(unit, text, color, size = 20) {
  state.floaters.push({ x: BX + unit.x * TILE + TILE / 2, y: BY + unit.y * TILE + 6, text, color, size, life: 1.4 });
}
function burst(unit, color, n = 16) {
  const cx = BX + unit.x * TILE + TILE / 2, cy = BY + unit.y * TILE + TILE / 2;
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, v = 40 + rng() * 130;
    state.particles.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, r: 2 + rng() * 3, color, life: 0.7 + rng() * 0.5 });
  }
}
function showBanner(title, sub) { state.banner = { title, sub, life: 2.2 }; }

function startBattle(index, keepHeroHp = null) {
  state.mapIndex = index;
  state.map = MAPS[index];
  state.round = 1;
  state.phase = 'player';
  state.selected = null; state.moveTiles = null; state.attackTiles = null;
  state.forecast = null; state.forecastTarget = null; state.queue = [];
  state.units = [];
  HEROES.forEach((h, i) => {
    const [x, y] = state.map.heroes[i];
    const u = makeUnit(h.cls, h.name, x, y, 'hero');
    if (keepHeroHp && keepHeroHp[i] > 0) u.hp = Math.min(u.maxHp, keepHeroHp[i] + 8); // rest between battles
    state.units.push(u);
  });
  for (const e of state.map.enemies) state.units.push(makeUnit(e.cls, e.name, e.x, e.y, 'enemy'));
  state.log = [state.map.name, state.map.objective + '.'];
  planIntents(state);
  showBanner(state.map.name, state.map.objective);
}

function startCampaign() {
  state.stats = { battlesWon: 0, rounds: 0, kills: 0, damage: 0, healing: 0 };
  state.screen = 'battle';
  startBattle(0);
}

function clearSelection() {
  state.selected = null; state.moveTiles = null; state.attackTiles = null;
  state.forecast = null; state.forecastTarget = null;
}

function select(unit) {
  state.selected = unit;
  const range = moveRange(state, unit);
  state.moveTiles = unit.moved ? new Map([[key(unit.x, unit.y), { x: unit.x, y: unit.y }]]) : range.tiles;
  state.movePrev = range.prev;
  refreshAttackTiles();
  sfx.select();
}

function refreshAttackTiles() {
  const u = state.selected;
  if (!u) { state.attackTiles = null; return; }
  const tiles = new Map();
  for (const t of state.moveTiles.values()) {
    for (const at of attackTiles(state, u, t.x, t.y)) {
      const occ = unitAt(state, at.x, at.y);
      const healable = CLASSES[u.cls].heals && occ && occ.side === 'hero' && occ !== u && occ.hp < occ.maxHp;
      if ((occ && occ.side === 'enemy') || healable) tiles.set(key(at.x, at.y), at);
    }
  }
  state.attackTiles = [...tiles.values()];
}

function applyEvents(events, attacker) {
  for (const ev of events) {
    if (ev.type === 'miss') { floater(ev.unit, 'MISS', '#cfd8dc', 18); sfx.miss(); logLine(ev.unit.name + ' dodges the blow!'); }
    if (ev.type === 'hit' || ev.type === 'crit') {
      const dmg = Number(ev.text.replace(/[^0-9]/g, ''));
      floater(ev.unit, ev.text, ev.type === 'crit' ? '#ffd54f' : '#ff8a75', ev.type === 'crit' ? 26 : 20);
      burst(ev.unit, ev.type === 'crit' ? '#ffd54f' : '#e0643c', ev.type === 'crit' ? 26 : 15);
      if (attacker && attacker.side === 'hero' && ev.unit.side === 'enemy') state.stats.damage += dmg;
      ev.type === 'crit' ? sfx.crit() : sfx.hit();
      logLine(attacker.name + ' hits ' + ev.unit.name + ' for ' + dmg + (ev.type === 'crit' ? ' — CRITICAL!' : '.'));
    }
    if (ev.type === 'fall') {
      floater(ev.unit, 'FALLEN', '#ffffff', 22);
      burst(ev.unit, '#b0a090', 30); sfx.fall();
      logLine(ev.text);
      if (ev.unit.side === 'enemy') state.stats.kills++;
    }
  }
}

function checkEnd() {
  const heroes = state.units.filter(u => u.side === 'hero' && u.hp > 0);
  const foes = state.units.filter(u => u.side === 'enemy' && u.hp > 0);
  if (!heroes.length) { state.phase = 'lost'; state.screen = 'end'; return true; }
  if (!foes.length) {
    state.stats.battlesWon++;
    if (state.mapIndex >= MAPS.length - 1) {
      state.phase = 'won'; state.screen = 'end'; sfx.win();
    } else {
      const hp = HEROES.map((h, i) => state.units[i].hp);
      showBanner('Victory!', 'The banner advances… heroes rest (+8 HP)');
      sfx.win();
      setTimeout(() => { if (state.screen === 'battle') startBattle(state.mapIndex + 1, hp); }, 1600);
      state.phase = 'interlude';
    }
    return true;
  }
  return false;
}

function finishHero(unit) {
  unit.acted = true;
  clearSelection();
  if (checkEnd()) return;
  const ready = state.units.filter(u => u.side === 'hero' && u.hp > 0 && !u.acted);
  if (!ready.length) { endTurn(); return; }
  select(ready[0]); // flow straight to the next hero so a turn never stalls
}

function heroAttack(attacker, defender) {
  const events = resolveAttack(state, attacker, defender, rng);
  applyEvents(events, attacker);
  finishHero(attacker);
}

function heroHeal(cleric, ally) {
  const amount = Math.min(CLASSES[cleric.cls].heals, ally.maxHp - ally.hp);
  ally.hp += amount;
  state.stats.healing += amount;
  floater(ally, '+' + amount, '#a8e6a1', 22);
  burst(ally, '#a8e6a1', 18); sfx.heal();
  logLine(cleric.name + ' mends ' + ally.name + ' for ' + amount + '.');
  finishHero(cleric);
}

function endTurn() {
  if (state.phase !== 'player') return;
  clearSelection();
  state.phase = 'enemy';
  showBanner('Enemy Phase', 'The Ashen Host moves');
  sfx.turn();
  const foes = state.units.filter(u => u.side === 'enemy' && u.hp > 0)
    .sort((a, b) => CLASSES[b.cls].spd - CLASSES[a.cls].spd);
  state.queue = foes.map(e => () => enemyAct(e));
  state.queue.push(() => startPlayerPhase());
  state.busyUntil = performance.now() + 700;
}

function enemyAct(e) {
  if (e.hp <= 0 || state.phase !== 'enemy') return;
  const plan = bestEnemyAction(state, e);
  if (!plan) return;
  if (plan.x !== e.x || plan.y !== e.y) {
    e.x = plan.x; e.y = plan.y; sfx.move();
  }
  if (plan.target && plan.target.hp > 0 && canHit(state, e, plan.target)) {
    applyEvents(resolveAttack(state, e, plan.target, rng), e);
  }
  checkEnd();
}

function startPlayerPhase() {
  if (state.screen !== 'battle' || state.phase === 'won' || state.phase === 'lost') return;
  state.round++;
  state.stats.rounds++;
  state.phase = 'player';
  for (const u of state.units) {
    u.acted = false; u.moved = false;
    if (u.hp > 0) {
      const heal = terrainAt(state, u.x, u.y).heal;
      if (heal && u.hp < u.maxHp) {
        u.hp = Math.min(u.maxHp, u.hp + heal);
        floater(u, '+' + heal + ' keep', '#a8e6a1', 15);
      }
    }
  }
  planIntents(state);
  showBanner('Round ' + state.round + ' — Your Move', 'Dashed arrows show each foe\'s intent');
  sfx.turn();
  logLine('— Round ' + state.round + ' —');
}

// ---- input ----
function tileAt(mx, my) {
  const x = Math.floor((mx - BX) / TILE), y = Math.floor((my - BY) / TILE);
  return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
}
function canvasPos(ev) {
  const r = canvas.getBoundingClientRect();
  return { x: (ev.clientX - r.left) * W / r.width, y: (ev.clientY - r.top) * H / r.height };
}

canvas.addEventListener('mousemove', ev => {
  const p = canvasPos(ev);
  state.hover = tileAt(p.x, p.y);
  state.hoverUnit = state.hover ? unitAt(state, state.hover.x, state.hover.y) : null;
  // Live forecast while hovering a strikeable foe.
  state.forecast = null; state.forecastTarget = null;
  if (state.screen === 'battle' && state.phase === 'player' && state.selected && state.hoverUnit
      && state.hoverUnit.side === 'enemy' && canReachToStrike(state.selected, state.hoverUnit)) {
    state.forecast = forecast(state, state.selected, state.hoverUnit);
    state.forecastTarget = state.hoverUnit;
  }
});

// Can the selected hero strike this foe from some tile it can still reach?
function strikeTile(unit, foe) {
  for (const t of state.moveTiles.values()) if (canHit(state, unit, foe, t.x, t.y)) return t;
  return null;
}
function canReachToStrike(unit, foe) { return !!strikeTile(unit, foe); }

canvas.addEventListener('click', ev => {
  const p = canvasPos(ev);
  if (state.screen === 'title') { startCampaign(); return; }
  if (state.screen === 'end') { state.screen = 'title'; return; }
  if (state.phase !== 'player') return;
  // End Turn button
  const px = BX + COLS * TILE + 18, pw = W - px - 16;
  if (p.x > px + 14 && p.x < px + pw - 14 && p.y > BY + ROWS * TILE - 64 && p.y < BY + ROWS * TILE - 16 && !state.forecast) {
    endTurn(); return;
  }
  const tile = tileAt(p.x, p.y);
  if (!tile) return;
  const clicked = unitAt(state, tile.x, tile.y);
  const sel = state.selected;
  if (sel && clicked && clicked.side === 'enemy') {
    const from = strikeTile(sel, clicked);
    if (from) {
      if (from.x !== sel.x || from.y !== sel.y) { sel.x = from.x; sel.y = from.y; sel.moved = true; sfx.move(); }
      heroAttack(sel, clicked);
      return;
    }
  }
  if (sel && clicked && clicked.side === 'hero' && clicked !== sel && CLASSES[sel.cls].heals && clicked.hp < clicked.maxHp) {
    const from = [...state.moveTiles.values()].find(t => {
      const d = Math.abs(clicked.x - t.x) + Math.abs(clicked.y - t.y);
      return d >= 1 && d <= 2;
    });
    if (from) {
      if (from.x !== sel.x || from.y !== sel.y) { sel.x = from.x; sel.y = from.y; sel.moved = true; }
      heroHeal(sel, clicked);
      return;
    }
  }
  if (clicked && clicked.side === 'hero' && !clicked.acted) { select(clicked); return; }
  if (sel && state.moveTiles && state.moveTiles.has(key(tile.x, tile.y)) && !clicked) {
    sel.x = tile.x; sel.y = tile.y; sel.moved = true; sfx.move();
    logLine(sel.name + ' advances to ' + terrainAt(state, tile.x, tile.y).name + '.');
    select(sel); // stay selected: strike, heal, or click self to wait
    state.moveTiles = new Map([[key(sel.x, sel.y), { x: sel.x, y: sel.y }]]);
    refreshAttackTiles();
    return;
  }
  if (sel && clicked === sel) { logLine(sel.name + ' holds position.'); finishHero(sel); return; }
  clearSelection();
});

window.addEventListener('keydown', ev => {
  if (state.screen === 'title' && (ev.key === 'Enter' || ev.key === ' ')) { startCampaign(); return; }
  if (state.screen !== 'battle' || state.phase !== 'player') return;
  if (ev.key === 'e' || ev.key === 'E') endTurn();
  if (ev.key === 'Escape') clearSelection();
  if (ev.key === 'Tab') {
    ev.preventDefault();
    const ready = state.units.filter(u => u.side === 'hero' && u.hp > 0 && !u.acted);
    if (ready.length) select(ready[(ready.indexOf(state.selected) + 1) % ready.length]);
  }
});

// ---- deterministic screenshot poses ----
function poseBattle() {
  state.screen = 'battle';
  startBattle(1);
  // A mid-battle moment: heroes advanced, some wounds, archer selected with forecast.
  const [knight, lancer, archer, mage, cleric] = state.units;
  Object.assign(knight, { x: 6, y: 4, hp: 19 });
  Object.assign(lancer, { x: 7, y: 5, hp: 22 });
  Object.assign(archer, { x: 5, y: 5, hp: 14 });
  Object.assign(mage, { x: 5, y: 6, hp: 17 });
  Object.assign(cleric, { x: 4, y: 6, hp: 16 });
  const foes = state.units.filter(u => u.side === 'enemy');
  foes[0].hp = 17; foes[3].hp = 11;
  state.round = 3;
  state.log = ['II. Hills of the Fallen Bell', 'Ser Aldric hits Soot Brute for 5.', 'Dusk Bowman hits Wren for 4.', 'Sister Alba mends Ser Aldric for 7.', '— Round 3 —'];
  planIntents(state);
  select(archer);
  const target = foes[3];
  state.hover = { x: target.x, y: target.y };
  state.hoverUnit = target;
  state.forecast = forecast(state, archer, target);
  state.forecastTarget = target;
  state.banner = null;
}
function poseIntent() {
  state.screen = 'battle';
  startBattle(0);
  const [knight, lancer, archer, mage, cleric] = state.units;
  Object.assign(knight, { x: 6, y: 4, hp: 21 });
  Object.assign(lancer, { x: 7, y: 4, hp: 18 });
  Object.assign(archer, { x: 5, y: 5, hp: 18 });
  Object.assign(mage, { x: 6, y: 6, hp: 13 });
  Object.assign(cleric, { x: 5, y: 7, hp: 19 });
  state.round = 2;
  state.log = ['I. The Cinderwood Crossing', 'Mira hits Ash Raider for 7 — CRITICAL!', 'Gloom Hexer hits Old Cinder for 4.', '— Round 2 —'];
  planIntents(state);
  select(knight);
  state.banner = null;
}
function poseVictory() {
  state.screen = 'battle';
  startBattle(2);
  const [knight, lancer, archer, mage, cleric] = state.units;
  Object.assign(knight, { x: 6, y: 2, hp: 15 });
  Object.assign(lancer, { x: 7, y: 3, hp: 12 });
  Object.assign(archer, { x: 5, y: 4, hp: 9 });
  Object.assign(mage, { x: 6, y: 4, hp: 11 });
  Object.assign(cleric, { x: 5, y: 5, hp: 14 });
  for (const e of state.units.filter(u => u.side === 'enemy')) e.hp = 0;
  state.stats = { battlesWon: 3, rounds: 14, kills: 18, damage: 214, healing: 46 };
  state.log = ['III. The Emberfall Gate', 'Ser Aldric hits Warlord Vess for 9 — CRITICAL!', 'Warlord Vess falls!'];
  state.phase = 'won'; state.screen = 'end'; state.banner = null;
}

const shot = params.get('shot');
if (shot === 'battle') poseBattle();
else if (shot === 'intent') poseIntent();
else if (shot === 'victory') poseVictory();
else if (shot === 'title') state.screen = 'title';

// ---- main loop ----
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  for (const u of state.units) u.flash = Math.max(0, u.flash - dt * 3);
  state.particles = state.particles.filter(p => (p.life -= dt) > 0);
  for (const p of state.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; }
  state.floaters = state.floaters.filter(f => (f.life -= dt) > 0);
  for (const f of state.floaters) f.y -= 34 * dt;
  if (state.banner && (state.banner.life -= dt) <= 0) state.banner = null;
  if (state.queue.length && now >= state.busyUntil) {
    const step = state.queue.shift();
    step();
    state.busyUntil = now + 650;
  }
  if (state.screen === 'title') drawTitle(ctx, now);
  else if (state.screen === 'end') drawEnd(ctx, state, now);
  else drawBattle(ctx, state, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
