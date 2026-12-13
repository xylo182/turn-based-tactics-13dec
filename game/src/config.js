// Emberfall Banner — shared constants: board geometry, terrain rules, unit classes.
export const W = 1280, H = 720;
export const COLS = 12, ROWS = 9, TILE = 64;
export const BX = 150, BY = 108; // board origin on the canvas

// Terrain: move cost (Infinity = impassable), defense bonus, hit penalty for attackers,
// range bonus for a unit standing on it, healing at turn start.
export const TERRAIN = {
  '.': { name: 'Emberfield', cost: 1, def: 0, avo: 0,  rng: 0, heal: 0 },
  'F': { name: 'Cinderwood', cost: 2, def: 1, avo: 20, rng: 0, heal: 0 },
  'H': { name: 'Ashen Hill', cost: 2, def: 1, avo: 10, rng: 1, heal: 0 },
  '~': { name: 'Glasswater', cost: Infinity, def: 0, avo: 0, rng: 0, heal: 0 },
  'K': { name: 'Banner Keep', cost: 1, def: 2, avo: 15, rng: 0, heal: 4 },
  'R': { name: 'Old Road',   cost: 1, def: 0, avo: 0,  rng: 0, heal: 0 },
};

// Unit classes: hp, attack, defense, move, weapon range [min,max], speed (turn order),
// hit chance, crit chance, silhouette colour and the glyph drawn on the token.
export const CLASSES = {
  knight:  { label: 'Banner Knight', hp: 26, atk: 9,  def: 6, mov: 4, range: [1, 1], spd: 5, hit: 92, crit: 5,  color: '#e8b34b', glyph: 'shield' },
  lancer:  { label: 'Ember Lancer',  hp: 22, atk: 10, def: 4, mov: 6, range: [1, 1], spd: 8, hit: 90, crit: 12, color: '#e0643c', glyph: 'lance' },
  archer:  { label: 'Thorn Archer',  hp: 18, atk: 9,  def: 3, mov: 5, range: [2, 3], spd: 7, hit: 88, crit: 15, color: '#7fb069', glyph: 'bow' },
  mage:    { label: 'Cinder Mage',   hp: 17, atk: 12, def: 2, mov: 4, range: [1, 2], spd: 6, hit: 85, crit: 10, color: '#9b5de5', glyph: 'orb' },
  cleric:  { label: 'Dawn Cleric',   hp: 19, atk: 6,  def: 3, mov: 5, range: [1, 2], spd: 6, hit: 90, crit: 0,  color: '#f2e6c9', glyph: 'sun', heals: 10 },
  brute:   { label: 'Soot Brute',    hp: 30, atk: 11, def: 5, mov: 4, range: [1, 1], spd: 3, hit: 84, crit: 5,  color: '#8d6e63', glyph: 'club' },
  raider:  { label: 'Ash Raider',    hp: 20, atk: 9,  def: 3, mov: 6, range: [1, 1], spd: 9, hit: 88, crit: 14, color: '#c1666b', glyph: 'dagger' },
  hexer:   { label: 'Gloom Hexer',   hp: 16, atk: 11, def: 2, mov: 4, range: [1, 2], spd: 5, hit: 84, crit: 8,  color: '#5e548e', glyph: 'moon' },
  bowman:  { label: 'Dusk Bowman',   hp: 17, atk: 8,  def: 3, mov: 5, range: [2, 3], spd: 7, hit: 86, crit: 10, color: '#6a8eae', glyph: 'bow' },
  warlord: { label: 'Warlord Vess',  hp: 38, atk: 13, def: 7, mov: 5, range: [1, 1], spd: 6, hit: 90, crit: 15, color: '#b23a48', glyph: 'crown' },
};

export const HEROES = [
  { cls: 'knight', name: 'Ser Aldric' },
  { cls: 'lancer', name: 'Mira of the Road' },
  { cls: 'archer', name: 'Wren Thornsong' },
  { cls: 'mage',   name: 'Old Cinder' },
  { cls: 'cleric', name: 'Sister Alba' },
];
