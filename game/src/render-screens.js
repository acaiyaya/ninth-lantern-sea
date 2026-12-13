import { FONT, PALETTE } from './config.js';
import { formatCoins } from './economy.js';
import { CATCH_CARD_DELAY } from './fishing.js';
import { BAITS, RECIPES, shopCatalog } from './gear.js';
import { bestCatch, discoveredCount, journalGridCells } from './journal.js';
import { questProgress } from './quests.js';
import { RARITIES, SPECIES, speciesInWater } from './species.js';
import { nextWeather } from './voyage.js';
import { WATERS } from './waters.js';
import { caption, ellipse, glow, panel, polygon, segment, star } from './canvas.js';
import { drawFish } from './render-fish.js';

export const JOURNAL_GRID = { x: 36, y: 190, w: 113, h: 60, columns: 8 };
export const SHOP_TABS = ['rod', 'reel', 'line', 'bait', 'boat', 'craft'];
export const SHOP_TAB_STRIP = { x: 621, y: 148, w: 54, h: 30 };
export const SHOP_ROWS = { x: 621, y: 191, w: 327, h: 47 };
export const QUEST_BUTTON = { x: 852, y: 546, w: 93, h: 31 };
const CHART = { x: 35, y: 148, w: 553, h: 359 };
const SIDEBAR = { x: 977, y: 103, w: 275, h: 329 };

const title = { font: FONT.title, weight: 600 };
const textMuted = { color: PALETTE.muted, size: 13 };
const chartSpecies = WATERS.map(water => {
  const species = speciesInWater(water);
  const rarity = Object.keys(RARITIES).findLast(rank => species.some(fish => fish.rarity === rank));
  return `${species.length} species · up to ★ ${rarity[0].toUpperCase()}${rarity.slice(1)}`;
});

export function chartNode(water) {
  const x = CHART.x + 32 + water.mapX * (CHART.w - 60);
  const y = CHART.y + 18 + water.mapY * (CHART.h - 70);
  return { x, y, label: { x: x - 65, y: y + 15, w: 130, h: 48 } };
}

export function shopItems(game) {
  return game.shopTab === 'craft' ? RECIPES : shopCatalog().filter(item => item.kind === game.shopTab);
}

export function drawTitleScreen(ctx) {
  const shade = ctx.createLinearGradient(0, 0, 1032, 0);
  shade.addColorStop(0, '#0a1325f7');
  shade.addColorStop(.63, '#0a1325b7');
  shade.addColorStop(1, '#0a132500');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 86, 1040, 574);
  caption(ctx, 'THE NINTH', 70, 236, { ...title, size: 83, tracking: 1.2 });
  caption(ctx, 'LANTERN SEA', 65, 330, { ...title, size: 94, color: PALETTE.gold, tracking: 1.6 });
  segment(ctx, 73, 350, 642, 350, '#e5bc824d');
  caption(ctx, 'Cast for the fish that carry drowned stars.', 75, 399, { font: FONT.title, weight: 400, size: 29 });
  panel(ctx, 73, 438, 292, 58, { fill: '#e9bd7f', stroke: '#fff0c8', radius: 7, line: 1.2 });
  star(ctx, 96, 466, 8, '#3e3333');
  caption(ctx, 'Begin fishing', 113, 475, { size: 23, color: '#201d2b', weight: 750 });
  caption(ctx, 'Space', 345, 473, { font: FONT.mono, size: 15, align: 'right', color: '#3c3034' });
  caption(ctx, 'H opens the keeper’s guide', 76, 530, { size: 16, color: PALETTE.muted });
}

