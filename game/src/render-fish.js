import { ellipse, glow, segment, star } from './canvas.js';

function bodyPath(ctx) {
  ctx.beginPath();
  ctx.moveTo(-.48, .025);
  ctx.bezierCurveTo(-.51, -.064, -.34, -.171, -.14, -.174);
  ctx.bezierCurveTo(.075, -.192, .254, -.119, .318, -.041);
  ctx.quadraticCurveTo(.368, -.013, .326, .048);
  ctx.bezierCurveTo(.224, .134, .051, .176, -.148, .166);
  ctx.bezierCurveTo(-.337, .148, -.457, .081, -.48, .025);
  ctx.closePath();
}

function verticalInk(ctx, top, bottom, upper, middle, lower) {
  const paint = ctx.createLinearGradient(0, top, 0, bottom);
  paint.addColorStop(0, upper);
  paint.addColorStop(.49, middle);
  paint.addColorStop(1, lower);
  return paint;
}

function drawTail(ctx, species, bend, silhouette) {
  const { fin, glow: light } = species.colors;
  const tail = species.shape.tail;
  ctx.save();
  ctx.translate(.31, 0);
  ctx.rotate(bend);
  ctx.beginPath();
  ctx.moveTo(-.015, -.038);
  if (tail === 'fork') {
    ctx.bezierCurveTo(.065, -.035, .112, -.102, .218, -.143);
    ctx.quadraticCurveTo(.197, -.056, .134, -.004);
    ctx.quadraticCurveTo(.193, .068, .218, .124);
    ctx.quadraticCurveTo(.080, .10, -.015, .04);
  } else if (tail === 'fan') {
    ctx.quadraticCurveTo(.099, -.083, .203, -.132);
    ctx.bezierCurveTo(.266, -.064, .26, .063, .208, .124);
    ctx.quadraticCurveTo(.092, .094, -.015, .04);
  } else if (tail === 'ribbon') {
    ctx.bezierCurveTo(.062, -.021, .139, -.139, .278, -.125);
    ctx.bezierCurveTo(.193, -.045, .110, -.045, .136, .023);
    ctx.bezierCurveTo(.159, .084, .229, .114, .259, .097);
    ctx.bezierCurveTo(.166, .149, .098, .093, -.015, .04);
  } else {
    ctx.bezierCurveTo(.074, -.062, .119, -.121, .235, -.167);
    ctx.bezierCurveTo(.219, -.103, .243, -.05, .215, -.009);
    ctx.bezierCurveTo(.252, .032, .231, .083, .248, .136);
    ctx.bezierCurveTo(.109, .117, .063, .050, -.015, .04);
  }
  ctx.closePath();
  ctx.fillStyle = silhouette || verticalInk(ctx, -.17, .15, light, fin, '#172543');
  ctx.fill();
  if (!silhouette) {
    ctx.strokeStyle = light + 'bd';
    ctx.lineWidth = .0028;
    ctx.stroke();
    for (let rib = -3; rib <= 3; rib++) {
      if (tail === 'fork' && rib === 0) continue;
      ctx.beginPath();
      ctx.moveTo(.017, rib * .004);
      ctx.quadraticCurveTo(.086, rib * .013, (tail === 'fork' ? .131 : .135) + Math.abs(rib) * .021, rib * .035);
      ctx.strokeStyle = light + '75';
      ctx.lineWidth = .0019;
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawDorsal(ctx, species, silhouette) {
  const { fin, glow: light } = species.colors;
  const finSize = species.shape.finSize;
  ctx.beginPath();
  ctx.moveTo(-.291, -.134);
  ctx.bezierCurveTo(-.23, -.18, -.158, -.234 * finSize, -.042, -.249 * finSize);
  ctx.quadraticCurveTo(-.034, -.186 * finSize, .034, -.207 * finSize);
  ctx.quadraticCurveTo(.036, -.167 * finSize, .105, -.189 * finSize);
  ctx.quadraticCurveTo(.106, -.147 * finSize, .171, -.162 * finSize);
  ctx.quadraticCurveTo(.168, -.119, .247, -.098);
  ctx.closePath();
  ctx.fillStyle = silhouette || verticalInk(ctx, -.34, -.08, light, fin, '#262345');
  ctx.fill();
  if (silhouette) return;
  ctx.strokeStyle = light + 'ca';
  ctx.lineWidth = .003;
  ctx.stroke();
  for (let rib = 0; rib < 7; rib++) {
    const x = -.20 + rib * .055;
    segment(ctx, x, -.139, x + .025, (-.229 + rib * .01) * finSize, light + '85', .0023);
  }
}

function drawBellyAndPattern(ctx, species, time) {
  const { body, belly, glow: light } = species.colors;
  ctx.save();
  bodyPath(ctx);
  ctx.clip();
  const bellyInk = verticalInk(ctx, .035, .179, body, belly, '#ffdfbe');
  ctx.beginPath();
  ctx.moveTo(-.55, .042);
  ctx.bezierCurveTo(-.24, .117, .056, .120, .36, .052);
  ctx.lineTo(.39, .2);
  ctx.lineTo(-.55, .2);
  ctx.closePath();
  ctx.fillStyle = bellyInk;
  ctx.fill();
  for (let rib = 0; rib < 10; rib++) {
    const offset = rib * .008;
    ctx.beginPath();
    ctx.moveTo(-.428 + offset, .070 + offset * .63);
    ctx.bezierCurveTo(-.20, .123 + offset, .08, .122 + offset, .291 - offset, .058 + offset * .20);
    ctx.strokeStyle = rib % 3 === 0 ? '#fff3cf65' : '#5d416839';
    ctx.lineWidth = .0018;
    ctx.stroke();
  }
  const pattern = species.shape.pattern;
  for (let col = 0; col < 12; col++) {
    const x = -.285 + col * .051;
    if (pattern === 'stripes' || pattern === 'bands') {
      ctx.beginPath();
      ctx.moveTo(x - .02, -.19);
      ctx.quadraticCurveTo(x + .052, -.064, x + .006, .083);
      ctx.strokeStyle = pattern === 'bands' ? '#1c14405e' : light + '75';
      ctx.lineWidth = pattern === 'bands' ? .022 : .006;
      ctx.stroke();
      continue;
    }
    for (let row = 0; row < 5; row++) {
      const y = -.132 + row * .051 + Math.sin(col * 4 + row * 6) * .009;
      const offset = x + (row % 2) * .018;
      ctx.beginPath();
      ctx.arc(offset, y, .024, -.9, .9);
      ctx.strokeStyle = row % 2 ? '#99cef438' : '#fff1cd37';
      ctx.lineWidth = .0019;
      ctx.stroke();
      if (pattern === 'plain') continue;
      const index = (col * 19 + row * 17) % 23;
      if (index < 10) {
        const radius = .003 + (index % 5) * .0013;
        if (pattern === 'stars' && index % 3 === 0) star(ctx, offset, y, radius * 2.3, light);
        else ellipse(ctx, offset, y, radius, radius * .78, light + 'bb');
      }
    }
  }
  const pulse = .62 + Math.sin(time * 3.1) * .15;
  ctx.globalAlpha *= pulse;
  for (let i = 0; i < 15; i++) {
    const x = -.285 + i * .0408;
    const y = .032 - Math.sin(i / 14 * Math.PI) * .019;
    ellipse(ctx, x, y, .0034 + (i % 3) * .0012, .0032, light);
  }
  ctx.restore();
}

function drawFaceAndPectoral(ctx, species) {
  const { fin, glow: light } = species.colors;
  ctx.beginPath();
  ctx.moveTo(-.224, .013);
  ctx.bezierCurveTo(-.108, -.003, -.011, .076, .064, .15);
  ctx.bezierCurveTo(-.044, .141, -.133, .131, -.199, .079);
  ctx.closePath();
  ctx.fillStyle = verticalInk(ctx, 0, .148, fin, species.colors.body, light);
  ctx.fill();
  ctx.strokeStyle = light + 'bd';
  ctx.lineWidth = .0024;
  ctx.stroke();
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(-.201 + i * .009, .033 + i * .006);
    ctx.quadraticCurveTo(-.14 + i * .019, .09, -.112 + i * .034, .121 + i * .005);
    ctx.strokeStyle = light + '75';
    ctx.lineWidth = .0019;
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.moveTo(-.289, -.105);
  ctx.bezierCurveTo(-.239, -.067, -.204, .012, -.273, .096);
  ctx.strokeStyle = '#231932b8';
  ctx.lineWidth = .008;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-.279, -.103);
  ctx.bezierCurveTo(-.225, -.054, -.202, .021, -.261, .091);
  ctx.strokeStyle = light + 'ae';
  ctx.lineWidth = .003;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-.478, .024);
  ctx.quadraticCurveTo(-.428, .052, -.387, .048);
  ctx.strokeStyle = '#281f3e';
  ctx.lineWidth = .008;
  ctx.stroke();
  ellipse(ctx, -.47, .028, .013, .005, light);
  glow(ctx, -.372, -.038, .075, light + '75');
  ellipse(ctx, -.372, -.038, .037, .037, '#182135');
  ellipse(ctx, -.374, -.039, .026, .027, light);
  ellipse(ctx, -.379, -.038, .013, .019, '#1b192e');
  ellipse(ctx, -.383, -.049, .007, .007, '#fff7dd');

  if (species.id === 'ninth-leviathan') {
    ctx.beginPath();
    ctx.moveTo(-.332, -.132);
    ctx.bezierCurveTo(-.397, -.21, -.476, -.195, -.507, -.158);
    ctx.strokeStyle = light;
    ctx.lineWidth = .006;
    ctx.stroke();
    glow(ctx, -.51, -.157, .092, '#ffe0a8a6');
    star(ctx, -.51, -.157, .029, '#fff2c9');
    ctx.beginPath();
    ctx.moveTo(-.461, .057);
    ctx.quadraticCurveTo(-.471, .113, -.379, .147);
    ctx.strokeStyle = light + 'bd';
    ctx.lineWidth = .003;
    ctx.stroke();
  }
}

function fishDimensions(species, size, flip) {
  const { length, depth } = species.shape;
  const slender = species.id === 'ninth-leviathan' ? .67 : 1;
  return { width: size * (.8 + length * .16) * (flip ? -1 : 1), height: size * (.70 + depth * .30) * slender };
}

export function fishMouth(species, x, y, size, angle, flip = false) {
  const { width, height } = fishDimensions(species, size, flip);
  const offsetX = -.48 * width;
  const offsetY = .025 * height;
  return { x: x + offsetX * Math.cos(angle) - offsetY * Math.sin(angle), y: y + offsetX * Math.sin(angle) + offsetY * Math.cos(angle) };
}

export function drawFish(ctx, species, x, y, size, angle = 0, flip = false, time = 0, silhouette = '') {
  const { body, fin, glow: light } = species.colors;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const { width, height } = fishDimensions(species, size, flip);
  ctx.scale(width, height);
  drawTail(ctx, species, Math.sin(time * 7.2) * .11, silhouette);
  drawDorsal(ctx, species, silhouette);
  bodyPath(ctx);
  ctx.fillStyle = silhouette || verticalInk(ctx, -.17, .18, fin, body, species.colors.belly);
  ctx.fill();
  if (!silhouette) {
    drawBellyAndPattern(ctx, species, time);
    bodyPath(ctx);
    ctx.strokeStyle = light + 'd9';
    ctx.lineWidth = .003;
    ctx.stroke();
    drawFaceAndPectoral(ctx, species);
  }
  ctx.restore();
}

export function drawLeapingFish(ctx, species, leap, time) {
  const { x, y, size, angle, progress, wake } = leap;
  const light = species.colors.glow;
  const wash = ctx.createRadialGradient(x, y + size * .18, 12, x, y + size * .18, size * .68);
  wash.addColorStop(0, light + '27');
  wash.addColorStop(1, '#00000000');
  ellipse(ctx, x, y + size * .18, size * .67, size * .39, wash);
  if (wake) {
    const radius = size * (.15 + progress * .23);
    ellipse(ctx, wake.x, wake.y, radius * 1.14, radius * .15, '#89e6fa6a', true, 1.6);
    ellipse(ctx, wake.x, wake.y, radius * .87, radius * .11, '#baf5ffb0', true, 2.2);
    ellipse(ctx, wake.x, wake.y, radius * .52, radius * .07, '#e5fbfff0', true, 1.5);
  }
  const flareX = x + size * .23;
  const flareY = y + size * .21;
  const drops = species.id === 'ninth-leviathan' ? 49 : 27;
  for (let index = 0; index < drops; index++) {
    const along = index / drops;
    const lift = Math.sin(along * Math.PI);
    const dropX = flareX + (along - .58) * size * .89 + Math.sin(index * 7) * size * .073;
    const dropY = flareY - lift * size * (.17 + (index % 4) * .061) + Math.cos(index * 6.7) * (7 + progress * 19);
    ctx.globalAlpha = .35 + (index % 7) * .09;
    ellipse(ctx, dropX, dropY, Math.max(1, size * (.0022 + (index % 3) * .0014)), Math.max(1, size * (.004 + (index % 5) * .0016)), '#c9f9ff', false, 1, -.21 + along);
  }
  ctx.globalAlpha = 1;
  drawFish(ctx, species, x, y, size, angle, false, time);
}
