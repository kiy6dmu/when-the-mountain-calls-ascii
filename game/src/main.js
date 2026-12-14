// Boot: read the seed, build the pass, draw, and take keyboard turns.
import { buildWorld } from './world.js';
import { newRun, planIntents, takeTurn } from './rules.js';
import { draw } from './render.js';
import { bindInput } from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = params.get('seed') || String(Math.floor(Math.random() * 900000) + 100000);
const canvas = document.getElementById('game');
const panel = document.getElementById('panel');

const run = newRun(buildWorld(seed));
run.world.regions[0].visited = true;
planIntents(run);
if (params.get('shot')) stageShot(run, params.get('shot'));
draw(run, canvas, panel);

bindInput(
  run,
  (action) => { takeTurn(run, action); draw(run, canvas, panel); },
  () => { location.search = `?seed=${Math.floor(Math.random() * 900000) + 100000}`; },
);

// Mouse: click a neighbouring tile to move or bump-attack that way.
canvas.addEventListener('click', (event) => {
  const rect = canvas.getBoundingClientRect();
  const tx = Math.floor((event.clientX - rect.left) / 22);
  const ty = Math.floor((event.clientY - rect.top) / 22);
  const dx = Math.sign(tx - run.player.x);
  const dy = Math.sign(ty - run.player.y);
  if (dx || dy) {
    takeTurn(run, { dx, dy, shove: event.shiftKey });
    draw(run, canvas, panel);
  }
});