export function drawSidebar(ctx, game, drawScene) {
  const { x, y, w, h } = SIDEBAR;
  const journal = game.screen === 'journal';
  const previewHeight = journal ? 164 : h;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, previewHeight, 10);
  ctx.clip();
  panel(ctx, x, y, w, previewHeight, { fill: '#102339', stroke: null, radius: 0 });
  ctx.translate(x - 1, y + (journal ? -4 : 30));
  ctx.scale(.287, journal ? .32 : .49);
  drawScene(ctx, game, true);
  ctx.restore();

  if (journal) {
    drawJournalEntry(ctx, game, x, y + previewHeight, w, h - previewHeight);
    caption(ctx, 'FIELD NOTES', x + 13, y + 26, { size: 12, tracking: 1.8, color: PALETTE.gold });
    panel(ctx, x, y, w, h, { fill: null, stroke: '#718b99', radius: 10 });
    return;
  }

  const footer = ctx.createLinearGradient(0, y + h - 72, 0, y + h);
  footer.addColorStop(0, '#09162600');
  footer.addColorStop(.50, '#091626e8');
  footer.addColorStop(1, '#091626');
  panel(ctx, x + 1, y + h - 73, w - 2, 72, { fill: footer, stroke: null, radius: 6 });
  panel(ctx, x, y, w, h, { fill: null, stroke: '#718b99', radius: 10 });
  caption(ctx, 'ON THE WATER', x + 13, y + 26, { size: 12, tracking: 1.8, color: PALETTE.gold });
  const fish = game.fishing.fish;
  const showFish = fish && ['reeling', 'bite', 'caught'].includes(game.fishing.phase);
  caption(ctx, showFish ? fish.name : WATERS.find(water => water.id === game.water).name, x + 13, y + h - 15, { ...title, size: 20, maxWidth: w - 26 });
}

function drawJournalEntry(ctx, game, x, y, w, h) {
  const selected = game.journalSelected ?? bestCatch(game.journal)?.id;
  const species = SPECIES.find(fish => fish.id === selected);
  const entry = species && game.journal.entries[selected];
  const left = x + 13;
  const right = x + w - 13;
  panel(ctx, x, y, w, h, { fill: '#0c1828', stroke: null, radius: [0, 0, 10, 10] });
  segment(ctx, x + 1, y, x + w - 1, y, '#718b99');
  caption(ctx, entry ? species.name : 'Undiscovered', left, y + 25, { ...title, size: 21, maxWidth: w - 26 });
  const water = WATERS.find(water => water.id === species?.water);
  if (!entry) {
    caption(ctx, water ? `Fish ${water.name} to discover it.` : 'Land a fish to reveal its entry.', left, y + 51, textMuted);
    return;
  }

  ctx.font = `600 13px ${FONT.hud}`;
  let line = '';
  let baseline = y + 45;
  for (const word of species.blurb.split(' ')) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width > w - 26) {
      caption(ctx, line, left, baseline, textMuted);
      baseline += 16;
      line = word;
    } else {
      line = candidate;
    }
  }
  caption(ctx, line, left, baseline, textMuted);
  segment(ctx, left, y + 84, right, y + 84, '#405a68');
  const rarity = species.rarity[0].toUpperCase() + species.rarity.slice(1);
  const details = [
    ['Home water', water.name],
    ['Rarity', rarity, RARITIES[species.rarity].color],
    ['Weight range', `${species.minKg}–${species.maxKg} kg`],
    ['Best caught', `${entry.bestKg.toFixed(1)} kg · ${entry.count} landed`, PALETTE.gold],
  ];
  details.forEach(([label, value, color], index) => {
    const rowY = y + 102 + index * 17;
    caption(ctx, label, left, rowY, textMuted);
    caption(ctx, value, right, rowY, { size: 13, align: 'right', color });
  });
}

