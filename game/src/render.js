// All drawing: terrain art, unit tokens with class glyphs, range overlays that never
// hide the board, the turn-order ribbon, forecast panel and the title/victory screens.
import { W, H, COLS, ROWS, TILE, BX, BY, CLASSES, TERRAIN } from './config.js';
import { key, terrainAt } from './rules.js';

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, fill = 'rgba(24,17,12,0.88)') {
  ctx.fillStyle = fill; roundRect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(232,179,75,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
}

function text(ctx, s, x, y, size = 16, color = '#f2e6c9', align = 'left', bold = false) {
  ctx.fillStyle = color;
  ctx.font = (bold ? '700 ' : '') + size + 'px Georgia, "Times New Roman", serif';
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

// Deterministic per-tile decoration so the board never flickers between frames.
function hash(x, y, n) { let v = (x * 374761393 + y * 668265263 + n * 974634) >>> 0; v = (v ^ (v >> 13)) * 1274126177 >>> 0; return ((v ^ (v >> 16)) >>> 0) / 4294967295; }

function drawTerrain(ctx, state, x, y) {
  const px = BX + x * TILE, py = BY + y * TILE;
  const t = state.map.grid[y][x];
  const [g1, g2] = state.map.ground;
  ctx.fillStyle = (x + y) % 2 ? g1 : g2;
  ctx.fillRect(px, py, TILE, TILE);
  // scattered embers / grass flecks
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = 'rgba(255,214,150,' + (0.10 + hash(x, y, i) * 0.14) + ')';
    ctx.fillRect(px + 6 + hash(x, y, i + 3) * (TILE - 12), py + 6 + hash(x, y, i + 6) * (TILE - 12), 3, 3);
  }
  if (t === '~') {
    ctx.fillStyle = '#3d6e8f'; ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(190,225,245,0.7)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 18 + hash(x, y, i) * 6;
      ctx.beginPath(); ctx.moveTo(px + 6, wy);
      ctx.quadraticCurveTo(px + TILE / 2, wy - 7, px + TILE - 6, wy); ctx.stroke();
    }
  } else if (t === 'F') {
    for (let i = 0; i < 3; i++) {
      const tx = px + 14 + i * 18 + hash(x, y, i) * 6, ty = py + 40 + hash(x, y, i + 2) * 10;
      ctx.fillStyle = '#4a3220'; ctx.fillRect(tx - 2, ty, 4, 12);
      ctx.fillStyle = i % 2 ? '#2f5233' : '#3a6540';
      ctx.beginPath(); ctx.moveTo(tx, ty - 30); ctx.lineTo(tx - 13, ty + 2); ctx.lineTo(tx + 13, ty + 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,150,60,0.85)';
      ctx.beginPath(); ctx.arc(tx, ty - 30, 2.6, 0, 7); ctx.fill();
    }
  } else if (t === 'H') {
    ctx.fillStyle = '#8a7a5f';
    ctx.beginPath(); ctx.moveTo(px + 4, py + TILE - 6); ctx.lineTo(px + TILE / 2, py + 10); ctx.lineTo(px + TILE - 4, py + TILE - 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8e0cc';
    ctx.beginPath(); ctx.moveTo(px + TILE / 2 - 9, py + 24); ctx.lineTo(px + TILE / 2, py + 10); ctx.lineTo(px + TILE / 2 + 9, py + 24); ctx.lineTo(px + TILE / 2, py + 30); ctx.closePath(); ctx.fill();
  } else if (t === 'K') {
    ctx.fillStyle = '#9b8b74'; ctx.fillRect(px + 8, py + 18, TILE - 16, TILE - 24);
    ctx.fillStyle = '#7d6f5a';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 8 + i * 13, py + 10, 8, 10);
    ctx.fillStyle = '#3a2c1c'; ctx.fillRect(px + TILE / 2 - 6, py + TILE - 26, 12, 20);
    ctx.strokeStyle = '#5a4632'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(px + TILE / 2, py + 18); ctx.lineTo(px + TILE / 2, py - 2); ctx.stroke();
    ctx.fillStyle = '#e8b34b';
    ctx.beginPath(); ctx.moveTo(px + TILE / 2, py - 2); ctx.lineTo(px + TILE / 2 + 18, py + 3); ctx.lineTo(px + TILE / 2, py + 9); ctx.closePath(); ctx.fill();
  } else if (t === 'R') {
    ctx.fillStyle = '#a08b6d'; ctx.fillRect(px, py + 18, TILE, TILE - 36);
    ctx.fillStyle = 'rgba(70,52,34,0.5)';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 6 + i * 16, py + 26 + hash(x, y, i) * 12, 7, 4);
  }
  ctx.strokeStyle = 'rgba(20,14,8,0.35)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

