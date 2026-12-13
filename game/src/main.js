'use strict';
/* BRACKISH boot + input. Keyboard and mouse, one canvas, no network.
   ?seed=N makes the evening deterministic; ?scene=1..4 poses the four
   screenshot moments through the real engine (paused, still rendered). */
(function () {
  var params = new URLSearchParams(location.search);
  var seed = params.has('seed') ? parseInt(params.get('seed'), 10) : 20261213;
  var scene = params.has('scene') ? parseInt(params.get('scene'), 10) : 0;

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');

  function fit() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = 1600 * dpr;
    canvas.height = 900 * dpr;
    canvas.style.width = '100vw';
    canvas.style.height = '56.25vw';
    if (window.innerHeight < window.innerWidth * 0.5625) {
      canvas.style.height = '100vh';
      canvas.style.width = '177.78vh';
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', fit);
  fit();

  var g = BRACKISH.newGame(seed);
  if (scene >= 1 && scene <= 4) BRACKISH.preset(g, scene);
  window.__brackish = g; /* handy for playtesting in the console */

  function toGame(ev) {
    var r = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - r.left) / r.width * 1600,
      y: (ev.clientY - r.top) / r.height * 900
    };
  }

  function press() {
    if (g.state === 'BITE') { BRACKISH.hookSet(g); return; }
    if (g.state === 'FIGHT') { g.holding = true; return; }
    if (g.state === 'IDLE' && !g.over) { g.charging = true; g.charge = 0; }
  }
  function release() {
    if (g.state === 'FIGHT') g.holding = false;
    if (g.charging && g.state === 'IDLE') BRACKISH.startCast(g);
    g.charging = false;
  }

  canvas.addEventListener('mousemove', function (ev) {
    var p = toGame(ev);
    if (p.x < BRACKISH.PLAY_W) g.aimX = BRACKISH.clamp(p.x, 460, 1120);
  });
  canvas.addEventListener('mousedown', function (ev) {
    var p = toGame(ev);
    /* Ledger clicks: tabs and BUY buttons. */
    if (p.x >= BRACKISH.LEDGER_X) {
      if (p.y >= 232 && p.y <= 272) {
        g.tab = p.x < BRACKISH.LEDGER_X + 157 ? 'LOG' : 'SHOP';
        return;
      }
      if (g.tab === 'SHOP') {
        for (var i = 0; i < BRACKISH.SHOP.length; i++) {
          var by = 330 + i * 152 + 82;
          if (p.y >= by && p.y <= by + 38 && p.x >= 1600 - 128) {
            BRACKISH.buy(g, BRACKISH.SHOP[i].id);
            return;
          }
        }
      }
      return;
    }
    press();
  });
  window.addEventListener('mouseup', release);
  canvas.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });

  var keysDown = {};
  window.addEventListener('keydown', function (ev) {
    var k = ev.key.toLowerCase();
    if (['tab', ' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].indexOf(k) >= 0) {
      ev.preventDefault();
    }
    if (keysDown[k]) return;
    keysDown[k] = true;
    if (k === ' ') press();
    else if (k === 'tab') g.tab = g.tab === 'LOG' ? 'SHOP' : 'LOG';
    else if (k === 'b') g.tab = 'SHOP';
    else if (k === 'l') g.tab = 'LOG';
    else if (k === '1') BRACKISH.buy(g, 'braided');
    else if (k === '2') BRACKISH.buy(g, 'glow');
    else if (k === 'r') {
      var fresh = BRACKISH.newGame(seed);
      for (var key in fresh) g[key] = fresh[key];
      g.cash = fresh.cash;
    }
  });
  window.addEventListener('keyup', function (ev) {
    var k = ev.key.toLowerCase();
    keysDown[k] = false;
    if (k === ' ') release();
  });

  var last = performance.now();
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    /* W/S (or arrows) work the jig depth while it sinks. */
    if (keysDown['w'] || keysDown['arrowup']) g.depthBias = BRACKISH.clamp(g.depthBias - 190 * dt, -190, 210);
    if (keysDown['s'] || keysDown['arrowdown']) g.depthBias = BRACKISH.clamp(g.depthBias + 190 * dt, -190, 210);
    BRACKISH.step(g, dt);
    BRACKISH.render(ctx, g);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