export function drawJournalScreen(ctx, game) {
  panel(ctx, 24, 103, 940, 550, { fill: '#0c1828f6', stroke: '#7893a1', radius: 12 });
  caption(ctx, 'Lantern Journal', 43, 144, { ...title, size: 39 });
  const titleWidth = ctx.measureText('Lantern Journal').width;
  caption(ctx, `${discoveredCount(game.journal)} of ${SPECIES.length} species`, 43 + titleWidth + 22, 143, { size: 24, color: PALETTE.gold });
  let legendX = 47;
  for (const [name, rarity] of Object.entries(RARITIES)) {
    star(ctx, legendX, 172, 5, rarity.color);
    caption(ctx, name[0].toUpperCase() + name.slice(1), legendX + 10, 177, { size: 13, color: rarity.color });
    legendX += 109;
  }
  caption(ctx, 'Arrow keys / Click to select', 944, 175, { ...textMuted, align: 'right' });
  const best = bestCatch(game.journal);
  const selected = game.journalSelected ?? best?.id;
  const cells = journalGridCells(game.journal);
  for (let index = 0; index < cells.length; index++) {
    const { species, entry } = cells[index];
    const column = index % JOURNAL_GRID.columns;
    const row = Math.floor(index / JOURNAL_GRID.columns);
    const x = JOURNAL_GRID.x + column * JOURNAL_GRID.w;
    const y = JOURNAL_GRID.y + row * JOURNAL_GRID.h;
    const active = selected === species.id;
    const ink = RARITIES[species.rarity].color;
    panel(ctx, x, y, JOURNAL_GRID.w - 6, JOURNAL_GRID.h - 5, {
      fill: entry ? '#192b3c' : '#111d2d', stroke: active ? PALETTE.gold : entry ? ink + '79' : '#385263', radius: 5,
    });
    drawFish(ctx, species, x + 53, y + 24, 60, -.06, false, 0, entry ? '' : '#37495b');
    if (entry) {
      caption(ctx, `×${entry.count}`, x + 101, y + 13, { size: 11, align: 'right', color: PALETTE.paper });
      caption(ctx, species.name.replace('The Ninth Lantern ', 'Ninth '), x + 53, y + 49, { size: 12, align: 'center', color: ink, maxWidth: 99 });
    } else {
      caption(ctx, '—', x + 53, y + 48, { size: 12, align: 'center', color: '#8babb1' });
    }
  }
  const specimen = SPECIES.find(species => species.id === best?.id);
  const bestLabel = best ? `${best.name}  ·  ${best.kg.toFixed(1)} kg  ·  ${formatCoins(best.coins)}` : 'Land a fish to begin your journal';
  panel(ctx, 36, 558, 899, 81, { fill: '#17283a', stroke: '#bea177', radius: 7 });
  if (specimen) drawFish(ctx, specimen, 108, 598, 110, -.11, false, game.clock);
  else star(ctx, 106, 598, 23, '#c9b384');
  caption(ctx, 'BEST CATCH', 178, 583, { size: 12, tracking: 1.55, color: PALETTE.gold });
  caption(ctx, bestLabel, 177, 610, { ...title, size: 23, maxWidth: 735 });
  if (specimen && specimen.id !== selected) caption(ctx, specimen.blurb, 178, 631, { ...textMuted, maxWidth: 738 });
}

const COASTS = [
  [[.04, .70], [.09, .52], [.15, .54], [.18, .62], [.23, .63], [.21, .77], [.14, .84], [.10, .81]],
  [[.21, .38], [.23, .29], [.30, .26], [.32, .18], [.39, .29], [.37, .43], [.32, .48], [.26, .46]],
  [[.39, .64], [.45, .57], [.50, .60], [.55, .55], [.59, .67], [.59, .76], [.49, .83], [.46, .78], [.40, .80]],
  [[.44, .28], [.45, .15], [.52, .19], [.56, .12], [.62, .19], [.61, .31], [.55, .39], [.52, .34], [.49, .41]],
  [[.70, .54], [.73, .46], [.75, .38], [.81, .34], [.86, .43], [.91, .43], [.92, .55], [.84, .62], [.79, .58]],
  [[.72, .15], [.73, .09], [.80, .06], [.83, .01], [.89, .07], [.88, .16], [.85, .20], [.79, .19]],
];

function drawChartContours(ctx) {
  for (const [index, coast] of COASTS.entries()) {
    const hue = WATERS[index].palette.glow;
    const points = coast.map(([x, y]) => [CHART.x + x * CHART.w, CHART.y + y * CHART.h]);
    const center = points.reduce(([x, y], [nextX, nextY]) => [x + nextX / points.length, y + nextY / points.length], [0, 0]);
    for (let ring = 3; ring >= 1; ring--) {
      const scale = 1 + ring * .22;
      const contour = points.map(([x, y]) => [center[0] + (x - center[0]) * scale, center[1] + (y - center[1]) * scale]);
      polygon(ctx, contour, ring === 3 ? '#2a546430' : null, '#87b6bd35');
    }
    polygon(ctx, points, '#385864', '#8ac2c9a9', 1.5);
    polygon(ctx, points.slice(0, 5).concat([center]), hue + '51', '#bad8cf5e', 1);
    for (let ridge = 0; ridge < 3; ridge++) {
      const x = center[0] + (ridge - 1) * 13;
      const y = center[1] - 6 + (ridge % 2) * 6;
      polygon(ctx, [[x - 7, y + 5], [x, y - 5], [x + 6, y + 4]], '#91adb15f');
    }
  }
}

