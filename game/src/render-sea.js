import { FIELD, clamp } from './config.js';
import { createSeededRandom } from './random.js';
import { currentWater } from './voyage.js';
import { castTarget } from './animation.js';
import { ellipse, glow, polygon, segment, star } from './canvas.js';

const { width, height, horizon } = FIELD;
const draft = createSeededRandom(9231);
const skyLights = Array.from({ length: 146 }, () => [draft() * width, 88 + draft() * 190, draft(), draft() * 7]);
const plankton = Array.from({ length: 85 }, () => [draft() * width, 332 + draft() * 383, draft(), draft() * 6]);
const foam = Array.from({ length: 99 }, () => [draft() * width, draft(), draft(), draft() * 8]);
const farRocks = [[-90, 173, 92], [82, 190, 62], [224, 160, 39], [363, 158, 54], [491, 200, 53], [710, 130, 43], [862, 248, 75], [1100, 280, 105]];
const nearRocks = [[-95, 274, 113], [175, 167, 54], [369, 150, 37], [922, 211, 59], [1129, 209, 99]];

const skyBand = {
  dusk: ['#171630', '#714b64', '#e89c85'],
  midnight: ['#070c20', '#232b51', '#54758d'],
  'pre-dawn': ['#121832', '#3f4575', '#9b87a5'],
  dawn: ['#292342', '#a4586b', '#ffbc87'],
};

function drawStars(ctx, t, daylight) {
  for (const [x, y, mass, phase] of skyLights) {
    ctx.globalAlpha = (daylight ? .24 : .32 + mass * .47) * (.83 + Math.sin(t + phase) * .17);
    if (mass > .96) star(ctx, x, y, 3.6, '#e6f4ff');
    else ellipse(ctx, x, y, .45 + mass * 1.0, .45 + mass * 1.0, '#e6f4ff');
  }
  ctx.globalAlpha = 1;
}

function drawMoonAndSun(ctx, game, daylight) {
  const x = daylight ? 885 : 442;
  const y = daylight ? 208 : 161;
  glow(ctx, x, y, daylight ? 172 : 106, daylight ? '#ffb17889' : '#a7e6f951');
  const shine = ctx.createLinearGradient(x - 15, y - 37, x + 15, y + 39);
  shine.addColorStop(0, '#fff2cf');
  shine.addColorStop(1, daylight ? '#ff9d78' : '#b4d6ec');
  ellipse(ctx, x, y, daylight ? 40 : 33, daylight ? 40 : 33, shine);
  if (!daylight) {
    ellipse(ctx, x - 13, y + 7, 6, 4, '#789caf3a', false, 1, -.4);
    ellipse(ctx, x + 12, y - 10, 7, 4, '#7693a329', false, 1, .45);
    ellipse(ctx, x + 8, y + 17, 9, 4, '#839da93d', false, 1, .3);
    ellipse(ctx, x, y, 43, 43, '#d4f1ff47', true);
  } else {
    for (let row = 0; row < 5; row++) {
      const cloudY = y + row * 13 - 21;
      segment(ctx, x - 86 + row * 5, cloudY, x + 77 + row * 13, cloudY, '#e38e795f', 1.8 + row * .5);
    }
  }
}

