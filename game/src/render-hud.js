import { FONT, PALETTE, clamp, lerp } from './config.js';
import { dayWorth, formatCoins } from './economy.js';
import { equippedGear } from './gear.js';
import { RARITIES } from './species.js';
import { MAX_TENSION, TENSION_THRESHOLDS, tensionZone, surgeStatus } from './fishing.js';
import { currentWater } from './voyage.js';
import { hookPosition } from './animation.js';
import { caption, ellipse, glow, panel, polygon, segment, star } from './canvas.js';

const labels = { 'pre-dawn': 'Pre-dawn', dusk: 'Dusk', midnight: 'Midnight', dawn: 'Dawn', clear: 'Clear', starfall: 'Starfall', mist: 'Mist', rain: 'Rain', aurora: 'Aurora' };
export const NAV_BUTTONS = [
  { key: 'F', value: 'play', title: 'Fish', x: 30, y: 674, w: 100, h: 32 },
  { key: 'J', value: 'journal', title: 'Journal', x: 139, y: 674, w: 121, h: 32 },
  { key: 'Tab', value: 'map', title: 'Chart & shop', x: 269, y: 674, w: 165, h: 32 },
  { key: 'H', value: 'help', title: 'Help', x: 1051, y: 674, w: 91, h: 32 },
  { key: 'M', value: 'mute', title: 'Sound', x: 1150, y: 674, w: 101, h: 32 },
];

export function drawHud(ctx, game) {
  ctx.fillStyle = '#0b1425f4';
  ctx.fillRect(0, 0, 1280, 86);
  segment(ctx, 0, 85, 1280, 85, '#89abb17c');
  segment(ctx, 28, 85, 249, 85, PALETTE.gold, 1.6);
  ellipse(ctx, 51, 43, 20, 22, '#687480', true);
  star(ctx, 51, 43, 18, PALETTE.gold, .19);
  ellipse(ctx, 51, 43, 4.2, 4.2, '#fff8dd');
  caption(ctx, 'THE NINTH', 86, 39, { font: FONT.title, size: 20, tracking: 1.1 });
  caption(ctx, 'LANTERN SEA', 86, 62, { font: FONT.title, size: 20, tracking: 1.1, color: PALETTE.gold });

  const water = currentWater(game);
  caption(ctx, water.name, 278, 41, { size: 23, font: FONT.title });
  caption(ctx, `${labels[game.time]}  ·  ${labels[game.weather]}`, 279, 64, { size: 15, color: PALETTE.muted });
  caption(ctx, `Caught ${game.log.length}`, 524, 52, { size: 29, weight: 750 });
  caption(ctx, 'DAY WORTH', 690, 28, { size: 13, tracking: 2, color: PALETTE.muted });
  caption(ctx, formatCoins(dayWorth(game.log)), 688, 62, { size: 32, weight: 750, color: PALETTE.gold });
  const { bait } = equippedGear(game.gear);
  caption(ctx, 'BAIT', 899, 28, { size: 13, tracking: 2, color: PALETTE.muted });
  caption(ctx, bait.name + (bait.id === 'bread' ? '' : ` ×${game.baitStock[bait.id] ?? 0}`), 899, 60, { size: 20, maxWidth: 177 });
  caption(ctx, 'COINS', 1248, 28, { size: 13, tracking: 2, align: 'right', color: PALETTE.muted });
  caption(ctx, formatCoins(game.coins), 1248, 60, { size: 25, align: 'right', color: PALETTE.gold });
  for (const x of [259, 506, 666, 878, 1092]) segment(ctx, x, 22, x, 66, '#5064748c');
}

export function drawCatchLog(ctx, game, x = 1022, y = 207, width = 230, compact = false) {
  const rowHeight = compact ? 39 : 56;
  const rows = game.log.slice(-4).reverse();
  const height = 51 + rowHeight * 4;
  panel(ctx, x, y, width, height, { fill: '#0b1727ee', stroke: '#77999e', radius: 10 });
  caption(ctx, 'Catch Log', x + 15, y + 32, { size: compact ? 21 : 24, font: FONT.title });
  caption(ctx, `DAY ${game.day}`, x + width - 14, y + 30, { size: 12, align: 'right', tracking: 1.3, color: PALETTE.gold });
  if (!rows.length) {
    caption(ctx, 'No fish landed today', x + 15, y + 80, { size: 15, color: PALETTE.muted });
    return;
  }
  rows.forEach((fish, index) => {
    const top = y + 45 + index * rowHeight;
    const ink = RARITIES[fish.rarity].color;
    segment(ctx, x + 12, top, x + width - 12, top, '#425a67');
    star(ctx, x + 19, top + 17, 5, ink, .40);
    caption(ctx, fish.name, x + 31, top + 21, { color: ink, size: compact ? 12 : 16, maxWidth: compact ? width - 130 : width - 44 });
    if (compact) {
      caption(ctx, `${fish.kg.toFixed(1)} kg`, x + width - 66, top + 21, { size: 12, align: 'right' });
      caption(ctx, formatCoins(fish.coins), x + width - 13, top + 21, { size: 12, color: PALETTE.gold, align: 'right' });
    } else {
      caption(ctx, `${fish.kg.toFixed(1)} kg`, x + 31, top + 43, { size: 15, color: PALETTE.muted });
      caption(ctx, formatCoins(fish.coins), x + width - 14, top + 43, { size: 16, color: PALETTE.gold, align: 'right' });
    }
  });
}