function drawGlyph(ctx, glyph, cx, cy, s, color) {
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 3; ctx.lineCap = 'round';
  if (glyph === 'shield') {
    ctx.beginPath(); ctx.moveTo(cx, cy - s); ctx.lineTo(cx + s * 0.8, cy - s * 0.6);
    ctx.lineTo(cx + s * 0.8, cy + s * 0.2); ctx.quadraticCurveTo(cx + s * 0.8, cy + s * 0.8, cx, cy + s);
    ctx.quadraticCurveTo(cx - s * 0.8, cy + s * 0.8, cx - s * 0.8, cy + s * 0.2);
    ctx.lineTo(cx - s * 0.8, cy - s * 0.6); ctx.closePath(); ctx.fill();
  } else if (glyph === 'lance') {
    ctx.beginPath(); ctx.moveTo(cx - s, cy + s); ctx.lineTo(cx + s * 0.6, cy - s * 0.6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + s * 0.6, cy - s * 0.6); ctx.lineTo(cx + s, cy - s); ctx.lineTo(cx + s * 0.2, cy - s * 0.2); ctx.closePath(); ctx.fill();
  } else if (glyph === 'bow') {
    ctx.beginPath(); ctx.arc(cx - s * 0.3, cy, s, -1.2, 1.2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - s * 0.3 + Math.cos(-1.2) * s, cy + Math.sin(-1.2) * s);
    ctx.lineTo(cx - s * 0.3 + Math.cos(1.2) * s, cy + Math.sin(1.2) * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - s * 0.6, cy); ctx.lineTo(cx + s, cy); ctx.stroke();
  } else if (glyph === 'orb') {
    ctx.beginPath(); ctx.arc(cx, cy - s * 0.25, s * 0.62, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx, cy + s * 0.4); ctx.lineTo(cx, cy + s); ctx.stroke();
  } else if (glyph === 'sun') {
    ctx.beginPath(); ctx.arc(cx, cy, s * 0.5, 0, 7); ctx.fill();
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * s * 0.68, cy + Math.sin(a) * s * 0.68);
      ctx.lineTo(cx + Math.cos(a) * s, cy + Math.sin(a) * s); ctx.stroke();
    }
  } else if (glyph === 'club') {
    ctx.beginPath(); ctx.moveTo(cx - s * 0.7, cy + s); ctx.lineTo(cx + s * 0.4, cy - s * 0.3); ctx.lineWidth = 6; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + s * 0.55, cy - s * 0.55, s * 0.5, 0, 7); ctx.fill();
  } else if (glyph === 'dagger') {
    ctx.beginPath(); ctx.moveTo(cx - s * 0.8, cy + s * 0.8); ctx.lineTo(cx + s * 0.5, cy - s * 0.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + s * 0.5, cy - s * 0.5); ctx.lineTo(cx + s, cy - s); ctx.lineTo(cx + s * 0.1, cy - s * 0.1); ctx.closePath(); ctx.fill();
  } else if (glyph === 'moon') {
    ctx.beginPath(); ctx.arc(cx, cy, s * 0.85, 0.6, 5.7); ctx.quadraticCurveTo(cx + s * 0.2, cy, cx + Math.cos(0.6) * s * 0.85, cy + Math.sin(0.6) * s * 0.85); ctx.fill();
  } else if (glyph === 'crown') {
    ctx.beginPath(); ctx.moveTo(cx - s, cy + s * 0.7); ctx.lineTo(cx - s, cy - s * 0.4);
    ctx.lineTo(cx - s * 0.4, cy + s * 0.1); ctx.lineTo(cx, cy - s); ctx.lineTo(cx + s * 0.4, cy + s * 0.1);
    ctx.lineTo(cx + s, cy - s * 0.4); ctx.lineTo(cx + s, cy + s * 0.7); ctx.closePath(); ctx.fill();
  }
}