function drawChart(ctx, game) {
  panel(ctx, CHART.x, CHART.y, CHART.w, CHART.h, { fill: '#193446', stroke: '#76949d', radius: 8 });
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(CHART.x, CHART.y, CHART.w, CHART.h, 8);
  ctx.clip();
  for (let x = CHART.x + 17; x < CHART.x + CHART.w; x += 29) segment(ctx, x, CHART.y, x, CHART.y + CHART.h, '#9ac3c316');
  for (let y = CHART.y + 16; y < CHART.y + CHART.h; y += 29) segment(ctx, CHART.x, y, CHART.x + CHART.w, y, '#9ac3c320');
  drawChartContours(ctx);
  const compassX = 91;
  const compassY = 222;
  ellipse(ctx, compassX, compassY, 30, 30, '#dfc69591', true);
  star(ctx, compassX, compassY, 25, '#d1c095');
  star(ctx, compassX, compassY, 9, '#f9e4b4');
  caption(ctx, 'N', compassX, compassY - 37, { ...title, size: 12, align: 'center', color: PALETTE.gold });
  ctx.setLineDash([4, 5]);
  for (let index = 1; index < WATERS.length; index++) {
    const from = chartNode(WATERS[index - 1]);
    const to = chartNode(WATERS[index]);
    segment(ctx, from.x, from.y, to.x, to.y, '#efd0a29b', 1.7);
  }
  ctx.setLineDash([]);
  WATERS.forEach((water, index) => {
    const { x, y, label } = chartNode(water);
    const owned = game.unlocked.includes(water.id);
    const selected = game.mapSelected === index;
    const color = owned ? PALETTE.teal : PALETTE.gold;
    glow(ctx, x, y, selected ? 32 : 15, color + '64');
    ellipse(ctx, x, y, selected ? 12 : 9, selected ? 12 : 9, '#182b3e', false);
    ellipse(ctx, x, y, selected ? 12 : 9, selected ? 12 : 9, color, true, selected ? 2 : 1);
    caption(ctx, String(index + 1), x, y + 4, { size: 10, align: 'center', color });
    panel(ctx, label.x, label.y, label.w, label.h, { fill: '#122336ee', stroke: selected ? color : '#738a8e', radius: 4 });
    caption(ctx, water.name, x, label.y + 14, { size: 12, align: 'center', maxWidth: 120 });
    caption(ctx, chartSpecies[index], x, label.y + 27, { size: 10, color: PALETTE.muted, align: 'center', maxWidth: 120 });
    caption(ctx, water.id === game.water ? 'HERE' : owned ? 'OPEN' : formatCoins(water.unlockCoins), x, label.y + 41, { size: 11, color, align: 'center' });
  });
  ctx.restore();
  const bonus = Math.round(game.tide.bonus * 100);
  const weather = nextWeather(game);
  panel(ctx, CHART.x + 10, 466, CHART.w - 20, 30, { fill: '#122336ee', stroke: '#587681', radius: 5 });
  caption(ctx, `${game.tide.name} · ${bonus >= 0 ? '+' : ''}${bonus}% bite rate`, CHART.x + 21, 486, { size: 13, color: PALETTE.teal });
  caption(ctx, `Next weather · ${weather[0].toUpperCase()}${weather.slice(1)}`, CHART.x + CHART.w - 21, 486, { size: 13, align: 'right' });
  caption(ctx, WATERS[game.mapSelected].tagline, CHART.x + 10, 528, { ...textMuted, size: 14 });
}

function shopEffect(item) {
  const percent = bonus => `+${Math.round(bonus * 100)}%`;
  if (item.cost) item = BAITS.find(bait => bait.id === item.id);
  if (item.reach !== undefined) return `${percent(item.reach - 1)} reach · +${item.strike}s strike window · ${percent(item.flex - 1)} flex`;
  if (item.speed !== undefined) return `${percent(item.speed - 1)} retrieve speed · ${percent(item.control - 1)} control`;
  if (item.strength !== undefined) return `${percent(item.strength - 1)} line strength`;
  if (item.stability !== undefined) return `${percent(item.stability - 1)} boat stability`;
  return `${percent(item.bite)} bite · ${percent(item.rarity)} rarity · +${item.strike}s strike window`;
}

