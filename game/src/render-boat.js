import { PALETTE, clamp, lerp } from './config.js';
import { castTarget, arcPoint, hookPosition, ROD_TIP } from './animation.js';
import { MAX_TENSION, surgeStatus, tensionZone } from './fishing.js';
import { ellipse, glow, panel, polygon, segment, star } from './canvas.js';

export function boatBob(game) {
  return Math.sin(game.clock * 2.2) * 3;
}

function drawLantern(ctx, x, y) {
  glow(ctx, x, y + 5, 72, '#ffbb5552');
  glow(ctx, x, y, 31, '#ffd485ad');
  panel(ctx, x - 9, y - 13, 18, 26, { fill: '#ba672d', stroke: '#ffcc7c', radius: 4, line: 2 });
  panel(ctx, x - 5, y - 9, 10, 19, { fill: '#fff0ae', stroke: null, radius: 2 });
  polygon(ctx, [[x - 12, y - 11], [x, y - 19], [x + 12, y - 11]], '#332537', '#efb874', 1.2);
  segment(ctx, x, y - 10, x, y + 12, '#7e472c', 1.5);
  segment(ctx, x - 11, y + 13, x + 11, y + 13, '#e4a361', 2);
}

export function drawBoatAndKeeper(ctx, game) {
  const bob = boatBob(game);
  const vessel = game.gear.boat;
  const trim = { cutter: '#e0ad70', dinghy: '#9cd5cb', skiff: '#d8a8e2', vessel: '#ffe0a0' }[vessel] ?? '#e0ad70';
  ellipse(ctx, 173, 497, 139, 14, '#0413208a');
  ellipse(ctx, 173, 489 + bob, 141, 13, '#78bdc961', true, 1.5);
  ctx.save();
  ctx.translate(0, bob);
  const hull = ctx.createLinearGradient(0, 449, 0, 511);
  hull.addColorStop(0, '#b87a4d');
  hull.addColorStop(.28, '#694756');
  hull.addColorStop(.63, '#343048');
  hull.addColorStop(1, '#122036');
  ctx.beginPath();
  ctx.moveTo(45, 453);
  ctx.quadraticCurveTo(145, 469, 241, 452);
  ctx.quadraticCurveTo(278, 446, 300, 435);
  ctx.quadraticCurveTo(282, 480, 251, 492);
  ctx.quadraticCurveTo(156, 512, 69, 488);
  ctx.closePath();
  ctx.fillStyle = hull;
  ctx.fill();
  ctx.strokeStyle = '#11182b';
  ctx.lineWidth = 3;
  ctx.stroke();
  for (let rib = 0; rib < 4; rib++) {
    const y = 462 + rib * 8;
    ctx.beginPath();
    ctx.moveTo(52 + rib * 5, y);
    ctx.quadraticCurveTo(160, y + 18, 289 - rib * 10, y - 10);
    ctx.strokeStyle = rib === 0 ? trim : '#e7a57750';
    ctx.lineWidth = rib === 0 ? 3 : 1.6;
    ctx.stroke();
  }
  polygon(ctx, [[45, 452], [80, 431], [247, 432], [302, 436], [243, 454], [92, 460]], '#402e40', trim, 2);
  for (let i = 0; i < 6; i++) segment(ctx, 83 + i * 30, 456 - i * .56, 100 + i * 30, 436, '#bd825666', 1.3);
  panel(ctx, 84, 420, 43, 28, { fill: '#4d3e49', stroke: '#9d735e', radius: 4 });
  for (let i = 0; i < 3; i++) ellipse(ctx, 105, 420 + i * 3, 17, 5, '#d3a168', true, 1.4);

  segment(ctx, 102, 442, 104, 350, '#172333', 8);
  segment(ctx, 104, 350, 128, 348, trim, 3);
  segment(ctx, 127, 348, 127, 358, trim, 2);
  drawLantern(ctx, 127, 375);
  const coat = ctx.createLinearGradient(147, 0, 214, 0);
  coat.addColorStop(0, '#39485a');
  coat.addColorStop(.38, '#243c4e');
  coat.addColorStop(1, '#0c182b');
  ctx.beginPath();
  ctx.moveTo(164, 402);
  ctx.quadraticCurveTo(163, 387, 182, 382);
  ctx.quadraticCurveTo(200, 386, 204, 406);
  ctx.lineTo(217, 443);
  ctx.quadraticCurveTo(191, 456, 151, 443);
  ctx.closePath();
  ctx.fillStyle = coat;
  ctx.fill();
  ctx.strokeStyle = '#d2a584';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  polygon(ctx, [[176, 388], [197, 388], [203, 396], [185, 402], [167, 397]], '#9a675b');
  polygon(ctx, [[176, 396], [187, 400], [173, 430], [168, 426]], '#aa735c');
  ellipse(ctx, 187, 367, 15, 17, '#b77d65', false, 1, -.13);
  ellipse(ctx, 197, 374, 5, 4, '#d39c73');
  polygon(ctx, [[169, 369], [174, 348], [184, 341], [198, 345], [204, 365]], '#233649', trim, 1.5);
  ellipse(ctx, 187, 366, 27, 5.5, '#192638', false, 1, -.075);
  segment(ctx, 162, 368, 209, 363, trim, 1.45);
  ctx.lineCap = 'round';
  segment(ctx, 188, 402, 217, 414, '#304b58', 13);
  segment(ctx, 216, 413, 229, 397, '#324e58', 9);
  ellipse(ctx, 228, 397, 6, 4, '#e4b08a', false, 1, -.6);
  ctx.lineCap = 'butt';
  star(ctx, 166, 482, 7.5, trim);
  segment(ctx, 181, 481, 228, 475, '#eed0a796', 1.4);
  ctx.restore();
}