export function drawDaySummary(ctx, game) {
  const summary = game.daySummary;
  if (!summary || game.clock >= summary.until) return;
  panel(ctx, 30, 104, 400, 42, { fill: '#0b1728f4', stroke: PALETTE.gold, radius: 7 });
  caption(ctx, `Day ${summary.day} — yesterday was worth ${formatCoins(summary.worth)}`, 48, 131,
    { size: 18, color: PALETTE.gold, maxWidth: 364 });
}

const zones = [
  { name: 'SLACK', start: 0, color: '#75a9dc' },
  { name: 'SWEET', start: TENSION_THRESHOLDS.sweet, color: '#75e2bc' },
  { name: 'STRAIN', start: TENSION_THRESHOLDS.strain, color: '#ffcc77' },
  { name: 'DANGER', start: TENSION_THRESHOLDS.danger, color: '#ff8387' },
];

export function drawTensionGauge(ctx, game) {
  const { fishing } = game;
  const x = 30;
  const y = 550;
  const width = 472;
  const warning = surgeStatus(fishing);
  const zone = tensionZone(fishing.tension);
  const danger = zone === 'danger' || Boolean(warning);
  const ink = danger ? PALETTE.red : PALETTE.gold;
  panel(ctx, x, y, width, 102, { fill: '#0b1728f5', stroke: danger ? '#f3998d' : '#80939c', radius: 9 });
  caption(ctx, 'LINE TENSION', x + 17, y + 26, { size: 14, color: ink, tracking: 1.7 });
  caption(ctx, Math.round(fishing.tension) + '%', x + width - 17, y + 28, { size: 25, color: PALETTE.paper, align: 'right' });
  const trackX = x + 16;
  const trackWidth = width - 32;
  const trackPosition = tension => lerp(trackX, trackX + trackWidth, clamp(tension / MAX_TENSION, 0, 1));
  zones.forEach((part, index) => {
    const from = trackPosition(part.start);
    const span = trackPosition(zones[index + 1]?.start ?? MAX_TENSION) - from;
    ctx.globalAlpha = danger && part.name === 'DANGER' ? .91 + Math.sin(game.clock * 9) * .09 : .92;
    panel(ctx, from, y + 43, span, 20, { fill: part.color, stroke: null, radius: 2 });
    ctx.globalAlpha = 1;
    caption(ctx, part.name, from + span / 2, y + 83, { size: 12, color: part.color, tracking: .72, align: 'center' });
  });
  const needle = trackPosition(fishing.tension);
  polygon(ctx, [[needle - 7, y + 37], [needle + 7, y + 37], [needle, y + 49]], '#fff5dd', '#0c192a', 1.3);
  segment(ctx, needle, y + 47, needle, y + 66, '#19223c', 2);
  if (fishing.wear > .04) segment(ctx, trackX, y + 94, trackX + trackWidth * fishing.wear, y + 94, PALETTE.red, 2);
}

export function drawStaminaAndDistance(ctx, game) {
  const { fishing } = game;
  const x = 514;
  const y = 550;
  panel(ctx, x, y, 271, 102, { fill: '#0b1728f5', stroke: '#80939c', radius: 9 });
  caption(ctx, 'FISH STAMINA', x + 15, y + 25, { size: 13, tracking: 1.4 });
  caption(ctx, Math.round(fishing.stamina * 100) + '%', x + 253, y + 25, { size: 17, color: PALETTE.teal, align: 'right' });
  panel(ctx, x + 15, y + 34, 241, 12, { fill: '#294155', stroke: null, radius: 4 });
  panel(ctx, x + 15, y + 34, 241 * fishing.stamina, 12, { fill: '#88eac5', stroke: null, radius: 4 });
  caption(ctx, 'DISTANCE', x + 15, y + 70, { size: 13, tracking: 1.4 });
  caption(ctx, `${Math.ceil(fishing.distance)} m`, x + 253, y + 70, { size: 17, align: 'right' });
  panel(ctx, x + 15, y + 80, 241, 6, { fill: '#294155', stroke: null, radius: 3 });
  panel(ctx, x + 15, y + 80, 241 * fishing.distance / fishing.maxDistance, 6, { fill: '#8cc9e6', stroke: null, radius: 3 });
}

function signalBadge(ctx, x, y, symbol, ink) {
  glow(ctx, x, y, 53, ink + '71');
  ellipse(ctx, x, y, 23, 23, '#16263c', false);
  ellipse(ctx, x, y, 23, 23, ink, true, 2);
  caption(ctx, symbol, x, y + 11, { align: 'center', size: 31, color: ink, weight: 800 });
}

