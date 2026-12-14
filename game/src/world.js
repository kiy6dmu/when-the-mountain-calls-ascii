// The pass: nine connected regions in a snake over a 3x3 mountain,
// one quest per seed, a true clue, and gear that gates the danger ahead.
import { makeRng } from './rng.js';

export const W = 36;
export const H = 21;

export const REGION_DEFS = [
  { name: 'Pinefoot Trailhead', theme: 'pine', pos: [0, 2], blurb: 'The trail home. The mountain is listening.' },
  { name: 'Goat Steps', theme: 'steps', pos: [1, 2], blurb: 'Goats own the ledges. Shove, do not trade blows.' },
  { name: 'Shale Gallery', theme: 'shale', pos: [2, 2], blurb: 'Loose rock falls where the dust gathers first.' },
  { name: 'Frozen Tarn', theme: 'ice', pos: [2, 1], blurb: 'Black ice. Crampons bite; boots slide.' },
  { name: 'Rope Bridge', theme: 'bridge', pos: [1, 1], blurb: 'A chasm, a sway, one broken span.' },
  { name: 'Ember Hollow', theme: 'ember', pos: [0, 1], blurb: 'Dark, warm, and not empty. Bring light.' },
  { name: 'Shrine of Bells', theme: 'shrine', pos: [0, 0], blurb: 'Bells keep the high places honest.' },
  { name: 'Howling Cairn', theme: 'cairn', pos: [1, 0], blurb: 'Stones stacked by hands that did not return.' },
  { name: 'Summit Gate', theme: 'summit', pos: [2, 0], blurb: 'Whatever the seed sent you for waits here.' },
];

export const GEAR = {
  crampons: { name: 'Crampons', region: 1, use: 'cross black ice without sliding' },
  rope: { name: 'Climbing Rope', region: 2, use: 'cross the broken bridge span' },
  lantern: { name: 'Storm Lantern', region: 4, use: 'see in Ember Hollow' },
  charm: { name: 'Ward Charm', region: 5, use: 'wraiths hit you for less' },
  hammer: { name: 'Bell Hammer', region: 6, use: 'break curses, ring beasts back' },
};

export const QUESTS = {
  relic: {
    title: 'Recover the Sun Relic',
    target: 'the Sun Relic ($)',
    clue: 'The clue stone is true: the Sun Relic ($) rests at the Summit Gate (region 9). Take it, then come back down.',
    done: 'Relic in hand. Now get back to the trailhead (region 1) alive.',
  },
  curse: {
    title: 'Break the Cairn Curse',
    target: 'the Curse Stone (O)',
    clue: 'The clue stone is true: the Curse Stone (O) stands at the Summit Gate (region 9). Only the Bell Hammer (region 7) breaks it.',
    done: 'The curse is broken. Now get back to the trailhead (region 1) alive.',
  },
  beast: {
    title: 'Drive Out the Summit Beast',
    target: 'the Summit Beast (B)',
    clue: 'The clue stone is true: the Beast (B) dens at the Summit Gate (region 9). The Bell Hammer (region 7) rings it back.',
    done: 'The beast is driven out. Now get back to the trailhead (region 1) alive.',
  },
};

const ENEMY_KINDS = {
  wolf: { glyph: 'w', name: 'Wolf', hp: 4, dmg: 2 },
  goat: { glyph: 'g', name: 'Crag Goat', hp: 5, dmg: 1 },
  wraith: { glyph: 'y', name: 'Ember Wraith', hp: 4, dmg: 3 },
  beast: { glyph: 'B', name: 'Summit Beast', hp: 12, dmg: 3 },
};

function blankRegion(rng, def, index) {
  const tiles = [];
  for (let y = 0; y < H; y++) {
    const row = [];
    for (let x = 0; x < W; x++) {
      let t = '.';
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) t = '#';
      else if (rng.chance(0.1)) t = '#';
      else if (rng.chance(0.08)) t = ',';
      row.push(t);
    }
    tiles.push(row);
  }
  // Carve a guaranteed winding path west to east so regions always connect.
  let y = Math.floor(H / 2);
  for (let x = 1; x < W - 1; x++) {
    tiles[y][x] = '.';
    tiles[y - 1][x] = tiles[y - 1][x] === '#' ? '.' : tiles[y - 1][x];
    if (rng.chance(0.35)) y = Math.max(2, Math.min(H - 3, y + rng.int(-1, 1)));
  }
  // Theme dressing.
  const scatter = (glyph, count) => {
    for (let i = 0; i < count; i++) {
      const x = rng.int(2, W - 3);
      const yy = rng.int(2, H - 3);
      if (tiles[yy][x] === '.') tiles[yy][x] = glyph;
    }
  };
  if (def.theme === 'pine') scatter('T', 26);
  if (def.theme === 'steps') scatter('^', 18);
  if (def.theme === 'shale') scatter(',', 40);
  if (def.theme === 'ice') {
    for (let yy = 2; yy < H - 2; yy++)
      for (let x = 10; x < 27; x++) if (tiles[yy][x] !== '#') tiles[yy][x] = 'i';
  }
  if (def.theme === 'bridge') {
    for (let yy = 1; yy < H - 1; yy++)
      for (let x = 15; x < 22; x++) tiles[yy][x] = ' ';
    for (let x = 14; x < 23; x++) tiles[10][x] = '=';
    tiles[10][18] = 'x'; // the broken span: rope or nothing
    tiles[9][14] = tiles[11][14] = tiles[9][22] = tiles[11][22] = '#';
  }
  if (def.theme === 'ember') scatter('*', 22);
  if (def.theme === 'shrine') scatter('+', 8);
  if (def.theme === 'cairn') scatter('o', 20);
  if (def.theme === 'summit') scatter('^', 14);
  return { index, ...def, tiles, enemies: [], items: [], visited: false, changed: false };
}

