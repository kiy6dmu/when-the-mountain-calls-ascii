// Turn rules: keyboard turns, telegraphed enemy intents, terrain that
// makes ordinary encounters a choice, and a pass that changes on return.
import { GEAR, SOLID, tileAt } from './world.js';

export function newRun(world) {
  return {
    world,
    region: 0,
    player: { x: 5, y: 10, hp: 18, maxHp: 18, stamina: 6, maxStamina: 6, stones: 5 },
    gear: new Set(),
    clueRead: false,
    objectiveDone: false,
    returning: false,
    over: null, // 'won' | 'dead'
    turn: 0,
    kills: 0,
    braced: false,
    log: ['The mountain calls. Cross nine regions, do the quest, come back.'],
    banner: '',
  };
}

export const regionOf = (run) => run.world.regions[run.region];
export const enemyAt = (run, x, y) => regionOf(run).enemies.find((e) => e.hp > 0 && e.x === x && e.y === y);
const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

function say(run, text) {
  run.log.unshift(text);
  run.log = run.log.slice(0, 7);
}

function hurt(run, amount, why) {
  if (run.braced) amount = Math.ceil(amount / 2);
  run.player.hp -= amount;
  say(run, `${why} You take ${amount} damage.`);
  if (run.player.hp <= 0) {
    run.player.hp = 0;
    run.over = 'dead';
    run.banner = 'DEATH ENDS THE RUN';
    say(run, 'The pass keeps you. Death ends the run.');
  }
}

// What an enemy will do next turn is shown before it happens: that is
// the tactical choice. Lunge = big hit on a marked tile, guard = frontal
// attacks fail, stalk = step closer, flee = it wants out.
export function planIntents(run) {
  const p = run.player;
  for (const e of regionOf(run).enemies) {
    if (e.hp <= 0 || e.stunned > 0) { e.intent = 'stunned'; continue; }
    const d = dist(e, p);
    e.guarding = false;
    if (e.hp <= 1 && e.kind !== 'beast' && d <= 3) e.intent = 'flee';
    else if (d === 2 && (e.kind === 'wolf' || e.kind === 'beast')) {
      e.intent = 'lunge';
      e.intentDir = { x: Math.sign(p.x - e.x), y: Math.sign(p.y - e.y) };
    } else if (d === 1 && e.kind === 'goat') { e.intent = 'guard'; e.guarding = true; }
    else if (d <= 7) e.intent = 'stalk';
    else e.intent = 'idle';
  }
}

export function intentText(e) {
  switch (e.intent) {
    case 'lunge': return `${e.name} will LUNGE onto the marked tile: sidestep, brace (B), shove it, or stone it (F).`;
    case 'guard': return `${e.name} GUARDS its front: bump attacks fail. Shove it (Shift+move) into rock or hazard.`;
    case 'flee': return `${e.name} is fleeing: let it go, or spend a stone (F) to finish it.`;
    case 'stunned': return `${e.name} is stunned: a free hit, or walk past.`;
    case 'stalk': return `${e.name} stalks closer. High ground (,) and hazards are your friends.`;
    default: return `${e.name} watches.`;
  }
}

function enemyTurn(run) {
  const p = run.player;
  const region = regionOf(run);
  for (const e of region.enemies) {
    if (run.over || e.hp <= 0) continue;
    if (e.stunned > 0) { e.stunned--; continue; }
    const stepToward = (away = false) => {
      const dx = Math.sign(p.x - e.x) * (away ? -1 : 1);
      const dy = Math.sign(p.y - e.y) * (away ? -1 : 1);
      const tries = Math.abs(p.x - e.x) > Math.abs(p.y - e.y)
        ? [[dx, 0], [0, dy]] : [[0, dy], [dx, 0]];
      for (const [mx, my] of tries) {
        const nx = e.x + mx, ny = e.y + my;
        if (!SOLID.has(tileAt(region, nx, ny)) && !enemyAt(run, nx, ny) && !(nx === p.x && ny === p.y)) {
          e.x = nx; e.y = ny; return;
        }
      }
    };
    if (e.intent === 'lunge' && e.intentDir) {
      const nx = e.x + e.intentDir.x * 2, ny = e.y + e.intentDir.y * 2;
      if (nx === p.x && ny === p.y) hurt(run, e.dmg + 1, `${e.name} lunges into you!`);
      else if (!SOLID.has(tileAt(region, nx, ny))) { e.x = nx; e.y = ny; say(run, `${e.name} lunges past where you stood.`); }
    } else if (e.intent === 'flee') stepToward(true);
    else if (dist(e, p) === 1 && e.intent !== 'guard') {
      let dmg = e.dmg;
      if (e.kind === 'wraith' && run.gear.has('charm')) dmg = Math.max(1, dmg - 1);
      hurt(run, dmg, `${e.name} hits you.`);
    } else if (e.intent === 'stalk') stepToward();
    // Hazards bite enemies too: shoving one onto ember or ice matters.
    const t = tileAt(region, e.x, e.y);
    if (t === '*') { e.hp -= 2; say(run, `${e.name} burns on the embers.`); }
    if (e.hp <= 0) kill(run, e);
  }
}