function drawAurora(ctx, t) {
  const bands = [
    [185, 55, 48, '#50ffdb85', '#89ffe0'],
    [225, 78, 64, '#756bffae', '#bea6ff'],
    [149, 49, 22, '#74f1f87d', '#91ffe9'],
  ];
  for (const [baseline, amplitude, spread, color, edge] of bands) {
    const wave = x => baseline + Math.sin(x / 171 + t * .24) * amplitude * .42
      + Math.sin(x / 278 + 2.6) * amplitude - x * .055;
    ctx.beginPath();
    ctx.moveTo(0, wave(0));
    for (let x = 12; x <= width + 12; x += 12) ctx.lineTo(x, wave(x));
    for (let x = width + 12; x >= 0; x -= 12) ctx.lineTo(x, wave(x) - spread - Math.sin(x / 151) * 20);
    ctx.closePath();
    const colorFalloff = ctx.createLinearGradient(0, baseline - spread - 43, 0, baseline + 25);
    colorFalloff.addColorStop(0, '#00000000');
    colorFalloff.addColorStop(.6, color);
    colorFalloff.addColorStop(1, '#00000000');
    ctx.fillStyle = colorFalloff;
    ctx.fill();
    for (let x = 7; x < width; x += 7) {
      const shimmer = Math.sin(x * .104 + t) * .25 + .43;
      ctx.globalAlpha = shimmer * .29;
      segment(ctx, x, wave(x) - 1, x + 9, wave(x) - 15 - (1 + Math.sin(x / 45)) * 19, edge, 1);
    }
    ctx.globalAlpha = .3;
    ctx.beginPath();
    ctx.moveTo(0, wave(0));
    for (let x = 10; x <= width + 10; x += 10) ctx.lineTo(x, wave(x));
    ctx.strokeStyle = edge;
    ctx.lineWidth = 1.15;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

function drawWeather(ctx, game) {
  const time = game.clock;
  if (game.weather === 'aurora') drawAurora(ctx, time);
  if (game.weather === 'mist') {
    for (let layer = 0; layer < 5; layer++) {
      const x = 70 + layer * 290 + Math.sin(time * .21 + layer) * 83;
      const fog = ctx.createRadialGradient(x, 279 - layer * 7, 6, x, 279 - layer * 7, 280);
      fog.addColorStop(0, '#d5e8ed55');
      fog.addColorStop(1, '#00000000');
      ellipse(ctx, x, 279 - layer * 7, 310, 17 + layer * 3, fog);
    }
  }
  if (game.weather === 'rain' || game.weather === 'starfall') {
    const rain = game.weather === 'rain';
    for (let i = 0; i < (rain ? 57 : 13); i++) {
      const x = (i * 417 + time * (rain ? 190 : 136)) % (width + 60) - 30;
      const y = 81 + (i * 113 + time * (rain ? 270 : 76)) % (rain ? 630 : 203);
      segment(ctx, x, y, x + (rain ? 9 : 30), y + (rain ? 24 : 12), rain ? '#adcef052' : '#ffe5ada0', rain ? 1 : 1.8);
      if (!rain) star(ctx, x + 30, y + 12, 3, '#fff0ba');
    }
  }
}

function drawIsland(ctx, x, base, breadth, elevation, color, face, index) {
  const peak = x + breadth * .47;
  polygon(ctx, [[x, base], [x + breadth * .13, base - elevation * .22], [x + breadth * .26, base - elevation * .64],
    [x + breadth * .40, base - elevation * .7], [peak, base - elevation], [x + breadth * .61, base - elevation * .78],
    [x + breadth * .73, base - elevation * .75], [x + breadth * .83, base - elevation * .23], [x + breadth, base + 1]], color);
  polygon(ctx, [[peak, base - elevation], [x + breadth * .61, base - elevation * .78], [x + breadth * .73, base - elevation * .75],
    [x + breadth * .83, base - elevation * .23], [x + breadth, base + 1], [x + breadth * .44, base],
    [x + breadth * .62, base - elevation * .35]], face);
  for (let ridge = 0; ridge < 5; ridge++) {
    const shift = (ridge - 2) * breadth * .048;
    segment(ctx, peak + shift, base - elevation * (.48 + ridge * .045), peak - breadth * .12 + shift * 2, base - elevation * .13, '#adc9d012', 1 + (index % 3));
  }
}

function drawArchipelago(ctx, game, water, dawn) {
  for (const [index, [x, breadth, elevation]] of farRocks.entries()) {
    drawIsland(ctx, x, horizon - 2, breadth, elevation * (.80 + water.difficulty * .12),
      dawn ? '#665069' : '#384352', dawn ? '#85586a' : '#4a5569', index);
  }
  for (const [index, [x, breadth, elevation]] of nearRocks.entries()) {
    drawIsland(ctx, x, horizon + 4, breadth, elevation * (.76 + water.difficulty * .14),
      dawn ? '#25253a' : '#111b2b', dawn ? '#43374b' : '#1e2c40', index);
  }
  const beacon = 411;
  const signal = .73 + Math.sin(game.clock * 1.2) * .13;
  const beam = ctx.createLinearGradient(beacon, 0, beacon + 216, 0);
  beam.addColorStop(0, '#ffdb935e');
  beam.addColorStop(1, '#ffdb9300');
  polygon(ctx, [[beacon, 245], [beacon + 245, 220 + Math.sin(game.clock * .3) * 12], [beacon + 245, 258]], beam);
  polygon(ctx, [[beacon - 8, 277], [beacon - 5, 246], [beacon + 5, 246], [beacon + 9, 277]], '#0c1b2c');
  polygon(ctx, [[beacon - 8, 245], [beacon, 239], [beacon + 8, 245]], '#0b1421');
  glow(ctx, beacon, 247, 19, '#ffc8748c');
  ellipse(ctx, beacon, 247, 3.1 * signal, 2.5, '#ffe3a6');
}

function drawWaves(ctx, game, water, dawn) {
  const time = game.clock;
  const ocean = ctx.createLinearGradient(0, horizon, 0, height);
  ocean.addColorStop(0, dawn ? '#bc7e7c' : '#38546d');
  ocean.addColorStop(.21, water.palette.water);
  ocean.addColorStop(.60, dawn ? '#153c50' : '#112c47');
  ocean.addColorStop(1, '#081725');
  ctx.fillStyle = ocean;
  ctx.fillRect(0, horizon + 4, width, height - horizon);
  segment(ctx, 0, horizon + 4, width, horizon + 4, dawn ? '#ffc79b88' : '#bad6ed73');
  for (let row = 1; row <= 20; row++) {
    const depth = row / 20;
    const y = horizon + 7 + depth ** 1.73 * (height - horizon);
    const amplitude = 1.25 + depth ** 1.65 * 12;
    const wave = x => y + Math.sin(x / (67 + depth * 68) + time * .84 + row * 1.55) * amplitude
      + Math.sin(x / (28 + depth * 34) - time * .92 + row) * amplitude * .37;
    ctx.beginPath();
    ctx.moveTo(0, wave(0));
    for (let x = 18; x <= width + 18; x += 18) ctx.lineTo(x, wave(x));
    for (let x = width + 18; x >= 0; x -= 18) ctx.lineTo(x, wave(x) + 2 + depth * 12);
    ctx.closePath();
    ctx.fillStyle = row % 3 === 0 ? '#87c3df18' : row % 3 === 1 ? '#050e2438' : '#4e80b620';
    ctx.fill();
    ctx.strokeStyle = dawn ? '#c2cfcc31' : '#7ec2eb38';
    ctx.lineWidth = 1 + depth * 1.4;
    ctx.stroke();
  }
  for (const [x, depth, size, offset] of foam) {
    const y = horizon + 8 + depth ** 1.3 * 400 + Math.sin(time * 1.26 + offset) * (2 + depth * 3);
    const shift = Math.sin(time * .58 + offset) * (5 + depth * 15);
    ctx.globalAlpha = (.14 + size * .43) * (.65 + Math.cos(time * .9 + offset) * .35);
    segment(ctx, x + shift, y, x + shift + (3 + size * 41) * (.3 + depth), y - .5, dawn ? '#f6c09a' : '#a2e1ed', .7 + depth * 1.1);
  }
  ctx.globalAlpha = 1;
}

function drawReflections(ctx, game, dawn) {
  const source = dawn ? 885 : 442;
  for (let i = 0; i < 42; i++) {
    const depth = i / 42;
    const y = horizon + 9 + depth ** 1.47 * 267;
    const x = source + Math.sin(i * 2.57 + game.clock * 1.45) * (8 + depth * 54);
    const length = (4 + (1 + Math.sin(i * 8.31)) * 21) * (1 - depth * .66);
    ctx.globalAlpha = (.4 + Math.cos(i * 1.73) * .22) * (1 - depth * .9);
    ellipse(ctx, x, y, length, .8 + depth * .8, dawn ? '#ffe1a6' : '#b8e6ff');
  }
  for (let i = 0; i < 18; i++) {
    const y = 483 + i * 4.2;
    const x = 125 + Math.sin(i * 2 + game.clock * 2) * (7 + i * 2);
    ctx.globalAlpha = .60 * (1 - i / 19);
    ellipse(ctx, x, y, 12 + Math.sin(i) * 6 + i * .75, 1, '#ffce82');
  }
  if (game.shot === 'cover') {
    for (const [x, y, mass, phase] of skyLights) {
      if (mass < .77) continue;
      const depth = ((278 - y) / 190) ** 1.5;
      const surface = horizon + 15 + depth * 208;
      const drift = Math.sin(game.clock * 1.2 + phase) * (4 + depth * 8);
      const length = 3 + depth * 8 + (mass - .77) * 16;
      ctx.globalAlpha = (.12 + (mass - .77) * .55) * (.85 + Math.sin(game.clock + phase) * .15);
      ellipse(ctx, x + drift, surface, length, .8 + depth * .32, '#c6e6ff');
    }
  }
  ctx.globalAlpha = 1;
}

function drawUnderwaterLife(ctx, game) {
  for (const [x, y, mass, phase] of plankton) {
    ctx.globalAlpha = (.12 + mass * .36) * (.68 + Math.sin(game.clock * 1.3 + phase) * .30);
    ellipse(ctx, x + Math.sin(game.clock + phase) * 7, y + Math.cos(phase + game.clock * .7) * 3,
      .7 + mass * 1.5, .6 + mass * .65, mass > .77 ? '#bbffcc' : '#72ade2');
  }
  ctx.globalAlpha = 1;
  const waiting = game.fishing.phase === 'waiting' || game.fishing.phase === 'bite';
  const target = castTarget(game.fishing);
  const approach = waiting ? clamp(game.fishing.elapsed / Math.max(1, game.fishing.waitTime), 0, 1) : 0;
  for (let index = 0; index < 7; index++) {
    const x = waiting ? target.x + (index - 3) * (48 - approach * 7) + Math.sin(game.clock * .8 + index) * 35
      : 185 + index * 143 + Math.sin(game.clock * .7 + index) * 46;
    const y = waiting ? target.y + 52 + (index % 3) * 28 - approach * 16 : 553 + Math.sin(index * 6.1) * 67;
    const size = 12 + (index % 3) * 5;
    ellipse(ctx, x, y, size * 1.3, size * .38, '#071929a0', false, 1, -.12);
    polygon(ctx, [[x + size * .81, y], [x + size * 1.82, y - size * .48], [x + size * 1.69, y + size * .32]], '#071929a0');
    segment(ctx, x - size * .78, y + 1, x - size * .45, y, '#99d1ca67');
  }
}

export function drawSkyAndSea(ctx, game) {
  const water = currentWater(game);
  const dawn = game.time === 'dawn';
  const [night, middle, horizonColor] = skyBand[game.time];
  const sky = ctx.createLinearGradient(0, 0, 0, horizon + 12);
  sky.addColorStop(0, night);
  sky.addColorStop(.48, water.palette.sky);
  sky.addColorStop(.81, middle);
  sky.addColorStop(1, horizonColor);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  drawStars(ctx, game.clock, dawn);
  drawMoonAndSun(ctx, game, dawn);
  if (game.weather !== 'rain') drawWeather(ctx, game);
  drawArchipelago(ctx, game, water, dawn);
  drawWaves(ctx, game, water, dawn);
  drawReflections(ctx, game, dawn);
  drawUnderwaterLife(ctx, game);
  if (game.weather === 'rain') drawWeather(ctx, game);
}
