'use strict';
/* BRACKISH — one brackish creek, one evening, one ledger.
   Every number the evening runs on lives here so the sim, the renderer and the
   headless tests all read the same contract. */
var BRACKISH = window.BRACKISH || (window.BRACKISH = {});

BRACKISH.W = 1600;
BRACKISH.H = 900;
BRACKISH.PLAY_W = 1280;          /* playfield 0..1280, ledger 1288..1600 */
BRACKISH.LEDGER_X = 1288;
BRACKISH.WATERLINE = 300;
BRACKISH.RUN_SECONDS = 180;      /* 17:00 -> 19:00, compressed */
BRACKISH.QUOTA = 350;            /* gross DAY VALUE target, never decreases */

/* Strata: where a fish lives is where its money is. */
BRACKISH.STRATA = [
  { id: 'surface', name: 'SURFACE',  y0: 300, y1: 495, labelY: 392 },
  { id: 'salt',    name: 'SALT LINE', y0: 495, y1: 565, labelY: 530 },
  { id: 'deep',    name: 'DEEP MUD', y0: 565, y1: 900, labelY: 700 }
];

/* Six species. value = coins added to DAY VALUE. reel = fight distance
   closed per second while holding in the safe zone. fight = how hard the
   species pulls tension upward while you reel. */
BRACKISH.SPECIES = {
  mullet:    { id: 'mullet',    name: 'Mullet',     value: 20, stratum: 'surface', len: 118, reel: 26, fight: 0.72,
               body: ['#D8E4DC', '#7FA39B'], back: '#33544E', accent: '#E8C96A', weight: 30 },
  drum:      { id: 'drum',      name: 'Drum',       value: 32, stratum: 'surface', len: 138, reel: 22, fight: 0.85,
               body: ['#E4D3AC', '#A98B54'], back: '#5C4A2A', accent: '#3A2E1A', weight: 24 },
  catfish:   { id: 'catfish',   name: 'Catfish',    value: 40, stratum: 'deep',    len: 150, reel: 20, fight: 0.95,
               body: ['#9DB4B8', '#4E6E76'], back: '#24383E', accent: '#D9E6E2', weight: 26 },
  flounder:  { id: 'flounder',  name: 'Flounder',   value: 52, stratum: 'deep',    len: 142, reel: 18, fight: 1.0,
               body: ['#C9B18A', '#7A6242'], back: '#4A3A24', accent: '#EFE0BC', weight: 18 },
  amberjack: { id: 'amberjack', name: 'Amber Jack', value: 68, stratum: 'salt',    len: 168, reel: 16, fight: 1.12,
               body: ['#E8D9A8', '#B08A3E'], back: '#6B4E1E', accent: '#FFF0C0', weight: 16 },
  tarpon:    { id: 'tarpon',    name: 'Tarpon',     value: 96, stratum: 'salt',    len: 230, reel: 13, fight: 1.28,
               body: ['#C9D8D6', '#638C8B'], back: '#21454A', accent: '#F4C86A', weight: 10 }
};
BRACKISH.SPECIES_ORDER = ['mullet', 'drum', 'catfish', 'flounder', 'amberjack', 'tarpon'];

/* The shop sells exactly two decisions. Braided widens the safe tension zone
   and turns the line gold; the Glow Jig buys reaction time and pulls the
   Salt Line toward your hook. */
BRACKISH.SHOP = [
  { id: 'braided', key: '1', name: 'Braided Line', price: 60,
    blurb: 'Safe zone 26-78 · reel +22% · gold line' },
  { id: 'glow',    key: '2', name: 'Glow Jig',     price: 90,
    blurb: 'Hook window 1.05s · Salt Line bites x1.8' }
];

/* Fight tuning, straight from the design contract. */
BRACKISH.FIGHT = {
  startTension: 40,
  zoneLo: 35, zoneHi: 72,          /* plain line safe zone */
  braidedLo: 26, braidedHi: 78,    /* braided safe zone */
  holdRise: 34,                    /* tension %/s while holding */
  braidedHoldRise: 26,
  surgeHoldRise: 58,               /* holding through a SURGE */
  releaseFall: 30,                 /* tension %/s while released */
  surgeEvery: [2.2, 3.8],          /* seconds between surges */
  surgeLength: 0.9,
  snapAt: 100, snapHold: 0.25,     /* pinned at 100 this long = snapped */
  slipAt: 0, slipHold: 1.2,        /* slack at 0 this long = slipped */
  braidedReelMul: 1.22
};

BRACKISH.BITE = {
  window: 0.75, glowWindow: 1.05,
  timer: [1.8, 4.2], firstTimer: 1.2, nearPx: 68
};

/* Sky keyframes across the evening: t=0 is 17:00, t=1 is 19:00. */
BRACKISH.SKY = [
  { t: 0.00, top: '#F0A45A', bot: '#D96E3C' },
  { t: 0.50, top: '#DF7742', bot: '#9E3B2E' },
  { t: 0.76, top: '#8E444D', bot: '#3E2742' },
  { t: 0.93, top: '#182438', bot: '#0A111D' },
  { t: 1.00, top: '#101B2C', bot: '#070E18' }
];

BRACKISH.COLORS = {
  surface: ['#184C52', '#11383E'],
  salt: 'rgba(232,174,70,0.26)',
  saltCurrent: '#FFD98A',
  deep: ['#0A2228', '#061519'],
  silhouette: '#121B1D',
  rim: '#F5B76B',
  horizon: '#F5C97B',
  lineShadow: 'rgba(8,18,22,0.55)',
  lineCore: '#FFF8E1',
  lineGold: '#FFE07D',
  ledger: '#E8D6B0',
  ink: '#2B2118',
  sunCore: '#FFE194',
  sunEdge: '#F5A64B'
};

/* The worked example the economy is balanced against: eight catches, both
   shop items bought, quota cleared with room to spare. The headless test
   replays exactly this sequence through the real sim. */
BRACKISH.EXAMPLE_CATCHES = ['mullet', 'drum', 'catfish', 'amberjack',
                            'tarpon', 'flounder', 'drum', 'amberjack'];