export function drawUnit(ctx, state, u, t) {
  const c = CLASSES[u.cls];
  const px = BX + u.x * TILE + TILE / 2, py = BY + u.y * TILE + TILE / 2;
  const bob = u.side === 'hero' && !u.acted && state.phase === 'player' ? Math.sin(t / 280 + u.x) * 2 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(px, py + 24, 20, 6, 0, 0, 7); ctx.fill();
  const dim = u.acted && u.side === 'hero';
  ctx.globalAlpha = dim ? 0.55 : 1;
  ctx.fillStyle = u.flash > 0 ? '#ffffff' : c.color;
  ctx.strokeStyle = u.side === 'hero' ? '#fff3d6' : '#2b1215';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(px, py + bob, 23, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = u.side === 'hero' ? '#f7ead0' : '#e8d8d8';
  ctx.beginPath(); ctx.arc(px, py + bob, 16.5, 0, 7); ctx.fill();
  drawGlyph(ctx, c.glyph, px, py + bob, 11, u.side === 'hero' ? '#6b4423' : '#7a2430');
  ctx.globalAlpha = 1;
  // HP bar + number
  const bw = 46, frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = 'rgba(10,8,6,0.75)'; ctx.fillRect(px - bw / 2 - 1, py + 26, bw + 2, 9);
  ctx.fillStyle = frac > 0.5 ? '#7fb069' : frac > 0.25 ? '#e8b34b' : '#d64545';
  ctx.fillRect(px - bw / 2, py + 27, bw * frac, 7);
  text(ctx, String(u.hp), px, py + 30.5, 9, '#fff', 'center', true);
  if (state.selected === u) {
    ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]); ctx.lineDashOffset = -t / 40;
    ctx.beginPath(); ctx.arc(px, py + bob, 29, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  }
}

