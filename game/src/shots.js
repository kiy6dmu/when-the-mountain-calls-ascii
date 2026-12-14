// Screenshot scenes (?shot=cover|encounter|return|end): each stages a
// real run state through the same rules, so the frame is the game itself.
import { planIntents, takeTurn } from './rules.js';

function place(run, region, x, y) {
  run.region = region;
  run.world.regions[region].visited = true;
  run.player.x = x;
  run.player.y = y;
}

export function stageShot(run, name) {
  if (name === 'encounter') {
    // Shale Gallery: a wolf about to lunge, a goat guarding, shale above.
    run.gear.add('crampons');
    run.clueRead = true;
    place(run, 2, 16, 10);
    const region = run.world.regions[2];
    region.enemies = [
      { kind: 'wolf', glyph: 'w', name: 'Wolf', x: 18, y: 10, hp: 4, maxHp: 4, dmg: 2, intent: 'lunge', intentDir: { x: -1, y: 0 }, stunned: 0, guarding: false },
      { kind: 'goat', glyph: 'g', name: 'Crag Goat', x: 16, y: 8, hp: 5, maxHp: 5, dmg: 1, intent: 'guard', intentDir: null, stunned: 0, guarding: true },
    ];
    run.log = [
      'Dust gathers: shale will fall near you next turn. Move!',
      'The wolf will lunge onto the red tile. The goat guards its front.',
      'Sidestep, brace (B), shove (Shift+move), or throw a stone (F)?',
    ];
    planIntents(run);
    // Keep the staged intents exactly as set for the frame.
    region.enemies[0].intent = 'lunge';
    region.enemies[0].intentDir = { x: -1, y: 0 };
    region.enemies[1].intent = 'guard';
    region.enemies[1].guarding = true;
    return;
  }
  if (name === 'return') {
    // After the quest: Ember Hollow in the storm, pass changed.
    run.gear.add('crampons'); run.gear.add('rope');
    run.gear.add('lantern'); run.gear.add('hammer');
    run.clueRead = true;
    run.objectiveDone = true;
    run.returning = true;
    run.banner = 'THE PASS HAS CHANGED — GET BACK DOWN';
    place(run, 5, 16, 10);
    for (const region of run.world.regions) region.changed = true;
    run.log = [
      'Storm rises. Ice melts, embers spread, the bridge sways.',
      'Return wraiths hunt the way down. Region 1 exit (>) is home.',
    ];
    planIntents(run);
    return;
  }
  if (name === 'end') {
    // A finished run: quest done, back at the trailhead.
    run.gear.add('crampons'); run.gear.add('rope'); run.gear.add('lantern');
    run.clueRead = true;
    run.objectiveDone = true;
    run.returning = true;
    run.turn = 214;
    run.kills = 7;
    run.player.hp = 9;
    place(run, 0, 4, 10);
    takeTurn(run, { dx: -1, dy: 0 }); // step onto > and win, by the rules
    return;
  }
  // Cover: Goat Steps with the clue read and crampons in hand.
  run.gear.add('crampons');
  run.clueRead = true;
  place(run, 1, 14, 10);
  run.log = [
    'Took the Crampons: cross black ice without sliding.',
    'The clue stone tells the truth. Nine regions, one quest, come back.',
  ];
  planIntents(run);
}
