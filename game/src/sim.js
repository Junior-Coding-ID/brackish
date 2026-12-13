'use strict';
/* BRACKISH simulation: the whole evening as a state machine.
   IDLE -> CASTING -> SINKING -> BITE -> FIGHT -> LANDING -> IDLE ... -> MODAL
   No DOM, no canvas: the renderer only reads this state, and the headless
   tests drive it directly. Deterministic under ?seed=N (mulberry32). */
var BRACKISH = window.BRACKISH || (window.BRACKISH = {});

function mulberry32(seed) {
  var a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    var t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
BRACKISH.mulberry32 = mulberry32;

function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
BRACKISH.clamp = clamp;

BRACKISH.newGame = function (seed) {
  var rng = mulberry32(seed == null ? 20261213 : seed);
  var g = {
    seed: seed == null ? 20261213 : seed,
    rng: rng,
    state: 'IDLE',           /* IDLE CASTING SINKING BITE FIGHT LANDING MODAL */
    elapsed: 0,              /* seconds into the 180s evening */
    anim: 0,                 /* free-running clock for water/bobbing */
    paused: false,           /* screenshot presets freeze the evening */
    tab: 'LOG',              /* LOG | SHOP */
    dayValue: 0,             /* gross, never decreases */
    spent: 0,
    catches: [],             /* {species, value, stratum, clock} */
    owned: { braided: false, glow: false },
    aimX: 840,
    charging: false, charge: 0,
    hook: { x: 445, y: 300, vx: 0, vy: 0 },
    castT: 0, castFrom: null, castTo: null,
    sinkT: 0, biteTimer: 0, biteT: 0, firstCast: true,
    depthBias: 0,            /* W/S nudges the jig up/down */
    fish: null,              /* the fish on (or near) the hook */
    fight: null,             /* {distance, tension, surgeIn, surgeT, snapT, slipT} */
    landingT: 0, lastCatch: null,
    message: '', messageT: 0,
    splash: [],              /* {x,y,t} rings */
    holding: false,
    over: false
  };
  g.cash = function () { return g.dayValue - g.spent; };
  return g;
};

BRACKISH.clockOf = function (elapsed) {
  var mins = 17 * 60 + (elapsed / BRACKISH.RUN_SECONDS) * 120;
  mins = Math.min(mins, 19 * 60);
  var hh = Math.floor(mins / 60), mm = Math.floor(mins % 60);
  return (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm;
};

BRACKISH.stratumAt = function (y) {
  if (y < 495) return 'surface';
  if (y <= 565) return 'salt';
  return 'deep';
};

BRACKISH.zoneOf = function (g) {
  var F = BRACKISH.FIGHT;
  return g.owned.braided ? [F.braidedLo, F.braidedHi] : [F.zoneLo, F.zoneHi];
};

function say(g, text) { g.message = text; g.messageT = 2.6; }

/* Pick the species that finds the jig: the stratum the hook hangs in decides
   the menu, weights decide the plate. Glow Jig pulls Salt Line fish 1.8x. */
BRACKISH.pickSpecies = function (g, stratum) {
  var pool = [], total = 0, i, sp;
  for (i = 0; i < BRACKISH.SPECIES_ORDER.length; i++) {
    sp = BRACKISH.SPECIES[BRACKISH.SPECIES_ORDER[i]];
    if (sp.stratum !== stratum) continue;
    var w = sp.weight;
    if (g.owned.glow && stratum === 'salt') w *= 1.8;
    pool.push([sp, w]); total += w;
  }
  var roll = g.rng() * total;
  for (i = 0; i < pool.length; i++) {
    roll -= pool[i][1];
    if (roll <= 0) return pool[i][0];
  }
  return pool[pool.length - 1][0];
};

BRACKISH.buy = function (g, id) {
  var item = null, i;
  for (i = 0; i < BRACKISH.SHOP.length; i++) if (BRACKISH.SHOP[i].id === id) item = BRACKISH.SHOP[i];
  if (!item || g.owned[id]) return false;
  if (g.cash() < item.price) { say(g, 'Not enough cash for ' + item.name + ' yet.'); return false; }
  g.spent += item.price;
  g.owned[id] = true;
  say(g, item.name + ' bought — ' + item.blurb + '.');
  return true;
};

/* Record a landed fish. The only place DAY VALUE ever moves, and it only
   moves up: quota is judged on the gross worth of the day. */
BRACKISH.recordCatch = function (g, speciesId) {
  var sp = BRACKISH.SPECIES[speciesId];
  var entry = {
    n: g.catches.length + 1, species: sp.id, name: sp.name,
    value: sp.value, stratum: sp.stratum, clock: BRACKISH.clockOf(g.elapsed)
  };
  g.catches.push(entry);
  g.dayValue += sp.value;
  g.lastCatch = entry;
  return entry;
};

BRACKISH.startCast = function (g) {
  if (g.state !== 'IDLE' || g.over) return;
  var power = clamp(g.charge, 0.08, 1);
  var targetX = clamp(460 + power * (1120 - 460) * 0.55 + (g.aimX - 460) * 0.45, 460, 1120);
  g.state = 'CASTING';
  g.castT = 0;
  g.castFrom = { x: 445, y: 130 };
  g.castTo = { x: targetX, y: BRACKISH.WATERLINE + 6 };
  g.charging = false; g.charge = 0;
  g.fish = null; g.fight = null;
};

function startSinking(g) {
  g.state = 'SINKING';
  g.sinkT = 0;
  g.hook.x = g.castTo.x; g.hook.y = BRACKISH.WATERLINE + 8;
  g.splash.push({ x: g.hook.x, y: BRACKISH.WATERLINE, t: 0 });
  var B = BRACKISH.BITE;
  g.biteTimer = g.firstCast ? B.firstTimer
    : B.timer[0] + g.rng() * (B.timer[1] - B.timer[0]);
  g.firstCast = false;
}

function startBite(g) {
  var stratum = BRACKISH.stratumAt(g.hook.y);
  var sp = BRACKISH.pickSpecies(g, stratum);
  g.fish = {
    species: sp.id, x: g.hook.x + 150, y: g.hook.y + 14,
    rot: 0.12, flip: false, thrash: g.rng() * 6.28
  };
  g.state = 'BITE';
  g.biteT = g.owned.glow ? BRACKISH.BITE.glowWindow : BRACKISH.BITE.window;
}

BRACKISH.hookSet = function (g) {
  if (g.state !== 'BITE' || !g.fish) return false;
  var F = BRACKISH.FIGHT;
  g.state = 'FIGHT';
  g.fight = {
    distance: 100, tension: F.startTension,
    surgeIn: F.surgeEvery[0] + g.rng() * (F.surgeEvery[1] - F.surgeEvery[0]),
    surgeT: 0, snapT: 0, slipT: 0
  };
  say(g, 'Hooked — ' + BRACKISH.SPECIES[g.fish.species].name + '! Hold to reel, release on SURGE.');
  return true;
};

function loseFish(g, why) {
  say(g, why);
  g.fish = null; g.fight = null;
  g.state = 'IDLE';
  g.hook.x = 445; g.hook.y = BRACKISH.WATERLINE;
  if (g.elapsed >= BRACKISH.RUN_SECONDS) finishDay(g);
}

function landFish(g) {
  var entry = BRACKISH.recordCatch(g, g.fish.species);
  g.state = 'LANDING';
  g.landingT = 2.0;
  g.splash.push({ x: 660, y: BRACKISH.WATERLINE, t: 0 });
  g.splash.push({ x: 600, y: BRACKISH.WATERLINE, t: 0.15 });
  say(g, entry.name + ' landed — +' + entry.value + ' to the day.');
}

function finishDay(g) {
  g.state = 'MODAL';
  g.over = true;
  g.fish = null; g.fight = null;
}
BRACKISH.finishDay = finishDay;

/* One fixed step of the evening. dt in seconds. */
BRACKISH.step = function (g, dt) {
  g.anim += dt;
  if (g.messageT > 0) g.messageT -= dt;
  for (var i = g.splash.length - 1; i >= 0; i--) {
    g.splash[i].t += dt;
    if (g.splash[i].t > 1.4) g.splash.splice(i, 1);
  }
  if (g.paused || g.state === 'MODAL') return;

  /* The clock only stops for a fish already on: LAST FISH grace. */
  var grace = (g.state === 'FIGHT' || g.state === 'LANDING' || g.state === 'BITE');
  if (!grace || g.elapsed < BRACKISH.RUN_SECONDS) {
    g.elapsed = Math.min(BRACKISH.RUN_SECONDS, g.elapsed + dt);
  }
  if (g.elapsed >= BRACKISH.RUN_SECONDS && !grace) { finishDay(g); return; }

  if (g.charging && g.state === 'IDLE') {
    g.charge = clamp(g.charge + dt * 0.85, 0, 1);
  }

  switch (g.state) {
    case 'CASTING': {
      g.castT += dt / 0.45;
      var t = clamp(g.castT, 0, 1);
      g.hook.x = g.castFrom.x + (g.castTo.x - g.castFrom.x) * t;
      g.hook.y = g.castFrom.y + (g.castTo.y - g.castFrom.y) * t
        - Math.sin(t * Math.PI) * 150;
      if (g.castT >= 1) startSinking(g);
      break;
    }
    case 'SINKING': {
      g.sinkT += dt;
      /* The jig breathes: falls, lifts, falls — the -125/+115 px/s jigging
         rhythm that makes a fish look twice. W/S bias the depth band. */
      var phase = (g.sinkT % 1.6) / 1.6;
      var jigVy = phase < 0.45 ? 115 : -125;
      var targetY = clamp(530 + g.depthBias, 340, 740);
      g.hook.y += jigVy * dt + (targetY - g.hook.y) * dt * 0.55;
      g.hook.y = clamp(g.hook.y, 322, 765);
      g.hook.x += Math.sin(g.anim * 0.9) * 6 * dt;
      g.biteTimer -= dt;
      if (g.biteTimer <= 0) startBite(g);
      break;
    }
    case 'BITE': {
      g.biteT -= dt;
      if (g.fish) {
        /* The fish slides in until its mouth is on the hook. */
        g.fish.x += (g.hook.x - g.fish.x) * Math.min(1, dt * 7);
        g.fish.y += (g.hook.y - g.fish.y) * Math.min(1, dt * 7);
        g.fish.thrash += dt * 9;
      }
      if (g.biteT <= 0) loseFish(g, 'Too slow — it felt the hook and left.');
      break;
    }
    case 'FIGHT': {
      var f = g.fight, sp = BRACKISH.SPECIES[g.fish.species], F = BRACKISH.FIGHT;
      var surging = f.surgeT > 0;
      if (surging) f.surgeT -= dt;
      else {
        f.surgeIn -= dt;
        if (f.surgeIn <= 0) {
          f.surgeT = F.surgeLength;
          f.surgeIn = F.surgeEvery[0] + g.rng() * (F.surgeEvery[1] - F.surgeEvery[0]);
        }
      }
      var zone = BRACKISH.zoneOf(g);
      var inZone = f.tension >= zone[0] && f.tension <= zone[1];
      if (g.holding) {
        var rise = surging ? F.surgeHoldRise
          : (g.owned.braided ? F.braidedHoldRise : F.holdRise) * sp.fight;
        f.tension += rise * dt;
        var rate = sp.reel * (g.owned.braided ? F.braidedReelMul : 1)
          * (inZone ? 1 : 0.45) * (surging ? 0.35 : 1);
        f.distance -= rate * dt;
      } else {
        f.tension -= F.releaseFall * dt;
        if (surging) f.distance += 4.5 * dt; /* it takes line on the surge */
      }
      f.tension = clamp(f.tension, 0, 100);
      f.snapT = f.tension >= F.snapAt ? f.snapT + dt : 0;
      f.slipT = f.tension <= F.slipAt ? f.slipT + dt : 0;
      /* The fish is dragged up the strata toward the dock as distance dies. */
      var k = 1 - clamp(f.distance, 0, 100) / 100;
      g.fish.x = 880 - k * 320 + Math.sin(g.anim * 2.1) * 14;
      g.fish.y = 545 - k * 215 + Math.sin(g.anim * 3.4) * 10;
      g.fish.rot = 0.35 - k * 0.5 + Math.sin(g.anim * 5) * 0.08;
      g.hook.x = g.fish.x; g.hook.y = g.fish.y;
      if (f.snapT >= F.snapHold) { loseFish(g, 'SNAP — the line parted at full tension.'); break; }
      if (f.slipT >= F.slipHold) { loseFish(g, 'Slack line — the hook slipped free.'); break; }
      if (f.distance <= 0) landFish(g);
      break;
    }
    case 'LANDING': {
      g.landingT -= dt;
      if (g.fish) {
        g.fish.x = 560; g.fish.y = 292 + Math.sin(g.anim * 6) * 4;
        g.fish.rot = -0.18 + Math.sin(g.anim * 7) * 0.06;
        g.hook.x = g.fish.x; g.hook.y = g.fish.y;
      }
      if (g.landingT <= 0) {
        g.fish = null; g.fight = null;
        g.state = 'IDLE';
        g.hook.x = 445; g.hook.y = BRACKISH.WATERLINE;
        if (g.elapsed >= BRACKISH.RUN_SECONDS) finishDay(g);
      }
      break;
    }
  }
};

/* Screenshot presets: the same engine, posed at four honest moments of one
   evening. The ledger numbers are the worked example, caught in order. */
BRACKISH.preset = function (g, scene) {
  var CLOCKS = ['17:09', '17:23', '17:36', '17:48', '18:02', '18:19', '18:37', '18:52'];
  function stock(ids, spent, owned) {
    g.catches = []; g.dayValue = 0;
    for (var i = 0; i < ids.length; i++) {
      BRACKISH.recordCatch(g, ids[i]).clock = CLOCKS[i];
    }
    g.spent = spent; g.owned = owned;
  }
  g.paused = true;
  if (scene === 1) {           /* FIGHT, 17:56, tarpon on the Salt Line */
    g.elapsed = 84; g.anim = 84; g.tab = 'LOG';
    stock(['mullet', 'drum', 'catfish', 'amberjack'], 60, { braided: true, glow: false });
    g.state = 'FIGHT'; g.holding = true;
    g.fish = { species: 'tarpon', x: 840, y: 528, rot: 0.35, flip: false, thrash: 1.2 };
    g.hook = { x: 840, y: 528, vx: 0, vy: 0 };
    g.fight = { distance: 62, tension: 54, surgeIn: 1.4, surgeT: 0, snapT: 0, slipT: 0 };
    say(g, 'Tarpon on the Salt Line — hold to reel, release on SURGE.');
  } else if (scene === 2) {    /* LANDING, 18:02, catch card +96 */
    g.elapsed = 93; g.anim = 93; g.tab = 'LOG';
    stock(['mullet', 'drum', 'catfish', 'amberjack', 'tarpon'], 60, { braided: true, glow: false });
    g.state = 'LANDING'; g.landingT = 1.6;
    g.fish = { species: 'tarpon', x: 560, y: 292, rot: -0.18, flip: false, thrash: 2.0 };
    g.hook = { x: 560, y: 292, vx: 0, vy: 0 };
    g.splash = [{ x: 660, y: 300, t: 0.25 }, { x: 590, y: 300, t: 0.45 }, { x: 735, y: 300, t: 0.1 }];
    say(g, 'Tarpon landed — +96 to the day.');
  } else if (scene === 3) {    /* BITE, 18:32, HOOK NOW over the shop */
    g.elapsed = 138; g.anim = 138; g.tab = 'SHOP';
    stock(['mullet', 'drum', 'catfish', 'amberjack', 'tarpon', 'flounder'], 60, { braided: true, glow: false });
    g.state = 'BITE'; g.biteT = 0.62;
    g.hook = { x: 880, y: 530, vx: 0, vy: 0 };
    g.fish = { species: 'amberjack', x: 884, y: 532, rot: 0.1, flip: false, thrash: 0.6 };
    say(g, 'Something gold is mouthing the jig…');
  } else if (scene === 4) {    /* 19:00, WHAT THE DAY WAS WORTH */
    g.elapsed = 180; g.anim = 180; g.tab = 'LOG';
    stock(BRACKISH.EXAMPLE_CATCHES.slice(), 150, { braided: true, glow: true });
    g.state = 'MODAL'; g.over = true;
    g.hook = { x: 445, y: 300, vx: 0, vy: 0 };
  }
  g.messageT = 99;
  return g;
};
