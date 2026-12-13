'use strict';
/* Headless sim tests: node tests/sim.test.js
   Loads the real game config + sim (classic scripts) into a vm sandbox and
   drives the evening without a browser. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert');

const root = path.join(__dirname, '..');
const sandbox = { console };
sandbox.window = sandbox;
vm.createContext(sandbox);
for (const f of ['game/src/config.js', 'game/src/sim.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), sandbox, { filename: f });
}
const B = sandbox.BRACKISH;
assert(B, 'BRACKISH namespace loaded');

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log('ok -', name);
}

check('economy: 8 example catches = 408, spent 150, cash 258', () => {
  const g = B.newGame(1);
  for (const id of B.EXAMPLE_CATCHES) B.recordCatch(g, id);
  assert.strictEqual(g.dayValue, 408);
  assert.strictEqual(g.catches.length, 8);
  assert.strictEqual(B.buy(g, 'braided'), true);
  assert.strictEqual(B.buy(g, 'glow'), true);
  assert.strictEqual(g.spent, 150);
  assert.strictEqual(g.cash(), 258);
  assert.strictEqual(g.dayValue, 408, 'spending never lowers DAY VALUE');
  assert(g.dayValue >= B.QUOTA, 'quota met');
});

check('economy: screenshot ledger progression 160 -> 256 -> 308 -> 408', () => {
  const g = B.newGame(2);
  const sums = [];
  for (const id of B.EXAMPLE_CATCHES) { B.recordCatch(g, id); sums.push(g.dayValue); }
  assert.deepStrictEqual(sums, [20, 52, 92, 160, 256, 308, 340, 408]);
});

check('shop: cannot buy twice or without cash', () => {
  const g = B.newGame(3);
  assert.strictEqual(B.buy(g, 'braided'), false, 'no cash yet');
  B.recordCatch(g, 'tarpon');
  assert.strictEqual(B.buy(g, 'braided'), true);
  assert.strictEqual(B.buy(g, 'braided'), false, 'already owned');
  assert.strictEqual(g.cash(), 36);
});

check('clock: 0s=17:00, 84s=17:56, 180s=19:00', () => {
  assert.strictEqual(B.clockOf(0), '17:00');
  assert.strictEqual(B.clockOf(84), '17:56');
  assert.strictEqual(B.clockOf(93), '18:02');
  assert.strictEqual(B.clockOf(138), '18:32');
  assert.strictEqual(B.clockOf(180), '19:00');
});

check('strata + tension zones', () => {
  assert.strictEqual(B.stratumAt(400), 'surface');
  assert.strictEqual(B.stratumAt(530), 'salt');
  assert.strictEqual(B.stratumAt(700), 'deep');
  const g = B.newGame(4);
  assert.deepStrictEqual([...B.zoneOf(g)], [35, 72]);
  g.owned.braided = true;
  assert.deepStrictEqual([...B.zoneOf(g)], [26, 78]);
});

check('full loop: cast -> sink -> bite -> hook -> fight -> landing', () => {
  const g = B.newGame(42);
  g.aimX = 880; g.charge = 0.8;
  B.startCast(g);
  assert.strictEqual(g.state, 'CASTING');
  let guard = 0;
  while (g.state !== 'BITE' && guard++ < 60 * 30) B.step(g, 1 / 60);
  assert.strictEqual(g.state, 'BITE', 'a fish eventually bites');
  assert.strictEqual(B.hookSet(g), true);
  assert.strictEqual(g.state, 'FIGHT');
  // Play the fight properly: hold in the zone, release on surge / too hot.
  guard = 0;
  while (g.state === 'FIGHT' && guard++ < 60 * 60) {
    const zone = B.zoneOf(g);
    g.holding = g.fight.surgeT <= 0 && g.fight.tension < zone[1] - 4;
    if (g.fight.tension < zone[0] + 6) g.holding = true;
    B.step(g, 1 / 60);
  }
  assert.strictEqual(g.state, 'LANDING', 'fish landed, got ' + g.state);
  assert.strictEqual(g.catches.length, 1);
  assert(g.dayValue > 0);
  guard = 0;
  while (g.state === 'LANDING' && guard++ < 60 * 10) B.step(g, 1 / 60);
  assert.strictEqual(g.state, 'IDLE');
});

check('fight: holding through everything snaps or lands, never hangs', () => {
  const g = B.newGame(7);
  g.state = 'BITE';
  g.fish = { species: 'tarpon', x: 840, y: 528, rot: 0.35, flip: false, thrash: 0 };
  g.hook = { x: 840, y: 528, vx: 0, vy: 0 };
  assert.strictEqual(B.hookSet(g), true);
  g.holding = true;
  let guard = 0;
  while (g.state === 'FIGHT' && guard++ < 60 * 120) B.step(g, 1 / 60);
  assert(g.state === 'IDLE' || g.state === 'LANDING', 'fight resolved: ' + g.state);
});

check('bite window expires if you sleep on it', () => {
  const g = B.newGame(9);
  g.state = 'BITE'; g.biteT = 0.75;
  g.fish = { species: 'mullet', x: 900, y: 420, rot: 0, flip: false, thrash: 0 };
  g.hook = { x: 880, y: 420, vx: 0, vy: 0 };
  for (let i = 0; i < 90; i++) B.step(g, 1 / 60);
  assert.strictEqual(g.state, 'IDLE');
  assert.strictEqual(g.catches.length, 0);
});

check('day ends at 19:00 with modal; LAST FISH grace holds the clock', () => {
  const g = B.newGame(11);
  g.elapsed = 179.5;
  for (let i = 0; i < 120; i++) B.step(g, 1 / 60);
  assert.strictEqual(g.state, 'MODAL');
  const h = B.newGame(11);
  h.elapsed = 179.9; h.state = 'FIGHT';
  h.fish = { species: 'drum', x: 700, y: 420, rot: 0, flip: false, thrash: 0 };
  h.fight = { distance: 50, tension: 50, surgeIn: 99, surgeT: 0, snapT: 0, slipT: 0 };
  B.step(h, 1 / 60);
  assert.strictEqual(h.state, 'FIGHT', 'grace: fight continues past 19:00');
});

check('presets match the screenshot contract', () => {
  const s1 = B.preset(B.newGame(5), 1);
  assert.strictEqual(s1.state, 'FIGHT');
  assert.strictEqual(s1.dayValue, 160);
  assert.strictEqual(s1.catches.length, 4);
  assert.strictEqual(s1.fish.species, 'tarpon');
  assert.strictEqual(s1.hook.x, s1.fish.x, 'mouth on hook');
  const s2 = B.preset(B.newGame(5), 2);
  assert.strictEqual(s2.state, 'LANDING');
  assert.strictEqual(s2.dayValue, 256);
  assert.strictEqual(s2.lastCatch.value, 96);
  const s3 = B.preset(B.newGame(5), 3);
  assert.strictEqual(s3.state, 'BITE');
  assert.strictEqual(s3.dayValue, 308);
  assert.strictEqual(s3.tab, 'SHOP');
  assert.strictEqual(s3.owned.braided, true);
  assert.strictEqual(s3.owned.glow, false);
  const s4 = B.preset(B.newGame(5), 4);
  assert.strictEqual(s4.state, 'MODAL');
  assert.strictEqual(s4.dayValue, 408);
  assert.strictEqual(s4.cash(), 258);
  assert.strictEqual(s4.catches.length, 8);
});

check('deterministic under seed', () => {
  const a = B.newGame(123), b = B.newGame(123);
  const seqA = [], seqB = [];
  for (let i = 0; i < 12; i++) {
    seqA.push(B.pickSpecies(a, 'salt').id);
    seqB.push(B.pickSpecies(b, 'salt').id);
  }
  assert.deepStrictEqual(seqA, seqB);
});

console.log(`\n${passed} checks passed`);