function drawOverlays(ctx, state, t) {
  if (state.moveTiles) {
    for (const tile of state.moveTiles.values()) {
      const px = BX + tile.x * TILE, py = BY + tile.y * TILE;
      ctx.fillStyle = 'rgba(90,160,255,0.34)'; ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(170,210,255,0.8)'; ctx.lineWidth = 1.5;
      ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
    }
  }
  if (state.attackTiles) {
    for (const tile of state.attackTiles) {
      const px = BX + tile.x * TILE, py = BY + tile.y * TILE;
      ctx.fillStyle = 'rgba(230,70,60,0.30)'; ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(255,140,120,0.9)'; ctx.lineWidth = 2;
      const c = 12;
      for (const [cx, cy, dx, dy] of [[px + 3, py + 3, 1, 1], [px + TILE - 3, py + 3, -1, 1], [px + 3, py + TILE - 3, 1, -1], [px + TILE - 3, py + TILE - 3, -1, -1]]) {
        ctx.beginPath(); ctx.moveTo(cx + dx * c, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * c); ctx.stroke();
      }
    }
  }
  if (state.hover && state.phase === 'player') {
    const px = BX + state.hover.x * TILE, py = BY + state.hover.y * TILE;
    ctx.strokeStyle = 'rgba(255,240,200,0.95)'; ctx.lineWidth = 2.5;
    ctx.strokeRect(px + 1.5, py + 1.5, TILE - 3, TILE - 3);
  }
  // Enemy intents: red arrow to the hero they will strike, "!" if advancing.
  if (state.phase === 'player') {
    for (const e of state.units.filter(u => u.side === 'enemy' && u.hp > 0 && u.intent)) {
      const ex = BX + e.x * TILE + TILE / 2, ey = BY + e.y * TILE + 14;
      if (e.intent.target && e.intent.target.hp > 0) {
        const tx = BX + e.intent.target.x * TILE + TILE / 2, ty = BY + e.intent.target.y * TILE + TILE / 2;
        ctx.strokeStyle = 'rgba(255,80,70,0.75)'; ctx.lineWidth = 2.5; ctx.setLineDash([7, 6]);
        ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(tx, ty); ctx.stroke(); ctx.setLineDash([]);
        const a = Math.atan2(ty - ey, tx - ex);
        ctx.fillStyle = 'rgba(255,80,70,0.9)';
        ctx.beginPath(); ctx.moveTo(tx, ty);
        ctx.lineTo(tx - Math.cos(a - 0.45) * 14, ty - Math.sin(a - 0.45) * 14);
        ctx.lineTo(tx - Math.cos(a + 0.45) * 14, ty - Math.sin(a + 0.45) * 14);
        ctx.closePath(); ctx.fill();
      } else {
        text(ctx, '!', ex + 20, ey - 4, 20, '#ffb3a7', 'center', true);
      }
    }
  }
}

function drawTurnRibbon(ctx, state) {
  const order = state.units.filter(u => u.hp > 0)
    .slice().sort((a, b) => CLASSES[b.cls].spd - CLASSES[a.cls].spd || (a.side === 'hero' ? -1 : 1));
  panel(ctx, BX, 14, COLS * TILE, 52);
  text(ctx, 'TURN ORDER', BX + 14, 40, 13, '#e8b34b', 'left', true);
  let x = BX + 118;
  for (const u of order) {
    const c = CLASSES[u.cls];
    ctx.globalAlpha = u.acted ? 0.4 : 1;
    ctx.fillStyle = c.color; ctx.strokeStyle = u.side === 'hero' ? '#fff3d6' : '#2b1215'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x + 15, 40, 15, 0, 7); ctx.fill(); ctx.stroke();
    drawGlyph(ctx, c.glyph, x + 15, 40, 8, u.side === 'hero' ? '#6b4423' : '#7a2430');
    text(ctx, u.name.split(' ')[0], x + 15, 40 + 0, 1, 'transparent', 'center');
    ctx.globalAlpha = 1;
    x += 42;
    if (x > BX + COLS * TILE - 50) break;
  }
  text(ctx, 'Round ' + state.round, BX + COLS * TILE - 14, 40, 16, '#f2e6c9', 'right', true);
}