export function drawSpeciesPlate(ctx, game) {
  const { fishing } = game;
  if (!fishing.fish || fishing.phase !== 'reeling') return;
  const fish = fishing.fish;
  const royalty = RARITIES[fish.rarity].color;
  const x = 520;
  const y = 460;
  const width = 460;
  panel(ctx, x, y, width, 67, { fill: '#10192cef', stroke: royalty, radius: 8 });
  star(ctx, x + 20, y + 20, 7, royalty);
  caption(ctx, fish.rarity.toUpperCase(), x + 36, y + 25, { size: 13, color: royalty, tracking: 1.2 });
  if (game.shot === 'cover') caption(ctx, '~182 kg', x + width - 15, y + 25, { size: 14, color: royalty, align: 'right' });
  caption(ctx, fish.name, x + 16, y + 52, { size: 26, font: FONT.title, maxWidth: width - 30 });
}

export function drawPromptBanner(ctx, game) {
  const { fishing } = game;
  const phase = fishing.phase;
  const warning = phase === 'reeling' && surgeStatus(fishing);
  if (warning || phase === 'bite') {
    const bite = phase === 'bite';
    const x = bite ? 541 : 538;
    const y = bite ? 113 : 104;
    const width = bite ? 331 : 462;
    const color = bite ? PALETTE.gold : '#ffb292';
    panel(ctx, x, y, width, 56, { fill: '#221b2bea', stroke: color, radius: 7, line: 1.8 });
    star(ctx, x + 23, y + 28, 9, color);
    caption(ctx, bite ? 'STRIKE!' : 'IT RUNS — EASE OFF!', x + 44, y + 37, { size: 29, color, weight: 820, tracking: .4 });
    if (bite) {
      const hook = hookPosition(game);
      const window = 1 - clamp(fishing.elapsed / fishing.biteWindow, 0, 1);
      segment(ctx, x + 2, y + 55, x + 2 + (width - 4) * window, y + 55, color, 2.4);
      signalBadge(ctx, hook.x, hook.y - 48, '!', color);
    }
  }
  if (phase === 'reeling' || phase === 'caught') return;
  let title = 'AIM THE CAST';
  let detail = 'Hold Space or click to charge';
  if (phase === 'charging') {
    title = 'CAST POWER';
    detail = 'Release to cast';
  } else if (phase === 'casting') {
    title = 'CAST AWAY';
    detail = 'Watch for the splash';
  } else if (phase === 'waiting') {
    title = 'WATCH THE BOBBER';
    detail = 'Wait for STRIKE!';
  } else if (phase === 'bite') {
    title = 'SET THE HOOK';
    detail = 'Press Space or click now';
  } else if (phase === 'escaped' || phase === 'linebreak') {
    title = phase === 'linebreak' ? 'THE LINE SNAPPED' : fishing.cause === 'run' ? 'FISH ESCAPED' : 'MISSED THE BITE';
    detail = fishing.cause === 'early' ? 'Too early. Wait for STRIKE!' : 'Press Space to cast again';
  }
  panel(ctx, 30, 559, 446, 91, { fill: '#0b1728f4', stroke: '#849ea5', radius: 9 });
  caption(ctx, title, 47, 589, { size: 20, tracking: 1.25, color: PALETTE.gold });
  caption(ctx, detail, 47, 618, { size: 17, color: PALETTE.paper });
  if (phase === 'charging' || phase === 'casting' || game.shot === 'cast') {
    panel(ctx, 47, 630, 408, 7, { fill: '#3b4655', stroke: null, radius: 3 });
    panel(ctx, 47, 630, 408 * (phase === 'charging' ? fishing.charge : fishing.power), 7, { fill: PALETTE.gold, stroke: null, radius: 3 });
  }
}

export function drawNavigation(ctx, game) {
  ctx.fillStyle = '#0b1425f5';
  ctx.fillRect(0, 664, 1280, 56);
  segment(ctx, 0, 664, 1280, 664, '#6e889a');
  for (const button of NAV_BUTTONS) {
    const selected = game.screen === button.value;
    const title = button.value === 'mute' && game.muted ? 'Muted' : button.title;
    panel(ctx, button.x, button.y, button.w, button.h, { fill: selected ? '#28404b' : '#152336', stroke: selected ? PALETTE.teal : '#4d6470', radius: 6 });
    caption(ctx, button.key, button.x + 11, button.y + 21, { font: FONT.mono, size: 13, color: selected ? PALETTE.teal : PALETTE.gold });
    caption(ctx, title, button.x + 22 + button.key.length * 7, button.y + 21, { size: 14 });
  }
  const reeling = game.fishing.phase === 'reeling';
  const hint = game.screen === 'play' && reeling ? `HOLD Space to reel   ·   Q / E drag ${Math.round(game.fishing.drag * 100)}%`
    : game.screen === 'play' ? '← / → aim   ·   Space to cast'
      : `Day ${game.day}  ·  ${game.tide.name}`;
  caption(ctx, game.notice && game.noticeUntil > game.clock ? game.notice : hint, 743, 697, { size: 16, color: PALETTE.muted, align: 'center', maxWidth: 585 });
}