function freeTile(rng, region, avoid = []) {
  for (let tries = 0; tries < 300; tries++) {
    const x = rng.int(2, W - 3);
    const y = rng.int(2, H - 3);
    if ('.,'.includes(region.tiles[y][x]) && !avoid.some((a) => a.x === x && a.y === y)) return { x, y };
  }
  return { x: 3, y: 10 };
}

function addEnemy(rng, region, kind, at) {
  const base = ENEMY_KINDS[kind];
  const spot = at || freeTile(rng, region);
  region.enemies.push({
    kind, glyph: base.glyph, name: base.name, x: spot.x, y: spot.y,
    hp: base.hp, maxHp: base.hp, dmg: base.dmg,
    intent: 'stalk', intentDir: null, stunned: 0, guarding: false,
  });
}

export function buildWorld(seedText) {
  const rng = makeRng(seedText);
  const questKind = rng.pick(Object.keys(QUESTS));
  const regions = REGION_DEFS.map((def, i) => blankRegion(rng, def, i));

  // Doors along the snake: region i east/north door leads to i+1.
  regions.forEach((region, i) => {
    region.doors = [];
    if (i > 0) region.doors.push({ x: 1, y: 10, to: i - 1, label: `back to ${REGION_DEFS[i - 1].name}` });
    if (i < 8) region.doors.push({ x: W - 2, y: 10, to: i + 1, label: `on to ${REGION_DEFS[i + 1].name}` });
    for (const d of region.doors) {
      region.tiles[d.y][d.x] = 'D';
      region.tiles[d.y][d.x === 1 ? 2 : W - 3] = '.';
    }
  });
  regions[0].tiles[10][3] = '>'; // trailhead exit: win here after the quest

  // Gear chain, clue, shrine, quest target.
  for (const [id, gear] of Object.entries(GEAR)) {
    const spot = freeTile(rng, regions[gear.region]);
    regions[gear.region].items.push({ id, glyph: '!', x: spot.x, y: spot.y, name: gear.name });
  }
  const clueSpot = freeTile(rng, regions[1]);
  regions[1].items.push({ id: 'clue', glyph: '?', x: clueSpot.x, y: clueSpot.y, name: 'Clue Stone' });
  const shrineSpot = freeTile(rng, regions[6]);
  regions[6].items.push({ id: 'shrine', glyph: '+', x: shrineSpot.x, y: shrineSpot.y, name: 'Bell Shrine' });

  const summit = regions[8];
  let target = null;
  if (questKind === 'beast') {
    addEnemy(rng, summit, 'beast', { x: 28, y: 10 });
    target = { x: 28, y: 10 };
  } else {
    target = { x: 28, y: 10 };
    summit.items.push({
      id: questKind, glyph: questKind === 'relic' ? '$' : 'O',
      x: target.x, y: target.y, name: QUESTS[questKind].target,
    });
    summit.tiles[10][28] = '.';
  }

  // Ordinary encounters, themed per region.
  const packs = [[], ['goat', 'goat'], ['wolf', 'goat'], ['wolf', 'wolf'], ['goat', 'wolf'],
    ['wraith', 'wraith'], ['wolf'], ['wraith', 'wolf', 'goat'], ['wolf', 'wraith']];
  packs.forEach((pack, i) => pack.forEach((kind) => addEnemy(rng, regions[i], kind)));

  return { seed: String(seedText), questKind, quest: QUESTS[questKind], regions, target };
}

export function tileAt(region, x, y) {
  if (x < 0 || y < 0 || x >= W || y >= H) return '#';
  return region.tiles[y][x];
}

export const SOLID = new Set(['#', 'T', '^', 'o', ' ']);