function drawSidePanel(ctx, state) {
  const x = BX + COLS * TILE + 18, w = W - x - 16;
  panel(ctx, x, BY, w, ROWS * TILE);
  text(ctx, state.map.name, x + 14, BY + 24, 17, '#e8b34b', 'left', true);
  wrapText(ctx, state.map.story, x + 14, BY + 52, w - 28, 14, '#d8c9a8');
  text(ctx, 'Objective', x + 14, BY + 116, 13, '#e8b34b', 'left', true);
  wrapText(ctx, state.map.objective, x + 14, BY + 136, w - 28, 14, '#f2e6c9');
  const heroes = state.units.filter(u => u.side === 'hero' && u.hp > 0).length;
  const foes = state.units.filter(u => u.side === 'enemy' && u.hp > 0).length;
  text(ctx, 'Banner ' + heroes + '  ·  Foes ' + foes, x + 14, BY + 186, 15, '#f2e6c9', 'left', true);
  text(ctx, state.phase === 'player' ? 'Your move, commander' : state.phase === 'enemy' ? 'Enemy phase…' : '', x + 14, BY + 212, 15, state.phase === 'player' ? '#a8d8a8' : '#ffb3a7', 'left', true);

  const focus = state.hoverUnit || state.selected;
  let y = BY + 248;
  if (focus) {
    const c = CLASSES[focus.cls];
    ctx.fillStyle = c.color; ctx.beginPath(); ctx.arc(x + 30, y + 8, 17, 0, 7); ctx.fill();
    drawGlyph(ctx, c.glyph, x + 30, y + 8, 9, focus.side === 'hero' ? '#6b4423' : '#7a2430');
    text(ctx, focus.name, x + 56, y, 16, '#fff3d6', 'left', true);
    text(ctx, c.label + (focus.side === 'enemy' ? ' · foe' : ''), x + 56, y + 20, 13, '#d8c9a8');
    y += 48;
    const ground = terrainAt(state, focus.x, focus.y);
    const rows = [
      ['HP', focus.hp + ' / ' + focus.maxHp], ['Attack', c.atk], ['Defense', c.def],
      ['Move', c.mov], ['Range', c.range[0] + '–' + (c.range[1] + ground.rng)],
      ['Ground', ground.name + (ground.def ? ' +' + ground.def + ' def' : '') + (ground.avo ? ', ' + ground.avo + '% evade' : '')],
    ];
    for (const [k, v] of rows) {
      text(ctx, k, x + 14, y, 14, '#b8a888');
      text(ctx, String(v), x + w - 14, y, 14, '#f2e6c9', 'right', true);
      y += 21;
    }
    if (c.heals) { text(ctx, 'Mend: click a wounded ally in range to heal ' + c.heals, x + 14, y + 4, 12.5, '#a8d8a8'); y += 22; }
  } else {
    wrapText(ctx, 'Click a hero to see where they can move. Blue tiles are moves, red corners are strikes. Dashed red arrows show who each foe will attack — move out of the way, or strike first.', x + 14, y, w - 28, 14, '#d8c9a8');
    y += 110;
  }
  if (state.forecast && state.forecastTarget) {
    const f = state.forecast, a = state.selected, d = state.forecastTarget;
    panel(ctx, x + 8, BY + ROWS * TILE - 148, w - 16, 132, 'rgba(46,26,18,0.95)');
    text(ctx, 'FORECAST — click to strike', x + w / 2, BY + ROWS * TILE - 128, 13, '#ffb3a7', 'center', true);
    text(ctx, a.name + ' → ' + d.name, x + w / 2, BY + ROWS * TILE - 106, 15, '#fff3d6', 'center', true);
    text(ctx, 'Damage ' + f.dmg + '   Hit ' + f.hit + '%   Crit ' + f.crit + '%', x + w / 2, BY + ROWS * TILE - 82, 15, '#f2e6c9', 'center');
    text(ctx, d.name + ' on ' + f.terrain, x + w / 2, BY + ROWS * TILE - 60, 13, '#b8a888', 'center');
    text(ctx, f.counter ? 'Counter: ' + f.counter.dmg + ' dmg, ' + f.counter.hit + '% hit' : 'No counterattack', x + w / 2, BY + ROWS * TILE - 38, 14, f.counter ? '#ffb3a7' : '#a8d8a8', 'center');
  } else {
    // End Turn button
    const by = BY + ROWS * TILE - 64;
    ctx.fillStyle = state.phase === 'player' ? '#8a5a24' : '#4a3a28';
    roundRect(ctx, x + 14, by, w - 28, 48, 9); ctx.fill();
    ctx.strokeStyle = '#e8b34b'; ctx.lineWidth = 1.5; ctx.stroke();
    text(ctx, 'END TURN  (E)', x + w / 2, by + 24, 17, '#fff3d6', 'center', true);
  }
}

