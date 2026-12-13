'use strict';
/* BRACKISH renderer: one canvas, painted back to front every frame.
   Sky and sun sink with the clock, the Salt Line glows where the money
   swims, and the ledger on the right is the day's account book. */
var BRACKISH = window.BRACKISH || (window.BRACKISH = {});

var C = BRACKISH.COLORS;
var clampR = BRACKISH.clamp;

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
function mix(a, b, t) {
  var A = hexRgb(a), B = hexRgb(b);
  return 'rgb(' + Math.round(A[0] + (B[0] - A[0]) * t) + ',' +
    Math.round(A[1] + (B[1] - A[1]) * t) + ',' +
    Math.round(A[2] + (B[2] - A[2]) * t) + ')';
}
function skyAt(t) {
  var K = BRACKISH.SKY;
  for (var i = 1; i < K.length; i++) {
    if (t <= K[i].t) {
      var k = (t - K[i - 1].t) / (K[i].t - K[i - 1].t);
      return { top: mix(K[i - 1].top, K[i].top, k), bot: mix(K[i - 1].bot, K[i].bot, k) };
    }
  }
  return { top: K[K.length - 1].top, bot: K[K.length - 1].bot };
}
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function text(ctx, s, x, y, font, color, align) {
  ctx.font = font; ctx.fillStyle = color;
  ctx.textAlign = align || 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}
/* Deterministic scatter so reeds, stars and bubbles never shimmer. */
function scatter(seed, n) {
  var rng = BRACKISH.mulberry32(seed), out = [];
  for (var i = 0; i < n; i++) out.push([rng(), rng(), rng()]);
  return out;
}
var STARS = scatter(777, 130);
var REEDS = scatter(4242, 46);
var BUBBLES = scatter(9911, 40);
var PLANTS = scatter(5150, 30);
var CLOUDS = scatter(31337, 7);