export function drawRodAndLine(ctx, game, target = hookPosition(game)) {
  const fishing = game.fishing;
  const tight = fishing.phase === 'reeling' || fishing.phase === 'caught';
  const bob = boatBob(game);
  const bend = tight ? 64 * clamp(fishing.tension / MAX_TENSION, 0, 1) ** 1.65 : 0;
  const x = ROD_TIP.x + bend * .65;
  const y = ROD_TIP.y + bob + bend;
  const lineColor = tensionZone(fishing.tension) === 'danger' || surgeStatus(fishing) ? '#ffdaaa' : '#e3f4e5';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(211, 424 + bob);
  ctx.quadraticCurveTo(250, 386 + bob - bend * .66, x, y);
  ctx.strokeStyle = '#0c1c2a';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.strokeStyle = '#e3b178';
  ctx.lineWidth = 2.9;
  ctx.stroke();
  ellipse(ctx, 224, 416 + bob, 6, 6, '#aa794f');
  ellipse(ctx, 224, 416 + bob, 2.6, 2.6, '#2a2f3e');
  ellipse(ctx, x, y, 2.6, 2.6, '#ffe7a3');
  if (['casting', 'waiting', 'bite', 'reeling', 'caught'].includes(fishing.phase)) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    const slack = tight ? Math.max(1, (68 - fishing.tension) * .27) : fishing.phase === 'casting' ? 41 : 24;
    ctx.quadraticCurveTo(lerp(x, target.x, .51), lerp(y, target.y, .51) + slack, target.x, target.y);
    ctx.strokeStyle = '#101529a6';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = tight ? 1.9 : 1.45;
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 16, y + 18, x + 11, y + 44);
    ctx.strokeStyle = '#ebf0d1bf';
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ellipse(ctx, x + 11, y + 44, 2.4, 3.4, '#efba76');
  }
  ctx.lineCap = 'butt';
}

export function drawCastGuide(ctx, game) {
  const fishing = game.fishing;
  const active = ['casting', 'waiting', 'bite'].includes(fishing.phase);
  if (!active && !['idle', 'charging'].includes(fishing.phase)) return;
  const target = active ? castTarget(fishing) : castTarget({ aim: game.aim, castDistance: fishing.phase === 'charging' ? .23 + fishing.charge * .74 : .67 });
  for (let i = 1; i < 23; i++) {
    const along = i / 23;
    const point = arcPoint(target, along);
    ctx.globalAlpha = active ? (fishing.phase === 'casting' ? .79 : .32) : fishing.phase === 'charging' ? .74 : .30;
    ellipse(ctx, point.x, point.y, 1.2 + along * 1.25, 1.2 + along * 1.25, PALETTE.gold);
  }
  ctx.globalAlpha = 1;
  if (!active) {
    ellipse(ctx, target.x, target.y, 20, 7, '#ffdb969b', true, 1.4);
    segment(ctx, target.x - 27, target.y, target.x - 13, target.y, PALETTE.gold, 1.2);
    segment(ctx, target.x + 13, target.y, target.x + 27, target.y, PALETTE.gold, 1.2);
  }
}

export function drawBobberAndRipples(ctx, game) {
  const { fishing, clock } = game;
  if (!['casting', 'waiting', 'bite'].includes(fishing.phase)) return;
  const { x, y } = hookPosition(game);
  const dip = fishing.phase === 'bite';
  const nibble = fishing.phase === 'waiting' && Math.abs(fishing.elapsed - fishing.nibbleTime) < .21;
  if (fishing.phase !== 'casting') {
    const rings = dip ? 5 : 3;
    for (let ring = 0; ring < rings; ring++) {
      const spread = ((dip ? fishing.elapsed * .79 : clock * .52) + ring / rings) % 1;
      const radius = 12 + spread * (dip ? 133 : nibble ? 53 : 48);
      ctx.globalAlpha = dip ? (1 - spread) ** .8 * .98 : (1 - spread) * .56;
      ellipse(ctx, x, y - (dip ? 7 : 0), radius, radius * .25, dip ? '#e4fcff' : '#abe1df', true, dip ? 2.75 : 1.25);
    }
    ctx.globalAlpha = 1;
  }
  glow(ctx, x, y - 2, dip ? 41 : 22, '#ffb96a7a');
  ellipse(ctx, x, y, dip ? 8 : 9, dip ? 4 : 8, '#fff4c8');
  ellipse(ctx, x, y - (dip ? 3 : 6), dip ? 5 : 7, dip ? 4 : 6, '#ef795a');
  segment(ctx, x, y - 11, x, y - 19, '#ffe4a4', 2);
}

export function drawSplashParticles(ctx, game) {
  for (const particle of game.particles) {
    const fade = clamp(1 - particle.age / particle.life, 0, 1);
    ctx.globalAlpha = fade;
    if (particle.style === 'spark') star(ctx, particle.x, particle.y, particle.size * 1.45, '#ffdfa0');
    else {
      const stretch = 1 + Math.min(Math.abs(particle.vy) / 160, 1.1);
      ellipse(ctx, particle.x, particle.y, particle.size * .74, particle.size * stretch, '#c8faff', false, 1, particle.vx / 300);
    }
  }
  ctx.globalAlpha = 1;
}