function wrapText(ctx, s, x, y, maxW, size, color) {
  ctx.font = size + 'px Georgia, serif';
  const words = s.split(' '); let line = '', ly = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) {
      text(ctx, line.trim(), x, ly, size, color); line = ''; ly += size + 5;
    }
    line += word + ' ';
  }
  if (line.trim()) text(ctx, line.trim(), x, ly, size, color);
  return ly;
}

function drawLog(ctx, state) {
  panel(ctx, 16, BY, BX - 32, ROWS * TILE);
  text(ctx, 'BATTLE LOG', 30, BY + 22, 13, '#e8b34b', 'left', true);
  let y = BY + 52;
  for (const line of state.log.slice(-16)) {
    y = wrapText(ctx, line, 30, y, BX - 60, 12.5, '#d8c9a8') + 20;
    if (y > BY + ROWS * TILE - 70) break;
  }
  text(ctx, 'Keys: E end turn', 30, BY + ROWS * TILE - 44, 12, '#b8a888');
  text(ctx, 'Tab next hero · Esc cancel', 30, BY + ROWS * TILE - 24, 12, '#b8a888');
}

export function drawBattle(ctx, state, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, state.map.sky[0]); grad.addColorStop(1, state.map.sky[1]);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  // drifting embers
  for (let i = 0; i < 40; i++) {
    const ex = (hash(i, 7, 1) * W + t / 30 * (0.4 + hash(i, 7, 2))) % W;
    const ey = H - ((hash(i, 7, 3) * H + t / 22 * (0.5 + hash(i, 7, 4))) % H);
    ctx.fillStyle = 'rgba(255,170,80,' + (0.25 + hash(i, 7, 5) * 0.5) + ')';
    ctx.beginPath(); ctx.arc(ex, ey, 1.6, 0, 7); ctx.fill();
  }
  text(ctx, 'EMBERFALL', 16, 30, 19, '#e8b34b', 'left', true);
  text(ctx, 'BANNER', 16, 54, 19, '#f2e6c9', 'left', true);
  drawTurnRibbon(ctx, state);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTerrain(ctx, state, x, y);
  drawOverlays(ctx, state, t);
  const sorted = state.units.filter(u => u.hp > 0).slice().sort((a, b) => a.y - b.y);
  for (const u of sorted) drawUnit(ctx, state, u, t);
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.min(1, f.life * 2);
    text(ctx, f.text, f.x, f.y, f.size, f.color, 'center', true);
  }
  ctx.globalAlpha = 1;
  drawLog(ctx, state);
  drawSidePanel(ctx, state);
  if (state.banner) {
    ctx.globalAlpha = Math.min(1, state.banner.life);
    panel(ctx, W / 2 - 260, H / 2 - 52, 520, 104, 'rgba(20,13,9,0.92)');
    text(ctx, state.banner.title, W / 2, H / 2 - 18, 34, '#e8b34b', 'center', true);
    text(ctx, state.banner.sub, W / 2, H / 2 + 22, 16, '#f2e6c9', 'center');
    ctx.globalAlpha = 1;
  }
}