function drawSky(ctx, g, t) {
  var sky = skyAt(t);
  var grad = ctx.createLinearGradient(0, 0, 0, 300);
  grad.addColorStop(0, sky.top); grad.addColorStop(1, sky.bot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, BRACKISH.PLAY_W, 300);

  /* Stars arrive with the dark. */
  var starA = clampR((t - 0.72) / 0.2, 0, 1);
  if (starA > 0) {
    for (var i = 0; i < STARS.length; i++) {
      var s = STARS[i];
      ctx.globalAlpha = starA * (0.35 + s[2] * 0.65);
      ctx.fillStyle = '#FFF6DC';
      ctx.fillRect(s[0] * 1270, s[1] * 250, s[2] > 0.85 ? 3 : 2, s[2] > 0.85 ? 3 : 2);
    }
    ctx.globalAlpha = 1;
  }

  /* Sun: a fat disc sinking to the waterline, clipped by the sky. */
  var sunY = 215 + 185 * t;
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, BRACKISH.PLAY_W, 300); ctx.clip();
  var glow = ctx.createRadialGradient(940, sunY, 10, 940, sunY, 260);
  glow.addColorStop(0, 'rgba(255,225,148,0.55)');
  glow.addColorStop(1, 'rgba(255,225,148,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(640, 0, 640, 300);
  var disc = ctx.createLinearGradient(0, sunY - 84, 0, sunY + 84);
  disc.addColorStop(0, C.sunCore); disc.addColorStop(1, C.sunEdge);
  ctx.fillStyle = disc;
  ctx.beginPath(); ctx.arc(940, sunY, 84, 0, Math.PI * 2); ctx.fill();
  /* Cloud bands crossing the disc. */
  ctx.fillStyle = 'rgba(62,32,40,0.20)';
  for (var c = 0; c < CLOUDS.length; c++) {
    var cl = CLOUDS[c];
    var cx = ((cl[0] * 1400 + g.anim * (2 + cl[2] * 3)) % 1450) - 80;
    var cy = 36 + cl[1] * 190, cw = 150 + cl[2] * 240;
    ctx.beginPath();
    ctx.ellipse(cx, cy, cw / 2, 13 + cl[2] * 10, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + cw * 0.22, cy - 9, cw / 3.4, 11, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  /* Birds heading home, early evening only. */
  if (t < 0.62) {
    ctx.strokeStyle = 'rgba(30,22,26,0.75)';
    ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    for (var b = 0; b < 5; b++) {
      var bx = 560 + b * 74 + Math.sin(g.anim * 0.4 + b) * 8;
      var by = 92 + (b % 3) * 26 + Math.cos(g.anim * 0.7 + b * 2) * 5;
      var flap = Math.sin(g.anim * 6 + b * 1.7) * 5;
      ctx.beginPath();
      ctx.moveTo(bx - 13, by + flap);
      ctx.quadraticCurveTo(bx - 4, by - 5, bx, by);
      ctx.quadraticCurveTo(bx + 4, by - 5, bx + 13, by + flap);
      ctx.stroke();
    }
  }

  /* Far mangrove shore: a dark, lumpy silhouette on the horizon. */
  ctx.fillStyle = mix('#5A3428', '#0B141C', clampR(t * 1.15, 0, 1));
  ctx.beginPath();
  ctx.moveTo(300, 300);
  var bumps = [322, 348, 336, 366, 344, 372, 350, 380, 356, 388, 362, 392, 370, 386, 374, 380, 366, 372, 358, 364, 352, 356, 346, 350, 340];
  for (var m = 0; m < bumps.length; m++) {
    var mx = 300 + m * 40;
    ctx.quadraticCurveTo(mx + 14 + (m % 3) * 7, 300 - (bumps[m] - 300) * 0.62 - 8, mx + 40, 300 - (bumps[m] - 300) * 0.22);
  }
  ctx.lineTo(1280, 300); ctx.closePath(); ctx.fill();
}

function drawWater(ctx, g, t) {
  /* Surface stratum. */
  var surf = ctx.createLinearGradient(0, 300, 0, 495);
  surf.addColorStop(0, C.surface[0]); surf.addColorStop(1, C.surface[1]);
  ctx.fillStyle = surf; ctx.fillRect(0, 300, BRACKISH.PLAY_W, 195);

  /* The Salt Line: a golden seam where creek meets sea, and the money is. */
  ctx.fillStyle = '#17444A'; ctx.fillRect(0, 495, BRACKISH.PLAY_W, 70);
  ctx.fillStyle = C.salt; ctx.fillRect(0, 495, BRACKISH.PLAY_W, 70);
  var saltGrad = ctx.createLinearGradient(0, 495, 0, 565);
  saltGrad.addColorStop(0, 'rgba(255,217,138,0.20)');
  saltGrad.addColorStop(0.5, 'rgba(255,217,138,0.05)');
  saltGrad.addColorStop(1, 'rgba(255,217,138,0.16)');
  ctx.fillStyle = saltGrad; ctx.fillRect(0, 495, BRACKISH.PLAY_W, 70);
  ctx.fillStyle = 'rgba(255,217,138,0.55)';
  ctx.fillRect(0, 494, BRACKISH.PLAY_W, 2);
  ctx.fillRect(0, 564, BRACKISH.PLAY_W, 2);
  /* Current streaks drifting through the seam. */
  ctx.strokeStyle = C.saltCurrent; ctx.lineCap = 'round';
  for (var i = 0; i < 26; i++) {
    var seed = (i * 173) % 1280;
    var x = (seed + g.anim * (14 + (i % 5) * 5)) % 1340 - 30;
    var y = 503 + (i * 37) % 54;
    ctx.globalAlpha = 0.16 + (i % 4) * 0.07;
    ctx.lineWidth = 2 + (i % 3);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 34 + (i % 4) * 14, y); ctx.stroke();
  }
  ctx.globalAlpha = 1;

  /* Deep mud. */
  var deep = ctx.createLinearGradient(0, 565, 0, 900);
  deep.addColorStop(0, C.deep[0]); deep.addColorStop(1, C.deep[1]);
  ctx.fillStyle = deep; ctx.fillRect(0, 565, BRACKISH.PLAY_W, 335);

  /* Sun glitter path on the surface. */
  var glitter = clampR(1 - t * 1.25, 0, 1);
  if (glitter > 0) {
    for (var s = 0; s < 34; s++) {
      var gy = 308 + s * 5.4;
      var spread = 26 + s * 3.4;
      var gx = 940 + Math.sin(g.anim * 2.2 + s * 1.9) * spread * 0.55;
      ctx.globalAlpha = glitter * (0.5 - s * 0.011);
      ctx.fillStyle = '#FFD98A';
      ctx.fillRect(gx - spread / 2, gy, spread, 2.6);
    }
    ctx.globalAlpha = 1;
  }

  /* Light shafts early, headlamp-dark later. */
  ctx.save();
  ctx.globalAlpha = 0.07 * clampR(1 - t, 0, 1);
  ctx.fillStyle = '#FFE9B8';
  for (var r = 0; r < 5; r++) {
    ctx.beginPath();
    var rx = 620 + r * 130;
    ctx.moveTo(rx, 300); ctx.lineTo(rx + 54, 300);
    ctx.lineTo(rx - 60, 760); ctx.lineTo(rx - 140, 760);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();

  /* Seabed: mud, shells, weed. */
  ctx.fillStyle = '#0D2018';
  ctx.beginPath(); ctx.moveTo(0, 900); ctx.lineTo(0, 812);
  for (var x = 0; x <= 1280; x += 80) {
    ctx.quadraticCurveTo(x + 40, 792 + Math.sin(x * 0.011) * 14, x + 80, 806 + Math.cos(x * 0.009) * 10);
  }
  ctx.lineTo(1280, 900); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(64,140,104,0.55)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (var p = 0; p < PLANTS.length; p++) {
    var pl = PLANTS[p], px = 30 + pl[0] * 1220, ph = 42 + pl[1] * 84;
    var sway = Math.sin(g.anim * 1.1 + pl[2] * 9) * 9;
    ctx.beginPath(); ctx.moveTo(px, 826);
    ctx.quadraticCurveTo(px + sway * 0.4, 826 - ph * 0.6, px + sway, 826 - ph);
    ctx.stroke();
  }
  /* Bubbles rising through the strata. */
  ctx.strokeStyle = 'rgba(210,240,238,0.5)'; ctx.lineWidth = 1.4;
  for (var b = 0; b < BUBBLES.length; b++) {
    var bb = BUBBLES[b];
    var by = 780 - ((bb[1] * 460 + g.anim * (12 + bb[2] * 16)) % 460);
    ctx.beginPath(); ctx.arc(40 + bb[0] * 1200, by, 1.6 + bb[2] * 2.6, 0, Math.PI * 2); ctx.stroke();
  }

  /* Horizon line + surface ripple. */
  ctx.fillStyle = C.horizon; ctx.fillRect(0, 299, BRACKISH.PLAY_W, 2);
  ctx.strokeStyle = 'rgba(255,240,200,0.35)'; ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (var wx = 0; wx <= 1280; wx += 16) {
    var wy = 304 + Math.sin(wx * 0.045 + g.anim * 2.4) * 2.2;
    if (wx === 0) ctx.moveTo(wx, wy); else ctx.lineTo(wx, wy);
  }
  ctx.stroke();

  /* Stratum labels, right-hand pills. */
  var labels = [['SURFACE', 392], ['SALT LINE', 530], ['DEEP MUD', 700]];
  for (var l = 0; l < labels.length; l++) {
    var name = labels[l][0], ly = labels[l][1];
    ctx.font = '700 13px system-ui, sans-serif';
    var w = ctx.measureText(name).width + 22;
    ctx.fillStyle = name === 'SALT LINE' ? 'rgba(74,48,8,0.82)' : 'rgba(6,20,24,0.72)';
    rr(ctx, 1264 - w, ly - 13, w, 26, 13); ctx.fill();
    if (name === 'SALT LINE') { ctx.strokeStyle = 'rgba(255,217,138,0.8)'; ctx.lineWidth = 1.4; ctx.stroke(); }
    text(ctx, name, 1264 - w / 2, ly + 4.5, '700 13px system-ui, sans-serif',
      name === 'SALT LINE' ? '#FFD98A' : 'rgba(220,238,236,0.85)', 'center');
  }
}

/* One fish, drawn from anatomy: forked tail, dorsal, pectoral, gill, eye.
   Origin at the mouth so the hook can sit exactly in it; body extends +x
   before flip, so flip=true faces the fish left, toward the dock. */
function drawFish(ctx, x, y, len, rot, sp, flip, alpha) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot);
  if (flip) ctx.scale(-1, 1);
  if (alpha != null) ctx.globalAlpha = alpha;
  var h = len * 0.36;
  /* Tail fin, forked. */
  ctx.fillStyle = sp.back;
  ctx.beginPath();
  ctx.moveTo(len * 0.86, 0);
  ctx.lineTo(len * 1.08, -h * 0.52);
  ctx.quadraticCurveTo(len * 0.99, 0, len * 1.08, h * 0.52);
  ctx.closePath(); ctx.fill();
  /* Dorsal fin. */
  ctx.beginPath();
  ctx.moveTo(len * 0.34, -h * 0.44);
  ctx.quadraticCurveTo(len * 0.52, -h * 0.78, len * 0.68, -h * 0.40);
  ctx.quadraticCurveTo(len * 0.5, -h * 0.34, len * 0.34, -h * 0.44);
  ctx.fill();
  /* Body: silver flank, dark back. */
  var grad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  grad.addColorStop(0, sp.back);
  grad.addColorStop(0.38, sp.body[1]);
  grad.addColorStop(0.72, sp.body[0]);
  grad.addColorStop(1, sp.body[0]);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.10, -h * 0.52, len * 0.38, -h * 0.50);
  ctx.quadraticCurveTo(len * 0.72, -h * 0.44, len * 0.90, -h * 0.10);
  ctx.quadraticCurveTo(len * 0.93, 0, len * 0.90, h * 0.10);
  ctx.quadraticCurveTo(len * 0.72, h * 0.46, len * 0.38, h * 0.50);
  ctx.quadraticCurveTo(len * 0.10, h * 0.52, 0, 0);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(9,24,27,0.85)'; ctx.lineWidth = Math.max(1.6, len * 0.011); ctx.stroke();
  /* Scale arcs along the flank. */
  ctx.strokeStyle = 'rgba(255,255,255,0.20)'; ctx.lineWidth = 1.3;
  for (var r = 0; r < 4; r++) {
    for (var c = 0; c < 7; c++) {
      var sx = len * (0.26 + c * 0.085), sy = -h * 0.18 + r * h * 0.14;
      ctx.beginPath(); ctx.arc(sx, sy, len * 0.035, 0.25, Math.PI - 0.25); ctx.stroke();
    }
  }
  /* Lateral accent stripe. */
  ctx.strokeStyle = sp.accent; ctx.lineWidth = Math.max(2, len * 0.016);
  ctx.globalAlpha *= 0.85;
  ctx.beginPath();
  ctx.moveTo(len * 0.16, h * 0.02);
  ctx.quadraticCurveTo(len * 0.52, -h * 0.06, len * 0.88, 0);
  ctx.stroke();
  ctx.globalAlpha = alpha == null ? 1 : alpha;
  /* Pectoral fin. */
  ctx.fillStyle = sp.back;
  ctx.beginPath();
  ctx.moveTo(len * 0.24, h * 0.16);
  ctx.quadraticCurveTo(len * 0.38, h * 0.42, len * 0.30, h * 0.52);
  ctx.quadraticCurveTo(len * 0.20, h * 0.34, len * 0.24, h * 0.16);
  ctx.fill();
  /* Gill curve + eye + mouth. */
  ctx.strokeStyle = 'rgba(9,24,27,0.6)'; ctx.lineWidth = Math.max(1.6, len * 0.012);
  ctx.beginPath(); ctx.arc(len * 0.20, 0, h * 0.34, -1.15, 1.15); ctx.stroke();
  ctx.fillStyle = '#0A1416';
  ctx.beginPath(); ctx.arc(len * 0.115, -h * 0.14, Math.max(2.6, len * 0.026), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#FFF8E1';
  ctx.beginPath(); ctx.arc(len * 0.105, -h * 0.19, Math.max(1, len * 0.009), 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(9,24,27,0.9)'; ctx.lineWidth = Math.max(1.8, len * 0.013);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.05, h * 0.07, len * 0.10, h * 0.05); ctx.stroke();
  ctx.restore();
}
BRACKISH.drawFish = drawFish;

/* Ambient fish: the creek is alive even between casts. */
function drawAmbient(ctx, g) {
  var school = [
    ['mullet', 520, 408, 0.05], ['mullet', 660, 448, -0.04], ['drum', 1030, 420, 0.03],
    ['amberjack', 470, 532, 0.02], ['catfish', 760, 668, -0.03], ['flounder', 1080, 724, 0.0],
    ['mullet', 1120, 372, -0.06], ['drum', 380, 462, 0.04]
  ];
  for (var i = 0; i < school.length; i++) {
    var s = school[i], sp = BRACKISH.SPECIES[s[0]];
    var drift = Math.sin(g.anim * 0.16 + i * 1.9) * 46;
    var bob = Math.sin(g.anim * 0.9 + i * 2.4) * 6;
    var flip = Math.cos(g.anim * 0.16 + i * 1.9) < 0;
    drawFish(ctx, s[1] + drift, s[2] + bob, sp.len * 0.62, s[3] + Math.sin(g.anim * 2 + i) * 0.03, sp, flip, 0.5);
  }
}

function rodTip(g) {
  if (g.state === 'FIGHT') return { x: 462, y: 212 };
  if (g.state === 'LANDING') return { x: 448, y: 175 };
  if (g.state === 'CASTING') return { x: 470, y: 118 };
  return { x: 445, y: 130 };
}

function drawDockAndAngler(ctx, g, t) {
  /* Reeds behind the dock. */
  ctx.strokeStyle = mix('#4A2E20', '#0A1418', clampR(t * 1.2, 0, 1));
  ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  for (var i = 0; i < REEDS.length; i++) {
    var r = REEDS[i], x = r[0] * 330 - 10, h = 66 + r[1] * 92;
    ctx.beginPath(); ctx.moveTo(x, 308);
    ctx.quadraticCurveTo(x + Math.sin(g.anim + r[2] * 8) * 4, 308 - h * 0.6, x + (r[2] - 0.5) * 22, 308 - h);
    ctx.stroke();
  }
  /* Pilings + deck. */
  ctx.fillStyle = C.silhouette;
  [45, 145, 240].forEach(function (px) { ctx.fillRect(px - 9, 262, 18, 150); });
  ctx.fillRect(0, 262, 270, 18);
  ctx.fillStyle = 'rgba(245,183,107,0.5)';
  ctx.fillRect(0, 262, 270, 3);
  /* Plank seams. */
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  for (var px2 = 34; px2 < 270; px2 += 34) ctx.fillRect(px2, 265, 2, 15);
  /* Bucket + lantern on the deck. */
  ctx.fillStyle = C.silhouette;
  ctx.beginPath();
  ctx.moveTo(96, 262); ctx.lineTo(102, 232); ctx.lineTo(130, 232); ctx.lineTo(136, 262);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = C.silhouette; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(116, 232, 13, Math.PI, 0); ctx.stroke();
  var lampGlow = 0.25 + t * 0.75;
  var lg = ctx.createRadialGradient(252, 240, 2, 252, 240, 66);
  lg.addColorStop(0, 'rgba(255,214,130,' + (0.75 * lampGlow) + ')');
  lg.addColorStop(1, 'rgba(255,214,130,0)');
  ctx.fillStyle = lg; ctx.fillRect(182, 170, 140, 140);
  ctx.fillStyle = C.silhouette; ctx.fillRect(244, 228, 16, 24);
  ctx.fillStyle = '#FFD98A'; ctx.fillRect(248, 233, 8, 13);

  /* The angler: one silhouette, rim-lit by the setting sun. Feet (190,262). */
  var lean = g.state === 'FIGHT' ? 10 : 0;
  ctx.fillStyle = C.silhouette;
  ctx.strokeStyle = C.silhouette; ctx.lineCap = 'round';
  /* Legs. */
  ctx.lineWidth = 14;
  ctx.beginPath(); ctx.moveTo(186, 196); ctx.lineTo(172, 262); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(198, 196); ctx.lineTo(214, 262); ctx.stroke();
  /* Boots. */
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(166, 262); ctx.lineTo(188, 262); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(208, 262); ctx.lineTo(232, 262); ctx.stroke();
  /* Torso, leaning into the fight. */
  ctx.lineWidth = 25;
  ctx.beginPath(); ctx.moveTo(192, 200); ctx.lineTo(196 + lean, 138); ctx.stroke();
  /* Head + hat. */
  ctx.beginPath(); ctx.arc(200 + lean, 120, 17, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(200 + lean, 108, 27, 7, -0.06, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(188 + lean, 88, 25, 20);
  /* Arms to the rod grip at (224,192). */
  ctx.lineWidth = 13;
  ctx.beginPath(); ctx.moveTo(198 + lean, 148); ctx.quadraticCurveTo(222, 168, 224, 192); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(194 + lean, 156); ctx.quadraticCurveTo(208, 184, 216, 200); ctx.stroke();
  /* Rim light down the sun side. */
  ctx.strokeStyle = C.rim; ctx.globalAlpha = 0.85 * clampR(1 - t * 0.55, 0.3, 1);
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(210 + lean, 136); ctx.lineTo(206, 198); ctx.stroke();
  ctx.beginPath(); ctx.arc(200 + lean, 120, 17, -0.9, 0.75); ctx.stroke();
  ctx.globalAlpha = 1;
  /* Headlamp cone after dark. */
  if (t > 0.55) {
    var cone = ctx.createLinearGradient(214, 120, 620, 330);
    cone.addColorStop(0, 'rgba(255,236,180,' + (0.30 * (t - 0.55) / 0.45) + ')');
    cone.addColorStop(1, 'rgba(255,236,180,0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(214 + lean, 118); ctx.lineTo(640, 268); ctx.lineTo(640, 392);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#FFF3C8';
    ctx.beginPath(); ctx.arc(214 + lean, 119, 4.5, 0, Math.PI * 2); ctx.fill();
  }

  /* Rod: bent under load, straight at rest. Grip (224,192) to the tip. */
  var tip = rodTip(g);
  var bend = g.state === 'FIGHT' ? 74 : (g.state === 'LANDING' ? 46 : 12);
  var ctrl = { x: (224 + tip.x) / 2, y: Math.min(192, tip.y) - 72 + bend * 0.42 };
  ctx.strokeStyle = '#1C130C'; ctx.lineWidth = 5.5;
  ctx.beginPath(); ctx.moveTo(208, 204);
  ctx.quadraticCurveTo(ctrl.x, ctrl.y, tip.x, tip.y); ctx.stroke();
  ctx.strokeStyle = 'rgba(245,183,107,0.65)'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(208, 202);
  ctx.quadraticCurveTo(ctrl.x, ctrl.y - 2, tip.x, tip.y - 1); ctx.stroke();
  /* Reel. */
  ctx.fillStyle = '#2B2118';
  ctx.beginPath(); ctx.arc(232, 206, 10, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = C.rim; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(232, 206, 10, 0, Math.PI * 2); ctx.stroke();
  return tip;
}

/* The line: dual stroke, dark shadow under a bright core, so it survives
   thumbnail size against sky and water alike. Gold once braided. */
function drawLine(ctx, g, tip) {
  if (g.state === 'MODAL') return;
  var hook = g.hook;
  var sag = g.state === 'FIGHT' || g.state === 'BITE' ? 26 : 74;
  var mx = (tip.x + hook.x) / 2, my = (tip.y + hook.y) / 2 + sag;
  function stroke(width, color) {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo(mx, my, hook.x, hook.y); ctx.stroke();
  }
  stroke(4.2, C.lineShadow);
  stroke(2.2, g.owned.braided ? C.lineGold : C.lineCore);
  /* Jig / hook at the end. */
  if (g.owned.glow && hook.y > 300) {
    var halo = ctx.createRadialGradient(hook.x, hook.y, 2, hook.x, hook.y, 46);
    halo.addColorStop(0, 'rgba(160,255,190,0.65)');
    halo.addColorStop(1, 'rgba(160,255,190,0)');
    ctx.fillStyle = halo; ctx.fillRect(hook.x - 46, hook.y - 46, 92, 92);
  }
  ctx.fillStyle = g.owned.glow ? '#A8FFBE' : '#E8D6B0';
  ctx.beginPath(); ctx.arc(hook.x, hook.y, 5.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#E8E8E8'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(hook.x + 3, hook.y + 7, 6, Math.PI * 0.9, Math.PI * 2.15); ctx.stroke();
}

function drawSplashes(ctx, g) {
  for (var i = 0; i < g.splash.length; i++) {
    var s = g.splash[i], k = s.t / 1.4;
    ctx.strokeStyle = 'rgba(240,252,248,' + (0.75 * (1 - k)) + ')';
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(s.x, s.y, 14 + k * 74, 4 + k * 13, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(240,252,248,' + (0.9 * (1 - k)) + ')';
    for (var d = 0; d < 9; d++) {
      var dx = Math.sin(d * 2.4 + s.x) * (18 + k * 40);
      var dy = -Math.abs(Math.cos(d * 1.7)) * (26 - k * 22);
      ctx.beginPath(); ctx.arc(s.x + dx, s.y + dy, 2.4, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawHud(ctx, g) {
  ctx.fillStyle = 'rgba(8,16,20,0.72)';
  rr(ctx, 22, 18, 420, 74, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(245,201,123,0.55)'; ctx.lineWidth = 1.4; ctx.stroke();
  text(ctx, BRACKISH.clockOf(g.elapsed), 42, 66, '700 40px Georgia, serif', '#FFF3D8');
  var stateLabel = {
    IDLE: 'CAST WHEN READY', CASTING: 'CASTING…', SINKING: 'JIGGING THE STRATA',
    BITE: 'BITE!', FIGHT: 'FIGHT — ' + (g.fish ? BRACKISH.SPECIES[g.fish.species].name.toUpperCase() : ''),
    LANDING: 'LANDED!', MODAL: 'DAY DONE'
  }[g.state];
  text(ctx, stateLabel, 168, 50, '700 19px system-ui, sans-serif', '#FFD98A');
  var hint = {
    IDLE: 'Hold LMB / Space to charge, release to cast',
    CASTING: 'Watch the splash…',
    SINKING: 'W / S work the depth — Salt Line pays best',
    BITE: 'CLICK or SPACE — set the hook NOW',
    FIGHT: 'Hold to reel · release through the SURGE',
    LANDING: 'Into the ledger it goes',
    MODAL: 'Press R to fish another evening'
  }[g.state];
  text(ctx, hint, 168, 76, '15px system-ui, sans-serif', 'rgba(240,246,240,0.88)');
  /* Charge meter while winding up. */
  if (g.charging) {
    ctx.fillStyle = 'rgba(8,16,20,0.72)';
    rr(ctx, 300, 250, 220, 26, 13); ctx.fill();
    ctx.fillStyle = g.charge > 0.85 ? '#FF9A5C' : '#FFD98A';
    rr(ctx, 304, 254, 212 * g.charge, 18, 9); ctx.fill();
    text(ctx, 'POWER', 410, 240, '700 13px system-ui, sans-serif', '#FFF3D8', 'center');
  }
  /* Aim marker on the water while idle. */
  if (g.state === 'IDLE' && !g.over) {
    ctx.strokeStyle = 'rgba(255,243,216,0.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(g.aimX, 302, 26, 6, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(g.aimX, 282); ctx.lineTo(g.aimX, 294); ctx.stroke();
  }
  if (g.messageT > 0 && g.message && g.state !== 'MODAL') {
    ctx.font = '600 17px system-ui, sans-serif';
    var w = ctx.measureText(g.message).width + 36;
    ctx.fillStyle = 'rgba(8,16,20,0.78)';
    rr(ctx, 640 - w / 2, 104, w, 38, 19); ctx.fill();
    text(ctx, g.message, 640, 129, '600 17px system-ui, sans-serif', '#FFF3D8', 'center');
  }
}

function drawTension(ctx, g) {
  if (g.state !== 'FIGHT' || !g.fight) return;
  var f = g.fight, zone = BRACKISH.zoneOf(g);
  var x = 340, y = 804, w = 600, h = 74;
  ctx.fillStyle = 'rgba(8,16,20,0.82)';
  rr(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(245,201,123,0.6)'; ctx.lineWidth = 1.6; ctx.stroke();
  text(ctx, 'TENSION', x + 22, y + 30, '700 16px system-ui, sans-serif', '#FFF3D8');
  var surging = f.surgeT > 0;
  var verdict = surging ? 'SURGE — RELEASE!' : (f.tension > zone[1] ? 'TOO HOT — EASE OFF'
    : (f.tension < zone[0] ? 'TOO SLACK — REEL' : 'IN THE ZONE — REEL'));
  text(ctx, verdict, x + w - 22, y + 30, '800 19px system-ui, sans-serif',
    surging ? '#FF8A6A' : (verdict.indexOf('ZONE') >= 0 ? '#8FE8A8' : '#FFD98A'), 'right');
  var bx = x + 22, bw = w - 44, by = y + 42, bh = 18;
  ctx.fillStyle = '#26343A'; rr(ctx, bx, by, bw, bh, 9); ctx.fill();
  ctx.fillStyle = 'rgba(80,200,120,0.85)';
  ctx.fillRect(bx + bw * zone[0] / 100, by, bw * (zone[1] - zone[0]) / 100, bh);
  ctx.fillStyle = 'rgba(255,90,70,0.75)';
  ctx.fillRect(bx + bw * 0.92, by, bw * 0.08, bh);
  var mx = bx + bw * clampR(f.tension, 0, 100) / 100;
  ctx.fillStyle = '#FFF8E1';
  ctx.beginPath();
  ctx.moveTo(mx, by - 6); ctx.lineTo(mx + 8, by + bh / 2); ctx.lineTo(mx, by + bh + 6); ctx.lineTo(mx - 8, by + bh / 2);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#2B2118'; ctx.lineWidth = 1.6; ctx.stroke();
  text(ctx, Math.round(f.tension) + '%', mx, by - 12, '700 15px ui-monospace, monospace', '#FFF3D8', 'center');
  /* Distance to the dock. */
  text(ctx, 'LINE OUT ' + Math.max(0, Math.round(f.distance)) + 'm', x + 22, y + h - 8,
    '600 13px ui-monospace, monospace', 'rgba(240,246,240,0.75)');
}

function drawBiteBadge(ctx, g) {
  if (g.state !== 'BITE') return;
  var bx = Math.min(1190, g.hook.x + 88) - 69, by = g.hook.y - 88;
  var pulse = 1 + Math.sin(g.anim * 14) * 0.04;
  ctx.save();
  ctx.translate(bx + 69, by + 18); ctx.scale(pulse, pulse); ctx.translate(-69, -18);
  ctx.fillStyle = '#C93B2E';
  rr(ctx, 0, 0, 138, 36, 18); ctx.fill();
  ctx.strokeStyle = '#FFF3D8'; ctx.lineWidth = 2.4; ctx.stroke();
  text(ctx, 'HOOK NOW!', 69, 25, '800 19px system-ui, sans-serif', '#FFF8E1', 'center');
  ctx.restore();
  /* Reaction window draining under the badge. */
  var total = g.owned.glow ? BRACKISH.BITE.glowWindow : BRACKISH.BITE.window;
  ctx.fillStyle = 'rgba(8,16,20,0.7)';
  rr(ctx, bx, by + 42, 138, 8, 4); ctx.fill();
  ctx.fillStyle = '#FFD98A';
  rr(ctx, bx, by + 42, 138 * clampR(g.biteT / total, 0, 1), 8, 4); ctx.fill();
}

function drawCatchCard(ctx, g) {
  if (g.state !== 'LANDING' || !g.lastCatch) return;
  var e = g.lastCatch, x = 410, y = 465, w = 460, h = 156;
  ctx.fillStyle = 'rgba(232,214,176,0.97)';
  rr(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = '#8A6A34'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.strokeStyle = 'rgba(138,106,52,0.5)'; ctx.lineWidth = 1.2;
  rr(ctx, x + 8, y + 8, w - 16, h - 16, 11); ctx.stroke();
  text(ctx, 'CATCH #' + (e.n < 10 ? '0' : '') + e.n, x + 30, y + 44,
    '700 15px ui-monospace, monospace', '#8A6A34');
  text(ctx, e.name, x + 30, y + 92, '700 44px Georgia, serif', C.ink);
  text(ctx, BRACKISH.STRATA.filter(function (s) { return s.id === e.stratum; })[0].name +
    '  ·  ' + e.clock, x + 30, y + 124, '600 16px system-ui, sans-serif', '#6B5636');
  text(ctx, '+' + e.value, x + w - 30, y + 92, '700 52px Georgia, serif', '#2E7D4F', 'right');
  text(ctx, 'DAY VALUE ' + g.dayValue + ' / ' + BRACKISH.QUOTA, x + w - 30, y + 124,
    '700 16px ui-monospace, monospace', '#6B5636', 'right');
}

/* The ledger: parchment account book, always on screen, always honest. */
function drawLedger(ctx, g) {
  var x = BRACKISH.LEDGER_X, w = 1600 - x;
  ctx.fillStyle = '#3A2A18'; ctx.fillRect(x - 8, 0, 8, 900);
  var grad = ctx.createLinearGradient(x, 0, 1600, 0);
  grad.addColorStop(0, '#DCC491'); grad.addColorStop(0.12, C.ledger); grad.addColorStop(1, '#E2CD9E');
  ctx.fillStyle = grad; ctx.fillRect(x, 0, w, 900);
  /* Ruled lines. */
  ctx.strokeStyle = 'rgba(138,106,52,0.22)'; ctx.lineWidth = 1;
  for (var ly = 150; ly < 900; ly += 34) {
    ctx.beginPath(); ctx.moveTo(x + 14, ly); ctx.lineTo(1586, ly); ctx.stroke();
  }
  text(ctx, 'BRACKISH', x + w / 2, 58, '700 40px Georgia, serif', C.ink, 'center');
  text(ctx, 'the evening ledger', x + w / 2, 84, 'italic 16px Georgia, serif', '#6B5636', 'center');

  text(ctx, 'DAY VALUE', x + 24, 124, '700 15px system-ui, sans-serif', '#6B5636');
  text(ctx, g.dayValue + ' / ' + BRACKISH.QUOTA, x + w - 24, 130,
    '700 30px Georgia, serif', g.dayValue >= BRACKISH.QUOTA ? '#2E7D4F' : C.ink, 'right');
  /* Quota bar. */
  ctx.fillStyle = 'rgba(43,33,24,0.18)';
  rr(ctx, x + 24, 142, w - 48, 14, 7); ctx.fill();
  ctx.fillStyle = g.dayValue >= BRACKISH.QUOTA ? '#2E7D4F' : '#B07A2E';
  rr(ctx, x + 24, 142, (w - 48) * clampR(g.dayValue / BRACKISH.QUOTA, 0, 1), 14, 7); ctx.fill();

  text(ctx, 'CASH', x + 24, 192, '700 15px system-ui, sans-serif', '#6B5636');
  text(ctx, String(g.cash()), x + 96, 196, '700 26px Georgia, serif', C.ink);
  text(ctx, 'CATCH', x + 176, 192, '700 15px system-ui, sans-serif', '#6B5636');
  text(ctx, (g.catches.length < 10 ? '0' : '') + g.catches.length, x + w - 24, 196,
    '700 26px Georgia, serif', C.ink, 'right');
  if (g.spent > 0) {
    text(ctx, 'spent ' + g.spent + ' on gear', x + 24, 218, 'italic 14px Georgia, serif', '#8A6A34');
  }

  /* Tabs. */
  var tabs = ['LOG', 'SHOP'];
  for (var i = 0; i < 2; i++) {
    var tx = x + 24 + i * 134, active = g.tab === tabs[i];
    ctx.fillStyle = active ? C.ink : 'rgba(43,33,24,0.14)';
    rr(ctx, tx, 232, 126, 40, 10); ctx.fill();
    text(ctx, tabs[i] + (tabs[i] === 'LOG' ? '  [Tab]' : '  [B]'), tx + 63, 258,
      '700 17px system-ui, sans-serif', active ? '#F5E8C8' : '#6B5636', 'center');
  }

  if (g.tab === 'LOG') drawLog(ctx, g, x, w);
  else drawShop(ctx, g, x, w);

  /* Controls footer, always visible. */
  ctx.fillStyle = 'rgba(43,33,24,0.10)';
  ctx.fillRect(x + 14, 792, w - 28, 94);
  var lines = ['Mouse aim · hold LMB/Space cast', 'W/S depth · click = hook set',
               'Hold reel · release on SURGE', '1/2 buy · Tab/B ledger · R restart'];
  for (var l = 0; l < lines.length; l++) {
    text(ctx, lines[l], x + 26, 820 + l * 21, '600 14.5px system-ui, sans-serif', '#4A3A22');
  }
}

function drawLog(ctx, g, x, w) {
  if (g.catches.length === 0) {
    text(ctx, 'Nothing in the book yet.', x + 24, 322, 'italic 17px Georgia, serif', '#6B5636');
    text(ctx, 'The Salt Line is glowing.', x + 24, 350, 'italic 17px Georgia, serif', '#6B5636');
    text(ctx, 'Cast into it.', x + 24, 378, 'italic 17px Georgia, serif', '#6B5636');
  }
  var y = 316;
  for (var i = 0; i < g.catches.length && i < 9; i++) {
    var e = g.catches[i];
    if (i === g.catches.length - 1) {
      ctx.fillStyle = 'rgba(46,125,79,0.16)';
      rr(ctx, x + 14, y - 26, w - 28, 38, 8); ctx.fill();
    }
    text(ctx, '#' + (e.n < 10 ? '0' : '') + e.n, x + 24, y, '700 15px ui-monospace, monospace', '#8A6A34');
    text(ctx, e.name, x + 72, y, '700 19px Georgia, serif', C.ink);
    text(ctx, '+' + e.value, x + w - 24, y, '700 20px Georgia, serif', '#2E7D4F', 'right');
    var stratumName = BRACKISH.STRATA.filter(function (s) { return s.id === e.stratum; })[0].name;
    text(ctx, stratumName + ' · ' + e.clock, x + 72, y + 19, '600 13px system-ui, sans-serif', '#8A6A34');
    y += 52;
  }
  if (g.catches.length > 0) {
    ctx.strokeStyle = 'rgba(43,33,24,0.4)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(x + 24, y - 18); ctx.lineTo(x + w - 24, y - 18); ctx.stroke();
    text(ctx, 'DAY VALUE', x + 24, y + 14, '700 16px system-ui, sans-serif', '#6B5636');
    text(ctx, String(g.dayValue), x + w - 24, y + 16, '700 26px Georgia, serif', C.ink, 'right');
  }
}

function drawShop(ctx, g, x, w) {
  text(ctx, 'Gear for the last light.', x + 24, 310, 'italic 16px Georgia, serif', '#6B5636');
  var y = 330;
  for (var i = 0; i < BRACKISH.SHOP.length; i++) {
    var item = BRACKISH.SHOP[i], owned = g.owned[item.id];
    var afford = g.cash() >= item.price;
    ctx.fillStyle = owned ? 'rgba(46,125,79,0.15)' : 'rgba(255,250,232,0.55)';
    rr(ctx, x + 16, y, w - 32, 132, 14); ctx.fill();
    ctx.strokeStyle = owned ? '#2E7D4F' : '#8A6A34'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, item.name, x + 34, y + 40, '700 24px Georgia, serif', C.ink);
    var words = item.blurb.split(' · ');
    for (var s = 0; s < words.length; s++) {
      text(ctx, words[s], x + 34, y + 68 + s * 22, '600 15px system-ui, sans-serif', '#6B5636');
    }
    if (owned) {
      text(ctx, 'OWNED', x + w - 34, y + 40, '800 19px system-ui, sans-serif', '#2E7D4F', 'right');
    } else {
      ctx.fillStyle = afford ? '#2E7D4F' : 'rgba(43,33,24,0.35)';
      rr(ctx, x + w - 128, y + 82, 94, 38, 10); ctx.fill();
      text(ctx, 'BUY ' + item.price + ' [' + item.key + ']', x + w - 81, y + 107, '800 17px system-ui, sans-serif', '#FFF8E1', 'center');
    }
    y += 152;
  }
  text(ctx, 'Cash in hand: ' + g.cash(), x + 24, y + 12, '700 18px Georgia, serif', C.ink);
  text(ctx, 'Spending never lowers', x + 24, y + 42, 'italic 15px Georgia, serif', '#6B5636');
  text(ctx, 'the worth of the day.', x + 24, y + 64, 'italic 15px Georgia, serif', '#6B5636');
}

function drawModal(ctx, g) {
  ctx.fillStyle = 'rgba(4,10,16,0.55)';
  ctx.fillRect(0, 0, BRACKISH.PLAY_W, 900);
  var x = 295, y = 115, w = 840, h = 670;
  ctx.fillStyle = '#E8D6B0';
  rr(ctx, x, y, w, h, 20); ctx.fill();
  ctx.strokeStyle = '#8A6A34'; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = 'rgba(138,106,52,0.55)'; ctx.lineWidth = 1.4;
  rr(ctx, x + 12, y + 12, w - 24, h - 24, 14); ctx.stroke();

  text(ctx, '19:00 — LAST LIGHT', x + w / 2, y + 58, '700 16px ui-monospace, monospace', '#8A6A34', 'center');
  text(ctx, 'WHAT THE DAY WAS WORTH', x + w / 2, y + 104, '700 46px Georgia, serif', C.ink, 'center');

  var met = g.dayValue >= BRACKISH.QUOTA;
  ctx.fillStyle = met ? '#2E7D4F' : '#B07A2E';
  rr(ctx, x + w / 2 - 130, y + 126, 260, 44, 22); ctx.fill();
  text(ctx, met ? 'QUOTA MET ✓' : 'QUOTA MISSED', x + w / 2, y + 156,
    '800 22px system-ui, sans-serif', '#FFF8E1', 'center');

  text(ctx, String(g.dayValue), x + w / 2 - 120, y + 268, '700 96px Georgia, serif', C.ink, 'center');
  text(ctx, 'DAY VALUE', x + w / 2 - 120, y + 300, '700 16px system-ui, sans-serif', '#6B5636', 'center');
  text(ctx, '/ ' + BRACKISH.QUOTA + ' quota', x + w / 2 - 120, y + 326, '600 16px system-ui, sans-serif', '#8A6A34', 'center');

  text(ctx, String(g.catches.length), x + w / 2 + 170, y + 240, '700 56px Georgia, serif', C.ink, 'center');
  text(ctx, 'CATCHES', x + w / 2 + 170, y + 268, '700 15px system-ui, sans-serif', '#6B5636', 'center');
  text(ctx, String(g.cash()), x + w / 2 + 170, y + 326, '700 40px Georgia, serif', C.ink, 'center');
  text(ctx, 'CASH LEFT (spent ' + g.spent + ')', x + w / 2 + 170, y + 350, '700 14px system-ui, sans-serif', '#6B5636', 'center');

  /* The book, closed: every catch in order. */
  var ly = y + 398;
  ctx.strokeStyle = 'rgba(43,33,24,0.4)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(x + 70, ly - 26); ctx.lineTo(x + w - 70, ly - 26); ctx.stroke();
  var colW = (w - 140) / 2;
  for (var i = 0; i < g.catches.length && i < 10; i++) {
    var e = g.catches[i];
    var cx = x + 70 + (i % 2) * colW, cy = ly + Math.floor(i / 2) * 36;
    text(ctx, '#' + (e.n < 10 ? '0' : '') + e.n + '  ' + e.name, cx, cy,
      '700 19px Georgia, serif', C.ink);
    text(ctx, '+' + e.value, cx + colW - 24, cy, '700 19px Georgia, serif', '#2E7D4F', 'right');
  }
  if (g.catches.length === 0) {
    text(ctx, 'An empty book. The creek keeps its secrets.', x + w / 2, ly + 10,
      'italic 19px Georgia, serif', '#6B5636', 'center');
  }
  var best = null;
  for (var bi = 0; bi < g.catches.length; bi++) {
    if (!best || g.catches[bi].value > best.value) best = g.catches[bi];
  }
  var gear = [];
  if (g.owned.braided) gear.push('Braided Line');
  if (g.owned.glow) gear.push('Glow Jig');
  var fy = y + 398 + Math.ceil(Math.min(g.catches.length, 10) / 2) * 36 + 24;
  ctx.strokeStyle = 'rgba(43,33,24,0.4)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(x + 70, fy - 30); ctx.lineTo(x + w - 70, fy - 30); ctx.stroke();
  if (best) {
    text(ctx, 'Best of the day: ' + best.name + ' +' + best.value + ' at ' + best.clock,
      x + w / 2, fy, '700 20px Georgia, serif', C.ink, 'center');
  }
  text(ctx, gear.length ? 'Gear bought: ' + gear.join(' · ') + '  (' + g.spent + ' spent, day value untouched)'
      : 'No gear bought — bare line all evening.',
    x + w / 2, fy + 30, '600 16px system-ui, sans-serif', '#6B5636', 'center');
  text(ctx, met ? 'The creek paid. Close the book and walk home in the dark.'
      : 'The creek kept the difference. Tomorrow, cast deeper.',
    x + w / 2, fy + 60, 'italic 18px Georgia, serif', '#6B5636', 'center');
  text(ctx, 'Press R to fish another evening', x + w / 2, y + h - 22,
    '600 17px system-ui, sans-serif', '#6B5636', 'center');
}

BRACKISH.render = function (ctx, g) {
  var t = clampR(g.elapsed / BRACKISH.RUN_SECONDS, 0, 1);
  drawSky(ctx, g, t);
  drawWater(ctx, g, t);
  drawAmbient(ctx, g);
  var tip = drawDockAndAngler(ctx, g, t);

  /* The fish on the hook, mouth exactly at the hook point. */
  if (g.fish && g.state !== 'MODAL') {
    var sp = BRACKISH.SPECIES[g.fish.species];
    var thrash = g.state === 'FIGHT' ? Math.sin(g.anim * 11) * 0.05 : 0;
    drawFish(ctx, g.fish.x, g.fish.y, sp.len, g.fish.rot + thrash, sp, g.fish.flip === true);
  }
  drawLine(ctx, g, tip);
  drawSplashes(ctx, g);
  drawHud(ctx, g);
  drawTension(ctx, g);
  drawBiteBadge(ctx, g);
  drawCatchCard(ctx, g);
  drawLedger(ctx, g);
  if (g.state === 'MODAL') drawModal(ctx, g);
};
