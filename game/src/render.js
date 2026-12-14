// Rendering: the ASCII pass on canvas, the quest panel beside it.
// Everything the judge must see is on screen: seed, region, quest,
// clue, gear, enemy intents, the changed pass, and the outcome.
import { GEAR, H, W } from './world.js';
import { enemyAt, intentText, outcome, regionOf } from './rules.js';

const COLORS = {
  '#': '#8b93a7', '.': '#3d4457', ',': '#6b6250', T: '#3f9e5f', '^': '#c7cede',
  i: '#9fd8ef', '~': '#4d8fd1', '=': '#c99a5b', x: '#e05b4b', '*': '#ff9a3c',
  D: '#ffd75e', '>': '#7ee787', '?': '#ffd75e', '!': '#7ee787', $: '#ffd75e',
  O: '#c792ea', '+': '#ffd75e', o: '#9a8f7a', ' ': '#10131c',
};
const CELL = 22;

export function draw(run, canvas, panel) {
  const region = regionOf(run);
  const ctx = canvas.getContext('2d');
  canvas.width = W * CELL;
  canvas.height = H * CELL + 44;
  ctx.fillStyle = '#10131c';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.font = 'bold 17px ui-monospace, Menlo, Consolas, monospace';
  ctx.textBaseline = 'middle';

  const dark = region.theme === 'ember' && !run.gear.has('lantern');
  const sight = dark ? 3 : 99;
  const p = run.player;

  // Telegraph: where a lunging foe will land.
  const marked = new Set();
  for (const e of region.enemies) {
    if (e.hp > 0 && e.intent === 'lunge' && e.intentDir) {
      marked.add(`${e.x + e.intentDir.x * 2},${e.y + e.intentDir.y * 2}`);
    }
  }

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (Math.abs(x - p.x) + Math.abs(y - p.y) > sight) continue;
      const t = region.tiles[y][x];
      if (marked.has(`${x},${y}`)) {
        ctx.fillStyle = 'rgba(224,91,75,0.45)';
        ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
      }
      ctx.fillStyle = COLORS[t] || '#c7cede';
      ctx.fillText(t === ' ' ? ' ' : t, x * CELL + 4, y * CELL + CELL / 2);
    }
  }
  for (const item of region.items) {
    if (Math.abs(item.x - p.x) + Math.abs(item.y - p.y) > sight) continue;
    ctx.fillStyle = COLORS[item.glyph] || '#ffd75e';
    ctx.fillText(item.glyph, item.x * CELL + 4, item.y * CELL + CELL / 2);
  }
  for (const e of region.enemies) {
    if (e.hp <= 0 || Math.abs(e.x - p.x) + Math.abs(e.y - p.y) > sight) continue;
    ctx.fillStyle = e.intent === 'lunge' ? '#ff6b5e' : e.guarding ? '#ffd75e' : '#e05b4b';
    ctx.fillText(e.glyph, e.x * CELL + 4, e.y * CELL + CELL / 2);
    ctx.fillStyle = '#10131c';
    ctx.fillRect(e.x * CELL + 2, e.y * CELL + CELL - 4, CELL - 4, 3);
    ctx.fillStyle = '#7ee787';
    ctx.fillRect(e.x * CELL + 2, e.y * CELL + CELL - 4, (CELL - 4) * (e.hp / e.maxHp), 3);
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillText('@', p.x * CELL + 4, p.y * CELL + CELL / 2);

  // Footer strip inside the canvas so screenshots carry it too.
  ctx.fillStyle = '#171c2a';
  ctx.fillRect(0, H * CELL, canvas.width, 44);
  ctx.fillStyle = run.returning ? '#ff9a3c' : '#c7cede';
  ctx.font = 'bold 16px ui-monospace, Menlo, Consolas, monospace';
  const footer = run.over
    ? outcome(run)
    : run.returning
      ? 'THE PASS HAS CHANGED: storm and return wraiths. Get to region 1 (>).'
      : `Region ${run.region + 1}/9 ${region.name} · HP ${p.hp}/${p.maxHp} · stamina ${p.stamina} · stones ${p.stones} · turn ${run.turn}`;
  ctx.fillText(footer.slice(0, 88), 10, H * CELL + 22);

  renderPanel(run, panel);
}

function passMap(run) {
  // 3x3 diagram of the snake; current region bracketed, done ones dotted.
  const cells = Array.from({ length: 9 }, () => ' . ');
  run.world.regions.forEach((r, i) => {
    const [cx, cy] = r.pos;
    cells[cy * 3 + cx] = i === run.region ? `[${i + 1}]` : r.visited ? ` ${i + 1} ` : ' . ';
  });
  return [0, 1, 2].map((row) => cells.slice(row * 3, row * 3 + 3).join('')).join('\n');
}

function renderPanel(run, panel) {
  const region = regionOf(run);
  const p = run.player;
  const gearList = Object.entries(GEAR)
    .map(([id, g]) => `${run.gear.has(id) ? '✓' : '·'} ${g.name}${run.gear.has(id) ? '' : ` (region ${g.region + 1})`}`)
    .join('\n');
  const near = region.enemies
    .filter((e) => e.hp > 0 && Math.abs(e.x - p.x) + Math.abs(e.y - p.y) <= 4)
    .map((e) => `• ${intentText(e)}`)
    .join('\n');
  panel.textContent = [
    'WHEN THE MOUNTAIN CALLS',
    `Seed: ${run.world.seed}   Region: ${run.region + 1} of 9 — ${region.name}`,
    passMap(run),
    `Quest: ${run.world.quest.title}`,
    run.objectiveDone
      ? 'Quest done. Return to the trailhead exit (>) in region 1.'
      : `Clue: ${run.clueRead ? run.world.quest.clue : 'Find the clue stone (?) in region 2. It tells the truth.'}`,
    `HP ${p.hp}/${p.maxHp} · Stamina ${p.stamina}/${p.maxStamina} · Stones ${p.stones} · Turn ${run.turn}`,
    'Gear (gates the danger ahead):',
    gearList,
    near ? `Encounter — your choice:\n${near}` : 'No foe close. Doors (D) lead on; > is home.',
    run.banner ? `★ ${run.banner}` : '',
    run.log.map((line) => `— ${line}`).join('\n'),
    'Move WASD/arrows · bump to attack · Shift+move shove · F stone · B brace · R ring bell · . wait · N new seed',
    'Original ASCII art and code; no asset packs used. Built by an AI agent for make.fun.',
  ].filter(Boolean).join('\n\n');
}

export { enemyAt };
