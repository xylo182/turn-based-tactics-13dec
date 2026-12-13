// Battle rules: movement ranges over terrain, attack forecasts, combat resolution,
// enemy intents and the enemy AI. Pure logic over the state object — no drawing here.
import { COLS, ROWS, TERRAIN, CLASSES } from './config.js';

export const key = (x, y) => x + ',' + y;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const terrainAt = (state, x, y) => TERRAIN[state.map.grid[y][x]];

export function makeUnit(cls, name, x, y, side) {
  const c = CLASSES[cls];
  return { cls, name, x, y, side, hp: c.hp, maxHp: c.hp, acted: false, moved: false, flash: 0, intent: null };
}

export function unitAt(state, x, y) {
  return state.units.find(u => u.hp > 0 && u.x === x && u.y === y) || null;
}

// Dijkstra over terrain costs; enemies block, allies can be passed but not stopped on.
export function moveRange(state, unit) {
  const mov = CLASSES[unit.cls].mov;
  const cost = new Map([[key(unit.x, unit.y), 0]]);
  const prev = new Map();
  const queue = [[0, unit.x, unit.y]];
  while (queue.length) {
    queue.sort((a, b) => a[0] - b[0]);
    const [c, x, y] = queue.shift();
    if (c > cost.get(key(x, y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      const step = terrainAt(state, nx, ny).cost;
      if (!isFinite(step)) continue;
      const occ = unitAt(state, nx, ny);
      if (occ && occ.side !== unit.side) continue;
      const nc = c + step;
      if (nc > mov) continue;
      if (nc < (cost.get(key(nx, ny)) ?? Infinity)) {
        cost.set(key(nx, ny), nc);
        prev.set(key(nx, ny), key(x, y));
        queue.push([nc, nx, ny]);
      }
    }
  }
  const tiles = new Map();
  for (const [k, c] of cost) {
    const [x, y] = k.split(',').map(Number);
    const occ = unitAt(state, x, y);
    if (!occ || occ === unit) tiles.set(k, { x, y, cost: c });
  }
  return { tiles, prev };
}

export function pathTo(range, unit, x, y) {
  const path = [];
  let k = key(x, y);
  while (k && k !== key(unit.x, unit.y)) {
    const [px, py] = k.split(',').map(Number);
    path.unshift({ x: px, y: py });
    k = range.prev.get(k);
  }
  return path;
}

// Tiles a unit could attack from a given tile (weapon range + hill bonus).
export function attackTiles(state, unit, fromX = unit.x, fromY = unit.y) {
  const [lo, hi] = CLASSES[unit.cls].range;
  const bonus = terrainAt(state, fromX, fromY).rng;
  const out = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(x - fromX) + Math.abs(y - fromY);
    if (d >= lo && d <= hi + bonus) out.push({ x, y });
  }
  return out;
}

export function canHit(state, attacker, defender, fromX = attacker.x, fromY = attacker.y) {
  const [lo, hi] = CLASSES[attacker.cls].range;
  const bonus = terrainAt(state, fromX, fromY).rng;
  const d = Math.abs(defender.x - fromX) + Math.abs(defender.y - fromY);
  return d >= lo && d <= hi + bonus;
}

// The forecast panel numbers: damage, hit chance, crit — terrain included, so the
// player always knows why a shot might miss before committing.
export function forecast(state, attacker, defender, fromX = attacker.x, fromY = attacker.y) {
  const a = CLASSES[attacker.cls], d = CLASSES[defender.cls];
  const ground = terrainAt(state, defender.x, defender.y);
  const dmg = Math.max(1, a.atk - d.def - ground.def);
  const hit = Math.max(30, Math.min(100, a.hit - ground.avo));
  const counter = canHit(state, defender, attacker, defender.x, defender.y) && dist(attacker, defender) >= 0
    ? (() => {
        const ag = terrainAt(state, fromX, fromY);
        return {
          dmg: Math.max(1, d.atk - a.def - ag.def),
          hit: Math.max(30, Math.min(100, d.hit - ag.avo)),
        };
      })()
    : null;
  return { dmg, hit, crit: a.crit, counter, terrain: ground.name };
}

export function resolveAttack(state, attacker, defender, rng) {
  const f = forecast(state, attacker, defender);
  const events = [];
  const strike = (att, def, dmg, hit, crit) => {
    const roll = rng() * 100;
    if (roll > hit) { events.push({ type: 'miss', unit: def, text: 'MISS' }); return; }
    const isCrit = rng() * 100 < crit;
    const dealt = isCrit ? dmg * 2 : dmg;
    def.hp = Math.max(0, def.hp - dealt);
    def.flash = 1;
    events.push({ type: isCrit ? 'crit' : 'hit', unit: def, text: (isCrit ? 'CRIT ' : '') + '-' + dealt });
    if (def.hp <= 0) events.push({ type: 'fall', unit: def, text: def.name + ' falls!' });
  };
  strike(attacker, defender, f.dmg, f.hit, f.crit);
  if (defender.hp > 0 && f.counter) strike(defender, attacker, f.counter.dmg, f.counter.hit, CLASSES[defender.cls].crit);
  return events;
}

// Enemy intent: computed at the start of the player phase and shown on the board —
// a red arrow to the tile it will strike, or a "!" when it will advance.
export function planIntents(state) {
  for (const e of state.units.filter(u => u.side === 'enemy' && u.hp > 0)) {
    const plan = bestEnemyAction(state, e);
    e.intent = plan ? { target: plan.target, x: plan.x, y: plan.y } : null;
  }
}

export function bestEnemyAction(state, enemy) {
  const heroes = state.units.filter(u => u.side === 'hero' && u.hp > 0);
  if (!heroes.length) return null;
  const range = moveRange(state, enemy);
  let best = null;
  for (const t of range.tiles.values()) {
    for (const h of heroes) {
      if (!canHit(state, enemy, h, t.x, t.y)) continue;
      const f = forecast(state, enemy, h, t.x, t.y);
      const kill = f.dmg >= h.hp ? 100 : 0;
      const score = kill + f.dmg * (f.hit / 100) - (f.counter ? f.counter.dmg * 0.6 : 0) + terrainAt(state, t.x, t.y).def;
      if (!best || score > best.score) best = { score, x: t.x, y: t.y, target: h };
    }
  }
  if (best) return best;
  // No attack in reach: advance toward the nearest hero, preferring cover.
  let advance = null;
  for (const t of range.tiles.values()) {
    const nearest = Math.min(...heroes.map(h => Math.abs(h.x - t.x) + Math.abs(h.y - t.y)));
    const score = -nearest * 10 + terrainAt(state, t.x, t.y).def * 2 + terrainAt(state, t.x, t.y).avo / 10;
    if (!advance || score > advance.score) advance = { score, x: t.x, y: t.y, target: null };
  }
  return advance;
}