function drawShop(ctx, game) {
  panel(ctx, 609, 102, 351, 435, { fill: '#0c1828f5', stroke: '#7893a1', radius: 11 });
  caption(ctx, 'Lantern Shop', 623, 134, { ...title, size: 29 });
  caption(ctx, formatCoins(game.coins), 946, 133, { size: 18, color: PALETTE.gold, align: 'right' });
  const tabNames = ['Rods', 'Reels', 'Lines', 'Bait', 'Boats', 'Craft'];
  SHOP_TABS.forEach((tab, index) => {
    const x = SHOP_TAB_STRIP.x + index * SHOP_TAB_STRIP.w;
    const active = tab === game.shopTab;
    panel(ctx, x, SHOP_TAB_STRIP.y, 50, SHOP_TAB_STRIP.h, { fill: active ? '#284651' : '#172a3b', stroke: active ? PALETTE.teal : '#465f72', radius: 5 });
    caption(ctx, tabNames[index], x + 25, 168, { size: 12, align: 'center', color: active ? PALETTE.teal : PALETTE.paper });
  });
  const items = shopItems(game);
  items.forEach((item, index) => {
    const y = SHOP_ROWS.y + SHOP_ROWS.h * index;
    const active = game.shopRow === index;
    const equipped = item.kind && game.gear[item.kind] === item.id;
    const owned = game.ownedGear.includes(item.id);
    const detail = item.cost ? Object.entries(item.cost).map(([material, amount]) => `${amount} ${material}`).join(' · ')
      : equipped ? (item.kind === 'bait' && !owned ? formatCoins(item.price) : 'Equipped')
        : owned ? 'Owned' : formatCoins(item.price);
    panel(ctx, SHOP_ROWS.x, y, SHOP_ROWS.w, SHOP_ROWS.h - 5, { fill: active ? '#293845' : '#152638', stroke: active ? PALETTE.gold : '#364f61', radius: 5 });
    caption(ctx, item.name, SHOP_ROWS.x + 12, y + 26, { size: 16 });
    caption(ctx, detail, SHOP_ROWS.x + SHOP_ROWS.w - 10, y + 26, { size: item.cost ? 12 : 15, align: 'right', color: equipped && owned ? PALETTE.teal : PALETTE.gold });
  });
  const selected = items[game.shopRow];
  if (selected) caption(ctx, shopEffect(selected), 624, 489, { ...textMuted, maxWidth: 321 });
  if (game.shopTab === 'craft') {
    caption(ctx, `Scale ${game.materials.scale}   Shell ${game.materials.shell}   Star-sand ${game.materials['star-sand']}`, 624, 507, textMuted);
  }
  caption(ctx, game.shopTab === 'craft' ? 'C / Enter craft    ·    ← / → shop tabs' : '↑ / ↓ select    Enter buy    ·    C craft', 624, game.shopTab === 'craft' ? 525 : 519, { size: 13, color: PALETTE.gold });
}

function drawQuests(ctx, game) {
  panel(ctx, 24, 545, 936, 108, { fill: '#0c1828fa', stroke: '#7893a1', radius: 10 });
  caption(ctx, 'Keeper’s Orders', 39, 572, { ...title, size: 24 });
  const quests = questProgress(game);
  const open = quests.filter(quest => !quest.claimed);
  const available = open.length ? open : quests;
  const first = game.questIndex % available.length;
  panel(ctx, QUEST_BUTTON.x, QUEST_BUTTON.y + 3, QUEST_BUTTON.w, QUEST_BUTTON.h - 7, { fill: '#172c3d', stroke: '#495e71', radius: 5 });
  caption(ctx, 'More  ›', 900, 566, { size: 13, color: PALETTE.gold, align: 'center' });
  for (let i = 0; i < Math.min(3, available.length); i++) {
    const quest = available[(first + i) % available.length];
    const x = 38 + i * 306;
    panel(ctx, x, 582, 296, 58, { fill: '#16283b', stroke: '#485e72', radius: 6 });
    caption(ctx, quest.name, x + 10, 605, { size: 15 });
    caption(ctx, formatCoins(quest.reward), x + 284, 605, { size: 14, color: PALETTE.gold, align: 'right' });
    caption(ctx, quest.desc, x + 10, 624, { ...textMuted, size: 12, maxWidth: 223 });
    caption(ctx, `${Math.floor(quest.current)}/${quest.target}`, x + 284, 625, { size: 12, align: 'right', color: PALETTE.teal });
    segment(ctx, x + 10, 635, x + 10 + 276 * quest.current / quest.target, 635, PALETTE.teal, 1.5);
  }
}