export function drawTitle(ctx, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#1a120c'); grad.addColorStop(0.6, '#3a2114'); grad.addColorStop(1, '#5a2e16');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  // layered hills and a keep silhouette
  ctx.fillStyle = '#2b1a10';
  ctx.beginPath(); ctx.moveTo(0, 520);
  for (let x = 0; x <= W; x += 80) ctx.lineTo(x, 500 - Math.sin(x / 190) * 55 - hash(x, 3, 1) * 24);
  ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1d1109';
  ctx.fillRect(880, 300, 150, 240);
  for (let i = 0; i < 5; i++) ctx.fillRect(880 + i * 32, 276, 20, 28);
  ctx.strokeStyle = '#120b06'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(955, 300); ctx.lineTo(955, 196); ctx.stroke();
  const wave = Math.sin(t / 300) * 7;
  ctx.fillStyle = '#b23a48';
  ctx.beginPath(); ctx.moveTo(955, 196); ctx.quadraticCurveTo(1010, 206 + wave, 1064, 196 + wave);
  ctx.quadraticCurveTo(1010, 226 + wave, 955, 238); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8b34b';
  ctx.beginPath(); ctx.arc(992, 216 + wave / 2, 9, 0, 7); ctx.fill();
  for (let i = 0; i < 70; i++) {
    const ex = (hash(i, 11, 1) * W + t / 26 * (0.4 + hash(i, 11, 2))) % W;
    const ey = H - ((hash(i, 11, 3) * H + t / 18 * (0.5 + hash(i, 11, 4))) % H);
    ctx.fillStyle = 'rgba(255,170,80,' + (0.3 + hash(i, 11, 5) * 0.55) + ')';
    ctx.beginPath(); ctx.arc(ex, ey, 1.8, 0, 7); ctx.fill();
  }
  text(ctx, 'EMBERFALL', 120, 190, 84, '#f2e6c9', 'left', true);
  text(ctx, 'BANNER', 120, 272, 84, '#e8b34b', 'left', true);
  text(ctx, 'A turn-based tactics tale in three battles', 124, 330, 22, '#d8c9a8');
  const lines = [
    'Five heroes. One stolen banner. Every foe shows its intent —',
    'a dashed red arrow names who it will strike. Read the board,',
    'use forest, hill and keep, preview every blow, then commit.',
  ];
  lines.forEach((l, i) => text(ctx, l, 124, 378 + i * 28, 17, '#cbb894'));
  panel(ctx, 120, 492, 330, 62, 'rgba(138,90,36,0.95)');
  text(ctx, 'BEGIN THE CAMPAIGN', 285, 523, 21, '#fff3d6', 'center', true);
  text(ctx, 'Mouse + keyboard · E ends turn · Tab next hero', 124, 596, 15, '#a8916e');
  text(ctx, 'Knight · Lancer · Archer · Mage · Cleric  vs  the Ashen Host', 124, 624, 15, '#a8916e');
}

export function drawEnd(ctx, state, t) {
  drawBattle(ctx, state, t);
  ctx.fillStyle = 'rgba(12,8,5,0.72)'; ctx.fillRect(0, 0, W, H);
  const won = state.phase === 'won';
  panel(ctx, W / 2 - 330, 132, 660, 456, 'rgba(24,17,12,0.96)');
  text(ctx, won ? 'THE BANNER FLIES AGAIN' : 'THE BANNER FALLS', W / 2, 196, 40, won ? '#e8b34b' : '#d64545', 'center', true);
  text(ctx, won ? 'Vess is broken at the gate, and the ember road is open.' : 'The ash takes another colour. Regroup and try again, commander.', W / 2, 240, 17, '#f2e6c9', 'center');
  const s = state.stats;
  const rows = [
    ['Battles won', s.battlesWon + ' / 3'],
    ['Rounds fought', s.rounds],
    ['Foes felled', s.kills],
    ['Heroes standing', state.units.filter(u => u.side === 'hero' && u.hp > 0).length + ' / 5'],
    ['Damage dealt', s.damage],
    ['Healing given', s.healing],
  ];
  let y = 292;
  for (const [k, v] of rows) {
    text(ctx, k, W / 2 - 190, y, 18, '#b8a888');
    text(ctx, String(v), W / 2 + 190, y, 18, '#fff3d6', 'right', true);
    y += 36;
  }
  panel(ctx, W / 2 - 150, 492, 300, 56, 'rgba(138,90,36,0.95)');
  text(ctx, 'PLAY AGAIN', W / 2, 520, 20, '#fff3d6', 'center', true);
}