function kill(run, e) {
  e.hp = 0;
  run.kills++;
  say(run, `${e.name} is down.`);
  if (e.kind === 'beast' && run.world.questKind === 'beast') finishObjective(run);
}

function finishObjective(run) {
  if (run.objectiveDone) return;
  run.objectiveDone = true;
  run.returning = true;
  run.banner = 'THE PASS HAS CHANGED — GET BACK DOWN';
  say(run, run.world.quest.done);
  say(run, 'Storm rises. Ice melts, embers spread, the bridge sways, wraiths return.');
  // The return journey is not the way up: change every region.
  for (const region of run.world.regions) {
    region.changed = true;
    for (let y = 0; y < region.tiles.length; y++)
      for (let x = 0; x < region.tiles[y].length; x++) {
        if (region.tiles[y][x] === 'i' && (x + y) % 3 === 0) region.tiles[y][x] = '~';
        if (region.theme === 'ember' && region.tiles[y][x] === '.' && (x * y) % 17 === 0) region.tiles[y][x] = '*';
      }
  }
  const wraith = (i, x, y) => run.world.regions[i].enemies.push({
    kind: 'wraith', glyph: 'y', name: 'Return Wraith', x, y, hp: 4, maxHp: 4,
    dmg: 3, intent: 'stalk', intentDir: null, stunned: 0, guarding: false,
  });
  wraith(2, 20, 8); wraith(5, 18, 12); wraith(7, 22, 10);
}

function terrainAfterMove(run) {
  const region = regionOf(run);
  const p = run.player;
  const t = tileAt(region, p.x, p.y);
  if (t === 'i' && !run.gear.has('crampons')) {
    say(run, 'Black ice! Without crampons you slide and bruise.');
    hurt(run, 1, 'You slip on the ice.');
  }
  if (t === '*') hurt(run, 2, 'Embers sear your boots.');
  if (t === '~') say(run, 'Meltwater soaks you: the tarn is changed.');
  if (region.theme === 'shale' && run.turn % 3 === 0) {
    say(run, 'Dust gathers: shale will fall near you next turn. Move!');
    if (run.turn % 6 === 0) hurt(run, 2, 'Shale crashes down.');
  }
  if (region.theme === 'bridge' && run.returning && run.turn % 2 === 0) {
    say(run, 'The bridge sways in the storm. Brace (B) or hurry.');
  }
}

function pickUp(run) {
  const region = regionOf(run);
  const p = run.player;
  const item = region.items.find((i) => i.x === p.x && i.y === p.y);
  if (!item) return;
  if (item.id === 'clue') {
    run.clueRead = true;
    say(run, run.world.quest.clue);
    return;
  }
  if (item.id === 'shrine') {
    if (p.hp < p.maxHp) { p.hp = Math.min(p.maxHp, p.hp + 6); say(run, 'The bells ring you whole (+6 HP).'); }
    return;
  }
  if (item.id === 'relic') {
    region.items = region.items.filter((i) => i !== item);
    finishObjective(run);
    return;
  }
  if (item.id === 'curse') {
    if (!run.gear.has('hammer')) { say(run, 'The Curse Stone hums. Bare hands cannot break it: find the Bell Hammer.'); return; }
    region.items = region.items.filter((i) => i !== item);
    say(run, 'The Bell Hammer rings once, and the curse breaks.');
    finishObjective(run);
    return;
  }
  if (GEAR[item.id]) {
    run.gear.add(item.id);
    region.items = region.items.filter((i) => i !== item);
    say(run, `Took the ${GEAR[item.id].name}: ${GEAR[item.id].use}.`);
  }
}

function travel(run, door) {
  run.region = door.to;
  const region = regionOf(run);
  region.visited = true;
  const back = region.doors.find((d) => d.to !== door.to) || region.doors[0];
  const entry = region.doors.find((d) => d.x !== run.player.x) || back;
  // Arrive just inside the door that leads back the way you came.
  const arrive = region.doors.reduce((best, d) =>
    (Math.abs(d.to - door.to) < Math.abs(best.to - door.to) ? d : best), region.doors[0]);
  run.player.x = arrive.x === 1 ? 3 : 32;
  run.player.y = 10;
  say(run, `Region ${run.region + 1} of 9: ${region.name}. ${region.blurb}`);
  if (region.theme === 'ember' && !run.gear.has('lantern')) {
    say(run, 'Pitch dark without a lantern: you can barely see your hands.');
  }
  void entry;
}