export function drawMapAndShopScreen(ctx, game) {
  panel(ctx, 24, 102, 575, 435, { fill: '#0c1828f5', stroke: '#7893a1', radius: 11 });
  caption(ctx, 'Archipelago Chart', 41, 135, { ...title, size: 31 });
  caption(ctx, '1–6 / Click water', 582, 132, { ...textMuted, align: 'right' });
  drawChart(ctx, game);
  drawShop(ctx, game);
  drawQuests(ctx, game);
}

export function drawCatchCard(ctx, game) {
  const fish = game.catchCard;
  const species = SPECIES.find(entry => entry.id === fish?.id);
  if (!species || game.fishing.elapsed < CATCH_CARD_DELAY) return;
  const ink = RARITIES[fish.rarity].color;
  panel(ctx, 390, 177, 588, 341, { fill: '#0e1b2def', stroke: ink, radius: 14, line: 2 });
  caption(ctx, fish.rarity.toUpperCase() + ' CATCH', 419, 213, { size: 15, tracking: 2.4, color: ink });
  if (fish.discovered) {
    panel(ctx, 870, 194, 79, 28, { fill: '#ffd78e', stroke: null, radius: 5 });
    caption(ctx, 'NEW!', 909, 214, { size: 14, align: 'center', color: '#201d2a', weight: 800 });
  }
  drawFish(ctx, species, 686, 310, 310, -.11, false, game.clock);
  caption(ctx, species.name, 684, 385, { ...title, size: 36, align: 'center', maxWidth: 527 });
  caption(ctx, `${fish.kg.toFixed(1)} kg    ·    ${formatCoins(fish.coins)}    ·    +1 ${fish.material}`, 684, 425, { size: 23, color: PALETTE.gold, align: 'center' });
  caption(ctx, species.blurb, 684, 455, { ...textMuted, size: 15, align: 'center', maxWidth: 526 });
  caption(ctx, 'Space or click to cast again', 684, 491, { size: 16, color: PALETTE.paper, align: 'center' });
}

export function drawHelpOverlay(ctx) {
  ctx.fillStyle = '#040b16b5';
  ctx.fillRect(0, 86, 1280, 579);
  panel(ctx, 130, 112, 863, 530, { fill: '#0f1e2e', stroke: PALETTE.gold, radius: 15, line: 1.6 });
  caption(ctx, 'The Keeper’s Guide', 168, 177, { ...title, size: 43, color: PALETTE.gold });
  caption(ctx, 'H / Esc to close', 956, 169, { ...textMuted, size: 15, align: 'right' });
  const instructions = [
    ['Aim and cast', 'Aim with the mouse or ← / →. Hold Space or the mouse, then release.'],
    ['Strike on the bite', 'A small dip is a nibble. Press Space or click when STRIKE! appears.'],
    ['Work the line', 'Hold to reel. Sweet tension tires the fish. Release when it runs.'],
    ['Adjust the drag', 'Q eases drag. E increases it for speed at the cost of tension.'],
    ['Sail between waters', 'Unlock waters on the chart (Tab). Press 1–6 between casts to sail to open waters.'],
    ['Journal and sound', 'J opens discoveries. B cycles bait. A toggles ambience. M mutes all sound.'],
  ];
  instructions.forEach(([name, detail], index) => {
    const y = 230 + 59 * index;
    segment(ctx, 170, y - 27, 954, y - 27, '#405a68');
    caption(ctx, name, 170, y, { ...title, size: 22 });
    caption(ctx, detail, 170, y + 25, { size: 16, color: PALETTE.muted, maxWidth: 781 });
  });
}