function endTurn(run) {
  run.turn++;
  run.player.stamina = Math.min(run.player.maxStamina, run.player.stamina + 1);
  enemyTurn(run);
  run.braced = false;
  planIntents(run);
}

// One keyboard turn. action: {dx,dy,shove} | {brace} | {throwStone} | {wait} | {ring}
export function takeTurn(run, action) {
  if (run.over) return run;
  const region = regionOf(run);
  const p = run.player;

  if (action.brace) {
    run.braced = true;
    p.stamina = Math.min(p.maxStamina, p.stamina + 2);
    say(run, 'You brace behind your pack. Next hit is halved.');
    endTurn(run);
    return run;
  }
  if (action.wait) { say(run, 'You wait and watch their intents.'); endTurn(run); return run; }
  if (action.ring) {
    if (!run.gear.has('hammer')) { say(run, 'No bell to ring yet.'); return run; }
    let rung = 0;
    for (const e of region.enemies) if (e.hp > 0 && dist(e, p) <= 3) { e.stunned = 2; rung++; }
    say(run, rung ? `The Bell Hammer rings: ${rung} foe(s) stunned.` : 'The bell rings over empty rock.');
    endTurn(run);
    return run;
  }
  if (action.throwStone) {
    if (p.stones <= 0) { say(run, 'No stones left.'); return run; }
    const foes = region.enemies.filter((e) => e.hp > 0 && dist(e, p) <= 5)
      .sort((a, b) => dist(a, p) - dist(b, p));
    if (!foes.length) { say(run, 'No foe in stone range (5).'); return run; }
    p.stones--;
    const foe = foes[0];
    foe.hp -= 2;
    say(run, `Your stone cracks ${foe.name} for 2.`);
    if (foe.hp <= 0) kill(run, foe);
    endTurn(run);
    return run;
  }

  const { dx, dy } = action;
  const nx = p.x + dx, ny = p.y + dy;
  const foe = enemyAt(run, nx, ny);
  if (foe) {
    if (action.shove) {
      if (p.stamina < 2) { say(run, 'Too winded to shove (needs 2 stamina). Brace or wait.'); return run; }
      p.stamina -= 2;
      const bx = nx + dx, by = ny + dy;
      const beyond = tileAt(region, bx, by);
      if (SOLID.has(beyond) || enemyAt(run, bx, by)) {
        foe.hp -= 3; foe.stunned = 1;
        say(run, `You shove ${foe.name} into the rock: 3 damage, stunned.`);
      } else {
        foe.x = bx; foe.y = by;
        const t = tileAt(region, bx, by);
        if (t === '*') { foe.hp -= 3; say(run, `You shove ${foe.name} onto the embers!`); }
        else if (t === 'i') { foe.stunned = 1; say(run, `You shove ${foe.name} sprawling on the ice.`); }
        else say(run, `You shove ${foe.name} back a step.`);
      }
      if (foe.hp <= 0) kill(run, foe);
    } else if (foe.guarding) {
      say(run, `${foe.name} guards: your blow glances off. Shove it (Shift+move).`);
    } else {
      const dmg = run.gear.has('hammer') ? 4 : 3;
      foe.hp -= dmg;
      say(run, `You hit ${foe.name} for ${dmg}.`);
      if (foe.hp <= 0) kill(run, foe);
    }
    endTurn(run);
    return run;
  }

  const t = tileAt(region, nx, ny);
  if (t === 'x') {
    if (!run.gear.has('rope')) { say(run, 'The span is broken. Without a climbing rope, this is death. Find one (region 3).'); return run; }
    say(run, 'You rope across the broken span.');
  } else if (SOLID.has(t)) {
    say(run, t === ' ' ? 'The chasm. No.' : 'Rock bars the way.');
    return run;
  }
  p.x = nx; p.y = ny;

  const door = region.doors.find((d) => d.x === nx && d.y === ny);
  if (door) { travel(run, door); endTurn(run); return run; }
  if (t === '>' && run.region === 0) {
    if (run.objectiveDone) {
      run.over = 'won';
      run.banner = 'YOU CAME BACK DOWN';
      say(run, 'Trailhead. The quest is done and the pass lets you go.');
      return run;
    }
    say(run, 'The trail home. Not yet: the quest is undone.');
  }
  pickUp(run);
  terrainAfterMove(run);
  endTurn(run);
  return run;
}

export function outcome(run) {
  const quest = run.world.quest.title;
  if (run.over === 'won') return `Outcome: WON — ${quest}, back down in ${run.turn} turns, ${run.player.hp} HP left.`;
  if (run.over === 'dead') return `Outcome: DIED — fell in region ${run.region + 1} on turn ${run.turn}. Death ends the run.`;
  return '';
}
