import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { closeSync, existsSync, mkdtempSync, openSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { FIELD, MATERIALS, STEP, STORAGE_KEY } from '../game/src/config.js';
import { createSeededRandom, hashStringToSeed, pickWeighted } from '../game/src/random.js';
import { RARITIES, SPECIES, speciesInWater, speciesWeight, rollSpecies, rollWeightKg, priceForCatch } from '../game/src/species.js';
import { WATERS, TIMES_OF_DAY, WEATHERS, biteRateFor, tideForDay } from '../game/src/waters.js';
import { BAITS, BOATS, LINES, REELS, RECIPES, RODS, applyPurchase, canAfford, craftLure, cycleBait, equippedGear, shopCatalog } from '../game/src/gear.js';
import { QUESTS, completedQuests, questProgress } from '../game/src/quests.js';
import { catchValue, dayWorth, formatCoins, sellAll } from '../game/src/economy.js';
import {
  chargePower, createFishingState, fishingStep, releaseCast, reelStep, resetFishing, scheduleBite,
  MAX_TENSION, setDrag, startCharge, strike, surgeStatus, tensionZone,
} from '../game/src/fishing.js';
import { createJournal, recordCatch, discoveredCount, journalGridCells, bestCatch } from '../game/src/journal.js';
import { stageShot } from '../game/src/shots.js';
import { advanceVoyage, CASTS_PER_PHASE, createVoyage, currentWater, landCatch, nextWeather, settleQuests, travelToWater } from '../game/src/voyage.js';
import { createAudio } from '../game/src/audio.js';
import { boot, paintGame } from '../game/src/main.js';
import { drawTensionGauge, NAV_BUTTONS } from '../game/src/render-hud.js';
import { chartNode, SHOP_ROWS, SHOP_TABS } from '../game/src/render-screens.js';
import { loadGame, saveGame } from '../game/src/storage.js';

const root = fileURLToPath(new URL('..', import.meta.url));
let assertions = 0;
const equal = (...args) => { assertions++; assert.equal(...args); };
const same = (...args) => { assertions++; assert.deepEqual(...args); };
const ok = (...args) => { assertions++; assert.ok(...args); };
const range = (value, low, high, message) => ok(Number.isFinite(value) && value >= low && value <= high, message);

function unique(items, describe) {
  equal(new Set(items).size, items.length, describe);
}

function block(label, check) {
  const before = assertions;
  check();
  console.log(`  ${label} (${assertions - before})`);
}

function testSpeciesAndWaters() {
  equal(SPECIES.length, 48);
  equal(WATERS.length, 6);
  unique(SPECIES.map(fish => fish.id), 'species ids');
  unique(SPECIES.map(fish => fish.name), 'species names');
  unique(SPECIES.map(fish => fish.blurb.trim()), 'species blurbs');
  unique(WATERS.map(water => water.id), 'water ids');
  unique(WATERS.map(water => water.name), 'water names');
  equal(WATERS[0].unlockCoins, 0);
  same(TIMES_OF_DAY, ['dusk', 'midnight', 'pre-dawn', 'dawn']);
  equal(WEATHERS.length, 5);
  let lastPrice = -1;
  let lastDifficulty = 0;
  for (const water of WATERS) {
    equal(speciesInWater(water.id).length, 8, water.id);
    equal(speciesInWater(water).length, 8, water.id);
    ok(water.unlockCoins > lastPrice);
    ok(water.difficulty > lastDifficulty);
    range(water.mapX, 0, 1);
    range(water.mapY, 0, 1);
    lastPrice = water.unlockCoins;
    lastDifficulty = water.difficulty;
    for (const weather of WEATHERS) {
      const tide = tideForDay(11);
      const rate = biteRateFor(water, 'dusk', weather, tide);
      range(rate, .55, 2.25);
      ok(biteRateFor(water, 'dusk', weather, tide, .25) > rate);
      same(tide, tideForDay(11));
    }
  }
  same(Object.keys(RARITIES).map(rarity => SPECIES.filter(fish => fish.rarity === rarity).length), [18, 12, 6, 6, 6]);
  const rng = createSeededRandom(81);
  for (const fish of SPECIES) {
    ok(fish.minKg > 0 && fish.maxKg > fish.minKg, fish.id);
    ok(fish.basePrice > 0 && Number.isFinite(fish.basePrice));
    for (const color of Object.values(fish.colors)) ok(/^#[\da-f]{6}$/i.test(color));
    ok(['fork', 'fan', 'ribbon', 'spade'].includes(fish.shape.tail));
    ok(['spots', 'stripes', 'stars', 'bands', 'plain'].includes(fish.shape.pattern));
    ok(fish.times.every(time => TIMES_OF_DAY.includes(time)));
    ok(fish.weathers.every(weather => WEATHERS.includes(weather)));
    for (const stat of Object.values(fish.fight)) range(stat, .5, 2, fish.id);
    range(fish.shape.length, .6, 2);
    range(fish.shape.depth, .5, 1.5);
    ok(fish.blurb.trim().length > 24, `${fish.id} has a non-empty blurb`);
    const time = fish.times[0];
    const weather = fish.weathers[0];
    ok(speciesWeight(fish, time, weather, .5, 1, .2) > 0, fish.id);
    const pool = speciesInWater(fish.water);
    const weights = pool.map(candidate => speciesWeight(candidate, time, weather, .5, 1, .2));
    const index = pool.indexOf(fish);
    const fraction = (weights.slice(0, index).reduce((sum, weight) => sum + weight, 0) + weights[index] / 2)
      / weights.reduce((sum, weight) => sum + weight, 0);
    equal(rollSpecies(() => fraction, fish.water, time, weather, .5, 1, .2), fish, fish.id + ' is obtainable');
    for (let trial = 0; trial < 5; trial++) range(rollWeightKg(rng, fish), fish.minKg, fish.maxKg, fish.id);
    ok(priceForCatch(fish, fish.maxKg) >= priceForCatch(fish, fish.minKg));
  }
  const boss = SPECIES.at(-1);
  equal(boss.name, 'The Ninth Lantern Leviathan');
  for (const time of TIMES_OF_DAY) {
    for (const weather of WEATHERS) {
      equal(speciesWeight(boss, time, weather, 1, 1.25) > 0, time === 'midnight' && weather === 'aurora');
    }
  }
  const rare = SPECIES.find(fish => fish.rarity === 'rare');
  const weight = (bait, distance, tide) => speciesWeight(rare, rare.times[0], rare.weathers[0], bait, distance, tide);
  ok(weight(0, .9, 0) > weight(0, .2, 0));
  ok(weight(.5, .9, 0) > weight(0, .9, 0));
  ok(weight(.5, .9, .2) > weight(.5, .9, 0));
}

function testGearQuestsAndEconomy() {
  same([RODS.length, REELS.length, LINES.length, BAITS.length, BOATS.length], [5, 4, 4, 6, 4]);
  for (const [group, stats] of [[RODS, ['reach', 'strike', 'flex']], [REELS, ['speed', 'control']], [LINES, ['strength']], [BAITS, ['bite', 'rarity', 'strike']], [BOATS, ['stability']]]) {
    for (const [index, item] of group.entries()) {
      ok(item.price > 0);
      ok(item.desc.length > 10);
      if (!index) continue;
      ok(item.price > group[index - 1].price);
      for (const stat of stats) ok(item[stat] > group[index - 1][stat], stat);
    }
  }
  unique(shopCatalog().map(item => item.id), 'gear ids');
  equal(RECIPES.length, 3);
  unique(RECIPES.map(recipe => recipe.id), 'recipe ids');
  for (const recipe of RECIPES) {
    ok(BAITS.some(bait => bait.id === recipe.id));
    for (const [material, amount] of Object.entries(recipe.cost)) {
      ok(MATERIALS.includes(material));
      ok(Number.isInteger(amount) && amount > 0);
    }
  }
  const voyage = createVoyage();
  const shopRod = shopCatalog().find(item => item.id === 'copper');
  equal(canAfford(voyage, shopRod), false);
  equal(applyPurchase(voyage, shopRod), voyage);
  const bought = applyPurchase({ ...voyage, coins: 300 }, shopRod);
  equal(bought.gear.rod, shopRod.id);
  equal(bought.coins, 300 - shopRod.price);
  ok(bought.ownedGear.includes(shopRod.id));
  equal(applyPurchase(bought, shopRod).coins, bought.coins);
  const originalRod = shopCatalog().find(item => item.id === voyage.gear.rod);
  const switched = applyPurchase(bought, originalRod);
  equal(switched.gear.rod, originalRod.id);
  equal(switched.coins, bought.coins);
  const reequipped = applyPurchase(switched, shopRod);
  equal(equippedGear(reequipped.gear).rod.id, shopRod.id);
  equal(reequipped.coins, bought.coins);
  same(reequipped.ownedGear, bought.ownedGear);
  const bait = shopCatalog().find(item => item.id === 'shrimp');
  const baitBought = applyPurchase(bought, bait);
  equal(baitBought.baitStock[bait.id], bait.pack);
  equal(applyPurchase(baitBought, bait).baitStock[bait.id], bait.pack * 2);
  equal(applyPurchase(baitBought, bait).coins, baitBought.coins - bait.price);
  ok(!baitBought.ownedGear.includes(bait.id));
  for (const recipe of RECIPES) {
    equal(craftLure(voyage, recipe), voyage);
    const materials = { scale: 10, shell: 10, 'star-sand': 10 };
    const ready = { ...voyage, materials };
    const crafted = craftLure(ready, recipe);
    equal(crafted.gear.bait, recipe.id);
    equal(crafted.baitStock[recipe.id], 4);
    equal(crafted.coins, ready.coins);
    same(materials, { scale: 10, shell: 10, 'star-sand': 10 });
    for (const material of MATERIALS) equal(crafted.materials[material], 10 - (recipe.cost[material] ?? 0));
  }
  equal(QUESTS.length, 12);
  unique(QUESTS.map(quest => quest.id), 'quest ids');
  for (const quest of QUESTS) {
    ok(quest.target > 0);
    ok(quest.reward > 0);
  }
  equal(questProgress(voyage).length, 12);
  equal(completedQuests(voyage).length, 0);
  const fish = SPECIES[0];
  const landed = { id: fish.id, name: fish.name, rarity: fish.rarity, kg: 2, coins: 42 };
  const rewards = landCatch(voyage, landed);
  same(rewards.map(quest => quest.id), ['first-light']);
  equal(voyage.stats.caught, 1);
  equal(voyage.materials.scale, 1);
  equal(voyage.coins, 60 + 42 + 45);
  equal(completedQuests(voyage).length, 0);
  same(voyage.claimed, ['first-light']);
  const beforeOrders = voyage.coins;
  voyage.unlocked.push('shoals');
  voyage.stats.caught = 5;
  same(settleQuests(voyage).map(quest => quest.id), ['reef-round', 'across-channel']);
  equal(voyage.coins, beforeOrders + 65 + 80);
  same(voyage.claimed, ['first-light', 'reef-round', 'across-channel']);
  same(settleQuests(voyage), []);
  equal(voyage.coins, beforeOrders + 65 + 80);
  equal(dayWorth(voyage.log), 42);
  equal(dayWorth([{ coins: 23 }, { coins: 45 }, { coins: 10 }]), 78);
  equal(dayWorth([]), 0);
  equal(formatCoins(4280), '◉ 4,280');
  equal(formatCoins(0), '◉ 0');
  equal(catchValue(fish, 2), 42);
  equal(catchValue(fish, 4), 84);
  ok(catchValue({ ...fish, rarity: 'rare' }, 2) > catchValue(fish, 2));
  equal(catchValue(fish, 2, 2), 84);
  const sale = sellAll({ ...voyage, hold: [landed, landed] });
  equal(sale.coins, voyage.coins + 84);
  same(sale.hold, []);
}

function testVoyageAndSave() {
  const voyage = createVoyage(9);
  const fish = { id: SPECIES[0].id, name: SPECIES[0].name, rarity: SPECIES[0].rarity, kg: 2, coins: 42 };
  landCatch(voyage, fish);
  const castsPerDay = CASTS_PER_PHASE * TIMES_OF_DAY.length;
  const forecasts = [];
  for (let cast = 0; cast <= castsPerDay * 3 + CASTS_PER_PHASE; cast++) {
    const previousWeather = voyage.weather;
    const forecast = nextWeather(voyage);
    const coinsBeforeCast = voyage.coins;
    const journalBeforeCast = voyage.journal;
    voyage.clock = cast * 10;
    const summary = advanceVoyage(voyage);
    equal(voyage.casts, cast + 1);
    equal(voyage.time, TIMES_OF_DAY[Math.floor(cast / CASTS_PER_PHASE) % TIMES_OF_DAY.length]);
    equal(voyage.day, 1 + Math.floor(cast / castsPerDay));
    same(voyage.tide, tideForDay(voyage.seed + voyage.day - 1));
    equal(dayWorth(voyage.log), cast < castsPerDay ? fish.coins : 0);
    equal(voyage.weather, cast > 0 && cast % CASTS_PER_PHASE === 0 ? forecast : previousWeather);
    if (cast > 0 && cast % castsPerDay === 0) {
      same(summary, { day: voyage.day, worth: cast === castsPerDay ? 2 * fish.coins : 0, until: voyage.clock + 4 });
      equal(voyage.daySummary, summary);
      equal(voyage.coins, coinsBeforeCast);
      equal(voyage.journal, journalBeforeCast);
      same(voyage.log, []);
    } else {
      equal(summary, null);
    }
    if (cast % CASTS_PER_PHASE === 0) forecasts.push(voyage.weather);
    if (cast === castsPerDay - 1) landCatch(voyage, fish);
  }
  same(forecasts.slice(0, 4), ['clear', 'aurora', 'rain', 'aurora']);
  equal(voyage.weather, 'aurora');
  same(voyage.log, []);
  equal(voyage.journal.entries[fish.id].count, 2);

  const saved = {
    journal: voyage.journal, coins: 827, gear: { ...voyage.gear, rod: 'copper', bait: 'shell-lure' },
    ownedGear: [...voyage.ownedGear, 'copper'], baitStock: { 'shell-lure': 3 },
    materials: { scale: 3, shell: 1, 'star-sand': 2 }, stats: voyage.stats, claimed: voyage.claimed,
    unlocked: ['reef', 'shoals'], muted: true, ambient: false,
  };
  const storage = new Map();
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  } });
  try {
    same(loadGame(), {});
    saveGame({ ...voyage, ...saved });
    same(loadGame(), saved);
    const restored = createVoyage(9, loadGame());
    for (const [field, value] of Object.entries(saved)) same(restored[field], value, field);
    equal(restored.screen, 'title');
    equal(restored.fishing.phase, 'idle');
    equal(restored.casts, 0);
    storage.set(STORAGE_KEY, '{broken');
    same(loadGame(), {});
  } finally {
    if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage);
    else delete globalThis.localStorage;
  }
}

function testQuestProgressPaths() {
  const voyage = createVoyage();
  const before = questProgress(voyage);
  for (const fish of SPECIES) {
    const kg = fish.maxKg;
    landCatch(voyage, { id: fish.id, name: fish.name, rarity: fish.rarity, kg, coins: catchValue(fish, kg) });
  }
  for (const water of WATERS.slice(1)) equal(travelToWater(voyage, water, true), 'unlocked');
  questProgress(voyage).forEach((quest, index) => {
    ok(quest.current > before[index].current, `${quest.kind} progressed for ${quest.id}`);
    equal(quest.current, quest.target, quest.id);
    equal(quest.claimed, true, quest.id);
  });
  same(settleQuests(voyage), []);
}

function testBaitAndTravel() {
  const voyage = createVoyage();
  equal(cycleBait(voyage), voyage);
  const stocked = { ...voyage, baitStock: { shrimp: 2, moth: 0, 'shell-lure': 1, 'star-lure': 0, 'scale-lure': 3 } };
  let state = stocked;
  for (const id of ['shrimp', 'scale-lure', 'shell-lure', 'bread', 'shrimp']) {
    state = cycleBait(state);
    equal(state.gear.bait, id);
    same(state.baitStock, stocked.baitStock);
    equal(state.coins, voyage.coins);
  }
  const depleted = { ...state, baitStock: { ...state.baitStock, shrimp: 0 } };
  equal(cycleBait(depleted).gear.bait, 'scale-lure');
  equal(stocked.gear.bait, 'bread');

  const [reef, shoals, kelp] = WATERS;
  equal(travelToWater(voyage, shoals, true), 'unaffordable');
  voyage.coins = shoals.unlockCoins;
  equal(travelToWater(voyage, shoals), 'locked');
  equal(currentWater(voyage), reef);
  equal(voyage.coins, shoals.unlockCoins);
  same(voyage.unlocked, [reef.id]);
  same(voyage.claimed, []);
  equal(travelToWater(voyage, shoals, true), 'unlocked');
  equal(currentWater(voyage), shoals);
  same(voyage.unlocked, [reef.id, shoals.id]);
  same(voyage.claimed, ['across-channel']);
  const afterUnlock = voyage.coins;
  startCharge(voyage.fishing);
  equal(travelToWater(voyage, reef), 'busy');
  equal(travelToWater(voyage, kelp, true), 'busy');
  equal(currentWater(voyage), shoals);
  resetFishing(voyage.fishing);
  equal(travelToWater(voyage, reef), 'arrived');
  equal(currentWater(voyage), reef);
  equal(travelToWater(voyage, shoals), 'arrived');
  equal(currentWater(voyage), shoals);
  equal(voyage.coins, afterUnlock);
}

function testRandom() {
  const first = createSeededRandom(437);
  const second = createSeededRandom(437);
  const different = createSeededRandom(438);
  let total = 0;
  let differences = 0;
  for (let i = 0; i < 1000; i++) {
    const value = first();
    equal(value, second());
    ok(value >= 0 && value < 1);
    total += value;
    differences += value !== different();
  }
  range(total / 1000, .475, .525);
  ok(differences > 995);
  equal(hashStringToSeed('lantern'), hashStringToSeed('lantern'));
  ok(hashStringToSeed('lantern') !== hashStringToSeed('reef'));
  equal(pickWeighted(first, []), undefined);
  equal(pickWeighted(first, [{ weight: -1 }]), undefined);
  const sample = ['a', 'b', 'c', 'd'];
  const weights = [1, 3, 6, 0];
  const rng = createSeededRandom(3521);
  const counts = [0, 0, 0, 0];
  for (let i = 0; i < 10000; i++) counts[sample.indexOf(pickWeighted(rng, sample, key => weights[sample.indexOf(key)]))]++;
  range(counts[0], 870, 1130);
  range(counts[1], 2800, 3200);
  range(counts[2], 5800, 6200);
  equal(counts[3], 0);
}

function toBite(seed, water = WATERS[0], chosen) {
  const state = createFishingState(seed);
  startCharge(state);
  releaseCast(state, .83, .71);
  scheduleBite(state, water, 'midnight', 'aurora', tideForDay(seed), equippedGear({}));
  if (chosen) state.fish = chosen;
  fishingStep(state, state.waitTime, false);
  return state;
}

function testFishing() {
  const seed = 739;
  let state = createFishingState(seed);
  equal(state.phase, 'idle');
  releaseCast(state, .66);
  equal(state.phase, 'idle');
  startCharge(state);
  equal(state.phase, 'charging');
  ok(chargePower(.5) > chargePower(.2));
  ok(chargePower(1) < chargePower(.5));
  let distance = 0;
  for (let i = 2; i <= 16; i++) {
    const power = i / 16;
    releaseCast(state, power, .65);
    equal(state.phase, 'casting');
    ok(state.castDistance > distance);
    distance = state.castDistance;
    resetFishing(state);
    startCharge(state);
  }
  releaseCast(state, .5, 2);
  equal(state.aim, 1);
  scheduleBite(state, WATERS[0], 'dusk', 'clear', tideForDay(seed));
  equal(state.phase, 'waiting');
  ok(state.nibbleTime < state.waitTime);
  strike(state);
  equal(state.phase, 'escaped');
  equal(state.cause, 'early');

  state = toBite(seed);
  equal(state.phase, 'bite');
  fishingStep(state, state.biteWindow - .012, false);
  equal(state.phase, 'bite');
  strike(state);
  equal(state.phase, 'reeling');
  const late = toBite(seed);
  fishingStep(late, late.biteWindow + .001, false);
  equal(late.phase, 'escaped');
  equal(late.cause, 'late');
  const upgraded = createFishingState(seed);
  scheduleBite(upgraded, WATERS[0], 'dusk', 'clear', tideForDay(seed), equippedGear({ rod: 'lantern', bait: 'star-lure' }));
  ok(upgraded.biteWindow > state.biteWindow);
  setDrag(state, -1);
  equal(state.drag, .25);
  setDrag(state, -1);
  equal(state.drag, .25);
  setDrag(state, 1);
  equal(state.drag, .5);
  same([12, 56, 82, 94].map(tensionZone), ['slack', 'sweet', 'strain', 'danger']);

  let smartWins = 0;
  let broken = 0;
  for (let i = 0; i < 96; i++) {
    const water = WATERS[i % WATERS.length];
    const fish = speciesInWater(water.id)[i % 3];
    const smart = toBite(i, water, fish);
    strike(smart);
    let sawWarning = false;
    for (let step = 0; step < 5400 && smart.phase === 'reeling'; step++) {
      const surge = surgeStatus(smart);
      sawWarning ||= surge === 'warning';
      reelStep(smart, STEP, smart.tension < 70 && !surge);
    }
    if (smart.phase === 'caught') {
      smartWins++;
      equal(smart.result.id, fish.id);
      range(smart.result.kg, fish.minKg, fish.maxKg);
      equal(smart.result.coins, priceForCatch(fish, smart.result.kg));
    }
    ok(sawWarning, 'at least one visible surge warning');

    const mash = toBite(i, WATERS.at(-1), SPECIES.at(-1));
    strike(mash);
    for (let step = 0; step < 5400 && mash.phase === 'reeling'; step++) reelStep(mash, STEP, true);
    broken += mash.phase === 'linebreak';
    const idle = toBite(i, water, fish);
    strike(idle);
    for (let step = 0; step < 5400 && idle.phase === 'reeling'; step++) reelStep(idle, STEP, false);
    ok(['reeling', 'escaped'].includes(idle.phase));
    range(idle.distance, 0, idle.maxDistance);
    range(idle.tension, 0, 112);
    range(idle.stamina, 0, 1);
  }
  ok(smartWins >= 92, `smart policy landed ${smartWins}/96 common fish`);
  ok(broken >= 77, `mashing broke ${broken}/96 lines against the Leviathan`);

  const rng = createSeededRandom(99182);
  let randomState;
  const randomSteps = 200000;
  const outcomes = new Set();
  for (let step = 0; step < randomSteps; step++) {
    if (!randomState || randomState.phase !== 'reeling') {
      if (randomState) outcomes.add(randomState.phase);
      const fish = SPECIES[Math.floor(rng() * SPECIES.length)];
      randomState = toBite(step * 57, WATERS.find(water => water.id === fish.water), fish);
      strike(randomState);
    }
    reelStep(randomState, .002 + rng() * .037, rng() < (step % 1800 < 650 ? .12 : step % 1800 < 1230 ? .50 : .90), .25 + rng() * .75);
    const { tension, distance, maxDistance, stamina, wear } = randomState;
    if (!(Number.isFinite(tension) && tension >= 0 && tension <= 112
      && Number.isFinite(distance) && distance >= 0 && distance <= maxDistance
      && Number.isFinite(stamina) && stamina >= 0 && stamina <= 1
      && Number.isFinite(wear) && wear >= 0 && wear <= 1)) {
      assert.fail(`Invalid reeling values at random step ${step}`);
    }
    assertions++;
  }
  ok(outcomes.has('caught'));
  ok(outcomes.has('linebreak'));
  ok(outcomes.has('escaped'));
}

function median(values) {
  const ordered = values.toSorted((a, b) => a - b);
  const middle = Math.floor(ordered.length / 2);
  return (ordered[middle] + ordered[Math.floor((ordered.length - 1) / 2)]) / 2;
}

function testStartingEconomy() {
  const seedCount = 160;
  const sampleSize = 15;
  const catchValues = [];
  const milestones = [WATERS[1].unlockCoins, RODS[1].price];
  const catchesToAfford = milestones.map(() => []);
  for (let seed = 0; seed < seedCount; seed++) {
    const game = createVoyage(seed);
    const { fishing } = game;
    const gear = equippedGear(game.gear);
    const sales = [];
    for (let attempt = 0; attempt < sampleSize * 2 && sales.length < sampleSize; attempt++) {
      resetFishing(fishing);
      startCharge(fishing);
      fishingStep(fishing, .5, true);
      advanceVoyage(game);
      releaseCast(fishing, fishing.charge, game.aim, gear);
      fishingStep(fishing, fishing.flightTime, false);
      scheduleBite(fishing, currentWater(game), game.time, game.weather, game.tide, gear);
      fishingStep(fishing, fishing.waitTime, false);
      fishingStep(fishing, .12, false);
      strike(fishing);
      for (let step = 0; step < 3600 && fishing.phase === 'reeling'; step++) {
        fishingStep(fishing, STEP, fishing.tension < 70 && !surgeStatus(fishing));
      }
      if (fishing.phase !== 'caught') continue;
      const { coins } = fishing.result;
      ok(Number.isFinite(coins) && coins > 0, `seed ${seed}, cast ${attempt + 1} returned ${coins} coins`);
      catchValues.push(coins);
      sales.push((sales.at(-1) ?? 0) + coins);
    }
    equal(sales.length, sampleSize, `seed ${seed} landed ${sales.length} fish`);
    milestones.forEach((price, index) => {
      const first = sales.findIndex(total => total >= price);
      catchesToAfford[index].push(first === -1 ? sampleSize + 1 : first + 1);
    });
  }
  const coinsPerCatch = median(catchValues);
  const [waterCatches, rodCatches] = catchesToAfford.map(median);
  console.log(`    Reef, starter gear (${catchValues.length} catches, ${seedCount} seeds): median ${coinsPerCatch} coins/catch.`);
  console.log(`    Median catches from sales alone: ${waterCatches} for ${WATERS[1].name}, ${rodCatches} for ${RODS[1].name}.`);
  const budget = 13 * coinsPerCatch;
  ok(milestones[0] <= budget && waterCatches <= 13, 'first water affordable with margin inside 15 catches');
  ok(milestones[1] <= budget && rodCatches <= 13, 'first rod upgrade affordable with margin inside 15 catches');
}

function testJournalAndShots() {
  let journal = createJournal();
  equal(discoveredCount(journal), 0);
  equal(bestCatch(journal), null);
  equal(journalGridCells(journal).length, 48);
  const small = { id: SPECIES[0].id, kg: 1, coins: 21 };
  const largest = { id: SPECIES[0].id, kg: 2.2, coins: 46 };
  const other = { id: SPECIES[1].id, kg: 1.7, coins: 33 };
  journal = recordCatch(journal, small);
  journal = recordCatch(journal, largest);
  journal = recordCatch(journal, other);
  equal(discoveredCount(journal), 2);
  same(bestCatch(journal), largest);
  same(journalGridCells(journal)[0].entry, { count: 2, bestKg: 2.2 });
  equal(journalGridCells(journal)[2].entry, null);

  const shotManifest = JSON.parse(readFileSync(join(root, 'shots.json'), 'utf8'));
  same(shotManifest.map(shot => shot.name), ['1-cover.jpg', '2-cast.jpg', '3-journal.jpg', '4-map.jpg']);
  const withoutRng = game => ({ ...game, fishing: { ...game.fishing, rng: null } });
  for (const entry of shotManifest) {
    const query = new URLSearchParams(entry.query);
    const name = query.get('shot');
    const seed = Number(query.get('seed'));
    const first = stageShot(name, createVoyage(seed));
    const second = stageShot(name, createVoyage(seed));
    same(withoutRng(first), withoutRng(second), name);
    ok(first.clock > 0);
    ok(first.particles.length > 0);
    ok(first.fishing.fish);
    equal(first.log.length, name === 'cast' ? 9 : 17);
    equal(dayWorth(first.log), name === 'cast' ? 1940 : 4280);
    equal(first.screen, name === 'journal' || name === 'map' ? name : 'play');
    if (name === 'journal' || name === 'map') {
      equal(discoveredCount(first.journal), 34);
      equal(questProgress(first).find(quest => quest.id === 'keeper-index').current, 34);
      const counts = Object.values(first.journal.entries).map(entry => entry.count);
      equal(counts.reduce((sum, count) => sum + count, 0), first.stats.caught);
      ok(counts.every(count => Number.isInteger(count) && count > 0));
      ok(counts.some(count => count >= 3));
    }
    if (name === 'cover') {
      equal(first.fishing.fish.id, 'ninth-leviathan');
      equal(first.weather, 'aurora');
      equal(first.time, 'midnight');
      equal(first.fishing.tension, 86);
      equal(first.fishing.stamina, .35);
      equal(surgeStatus(first.fishing), 'warning');
    }
    if (name === 'cast') {
      equal(first.time, 'dawn');
      equal(first.water, 'reef');
      equal(first.fishing.phase, 'bite');
    }
  }
  same(stageShot('map').journal, stageShot('journal').journal);
  const unstaged = createVoyage();
  equal(stageShot('unrecognized', unstaged), unstaged);
  equal(unstaged.screen, 'title');
}

function tracingContext() {
  const labels = [];
  const curveMethods = [
    'arc', 'beginPath', 'bezierCurveTo', 'clip', 'closePath', 'ellipse', 'fill', 'fillRect', 'lineTo', 'moveTo',
    'quadraticCurveTo', 'restore', 'rotate', 'roundRect', 'save', 'scale', 'setLineDash', 'stroke', 'translate',
  ];
  const ctx = Object.fromEntries(curveMethods.map(method => [method, (...args) => {
    if (args.some(value => typeof value === 'number' && !Number.isFinite(value))) throw new Error(method + ' drew a non-finite coordinate');
  }]));
  const createGradient = () => ({ addColorStop() {} });
  ctx.createLinearGradient = createGradient;
  ctx.createRadialGradient = createGradient;
  ctx.fillText = value => labels.push(value);
  ctx.measureText = value => ({ width: value.length * Number.parseInt(ctx.font.split(' ')[1], 10) * .46 });
  return { ctx, labels };
}

function testTensionGauge() {
  const game = createVoyage();
  const ranges = [
    [0, 'slack'], [18, 'slack'], [36.99, 'slack'], [37, 'sweet'], [60, 'sweet'],
    [72.99, 'sweet'], [73, 'strain'], [82, 'strain'], [83.99, 'strain'],
    [84, 'danger'], [86, 'danger'], [100, 'danger'], [MAX_TENSION, 'danger'],
  ];
  for (const [tension, zone] of ranges) {
    const { ctx, labels } = tracingContext();
    const segments = [];
    let tip;
    ctx.roundRect = (x, y, width) => { if (y === 593) segments.push({ x, width }); };
    ctx.lineTo = (x, y) => { if (y === 599) tip = x; };
    game.fishing.tension = tension;
    drawTensionGauge(ctx, game);
    equal(tensionZone(tension), zone);
    same(labels.slice(2), ['SLACK', 'SWEET', 'STRAIN', 'DANGER']);
    equal(segments.length, 4);
    const trackStart = segments[0].x;
    const trackEnd = segments.at(-1).x + segments.at(-1).width;
    const expectedTip = trackStart + (trackEnd - trackStart) * tension / MAX_TENSION;
    range(tip, expectedTip - 1e-9, expectedTip + 1e-9);
    const index = segments.findLastIndex(segment => tip >= segment.x);
    equal(labels[2 + index].toLowerCase(), zone);
    ok(tip <= segments[index].x + segments[index].width);
  }
}

function testAudio() {
  const voices = [];
  const gains = [];
  let created = 0;
  let resumed = 0;
  class AudioContextStub {
    currentTime = 4;
    state = 'suspended';
    destination = {};

    constructor() { created++; }
    resume() {
      resumed++;
      this.state = 'running';
      return Promise.resolve();
    }
    createGain() {
      const gain = {
        value: 1,
        setTargetAtTime(value) { this.value = value; },
        setValueAtTime() {},
        exponentialRampToValueAtTime() {},
      };
      gains.push(gain);
      return { gain, connect: node => node };
    }
    createOscillator() {
      const voice = {
        connect: node => node,
        frequency: {
          setValueAtTime(value) { this.value = value; },
          exponentialRampToValueAtTime() {},
        },
        start(time) { this.startTime = time; },
        stop(time) { this.stopTime = time; },
      };
      voices.push(voice);
      return voice;
    }
  }
  const original = Object.getOwnPropertyDescriptor(globalThis, 'AudioContext');
  Object.defineProperty(globalThis, 'AudioContext', { configurable: true, value: AudioContextStub });
  try {
    const audio = createAudio();
    audio.setMuted(true);
    audio.setAmbient(false);
    audio.event('caught', 'common');
    equal(created, 0);
    audio.ready();
    audio.ready();
    equal(created, 1);
    equal(resumed, 1);
    equal(gains[0].value, 0);
    equal(gains[1].value, 0);
    equal(voices.length, 4);
    audio.event('warning');
    audio.reel(1, 110, true);
    equal(voices.length, 4);
    audio.setMuted(false);
    audio.setAmbient(true);
    ok(gains[0].value > 0);
    equal(gains[1].value, 1);

    audio.reel(1, 74, false);
    equal(voices.at(-1).type, 'sawtooth');
    const lowCreak = voices.at(-1).frequency.value;
    audio.reel(1.20, 74, false);
    equal(voices.length, 5, 'less strain leaves a longer gap between creaks');
    audio.reel(1.20, 108, false);
    equal(voices.length, 6, 'more strain shortens the gap between creaks');
    ok(voices.at(-1).frequency.value > lowCreak, 'more strain raises creak pitch');
    audio.reel(2, 62, false);
    equal(voices.length, 6);
    audio.reel(2, 62, true);
    equal(voices.length, 7);
    audio.event('warning');
    const tick = voices.at(-1);
    equal(voices.length, 8);
    range(tick.stopTime - tick.startTime, .04, .09);
    let lastPitch = 0;
    for (const rarity of Object.keys(RARITIES)) {
      const firstNote = voices.length;
      audio.event('caught', rarity);
      equal(voices.length - firstNote, 5);
      const pitch = voices[firstNote].frequency.value;
      ok(pitch > lastPitch, `${rarity} chime pitch`);
      lastPitch = pitch;
    }
  } finally {
    if (original) Object.defineProperty(globalThis, 'AudioContext', original);
    else delete globalThis.AudioContext;
  }
}

function testDaySummaryBanner() {
  const game = createVoyage();
  game.screen = 'play';
  const fish = { ...SPECIES[0], kg: 2, coins: 42 };
  landCatch(game, fish);
  for (let cast = 0; cast <= CASTS_PER_PHASE * TIMES_OF_DAY.length; cast++) advanceVoyage(game);
  const { ctx, labels } = tracingContext();
  const recap = 'Day 2 — yesterday was worth ◉ 42';
  paintGame(ctx, game);
  ok(labels.includes('Caught 0'));
  ok(labels.includes('◉ 0'));
  ok(labels.includes(recap));
  landCatch(game, fish);
  labels.length = 0;
  paintGame(ctx, game);
  ok(labels.includes('Caught 1'));
  ok(labels.includes(recap));
  game.clock = game.daySummary.until;
  labels.length = 0;
  paintGame(ctx, game);
  ok(!labels.includes(recap));
}

function testCanvasAndControls() {
  const stages = {
    cover: ['IT RUNS — EASE OFF!', '86%', '35%', 'The Ninth Lantern Leviathan'],
    cast: ['STRIKE!', '!', 'SET THE HOOK', '← / → aim   ·   Space to cast'],
    journal: ['Lantern Journal', '34 of 48 species', 'BEST CATCH', 'FIELD NOTES', 'Reliquary Ray', '×4', '×1',
      'It lifts gold dust from the fallen altar.', 'Home water', 'Rarity', '5.3–17.6 kg', '6.9 kg · 1 landed'],
    map: ['Archipelago Chart', 'Lantern Shop', 'Keeper’s Orders', 'Abyss Trench', '34/48', 'HERE', 'OPEN', '◉ 1,900',
      'Ebb tide · -6% bite rate', 'Next weather · Starfall'],
  };
  for (const [name, expected] of Object.entries(stages)) {
    const { ctx, labels } = tracingContext();
    const shot = stageShot(name, createVoyage(9));
    paintGame(ctx, shot);
    ok(labels.includes('Catch Log'));
    ok(labels.includes('BAIT'));
    ok(labels.includes('DAY WORTH'));
    ok(labels.includes(name === 'cast' ? 'Caught 9' : 'Caught 17'));
    ok(labels.includes(name === 'cast' ? '◉ 1,940' : '◉ 4,280'));
    for (const label of expected) ok(labels.includes(label), name + ' did not draw ' + label);
    if (name === 'journal') equal(labels.filter(label => /^×\d+$/.test(label)).length, discoveredCount(shot.journal));
    if (name === 'map') equal(labels.filter(label => label === '8 species · up to ★ Legendary').length, WATERS.length);
  }

  for (const [index, water] of WATERS.entries()) {
    const { label } = chartNode(water);
    for (const other of WATERS.slice(index + 1)) {
      const { label: neighbor } = chartNode(other);
      const overlaps = label.x < neighbor.x + neighbor.w && label.x + label.w > neighbor.x
        && label.y < neighbor.y + neighbor.h && label.y + label.h > neighbor.y;
      ok(!overlaps, `${water.name} overlaps ${other.name}`);
    }
  }

  const shop = stageShot('map');
  const effects = [
    '+8% reach · +0.09s strike window · +8% flex', '+12% retrieve speed · +10% control',
    '+19% line strength', '+19% bite · +13% rarity · +0.06s strike window',
    '+10% boat stability', '+38% bite · +48% rarity · +0.16s strike window',
  ];
  for (const [index, tab] of SHOP_TABS.entries()) {
    const { ctx, labels } = tracingContext();
    shop.shopTab = tab;
    paintGame(ctx, shop);
    ok(labels.includes(effects[index]), `missing selected item effect in ${tab}`);
  }

  const { ctx, labels } = tracingContext();
  const timers = [];
  const handlers = new Map();
  const pointerHandlers = new Map();
  const bounds = { left: 20, top: 10, width: 640, height: 360 };
  let focusCalls = 0;
  const canvas = {
    getContext: () => ctx, getBoundingClientRect: () => bounds,
    addEventListener: (event, handler) => pointerHandlers.set(event, handler),
    setPointerCapture: id => equal(id, 1), focus: options => { focusCalls++; equal(options.preventScroll, true); },
  };
  const status = { textContent: '' };
  let save = JSON.stringify({ coins: 600, materials: { scale: 3, shell: 3, 'star-sand': 0 } });
  const fakeBrowser = {
    document: { querySelector: selector => selector === '#game' ? canvas : status },
    location: { search: '?seed=9' },
    localStorage: { getItem: () => save, setItem: (key, value) => { save = value; } },
    requestAnimationFrame: callback => timers.push(callback),
    window: { addEventListener: (event, handler) => handlers.set(event, handler) },
  };
  let milliseconds = 0;
  function frames(count) {
    for (let frame = 0; frame < count; frame++) {
      labels.length = 0;
      timers.shift()(milliseconds += 1000 / 60);
    }
  }
  const key = (event, code, shiftKey = false) => {
    let prevented = false;
    handlers.get(event)({ code, shiftKey, preventDefault: () => { prevented = true; } });
    return prevented;
  };
  const press = code => {
    ok(key('keydown', code), `${code} should suppress the browser action`);
    frames(1);
    const prevented = key('keyup', code);
    if (code === 'Tab' || code === 'Space') ok(prevented, `${code} release should suppress the browser action`);
    frames(1);
  };
  const click = (x, y) => {
    let prevented = false;
    const event = { clientX: bounds.left + x / 2, clientY: bounds.top + y / 2, pointerId: 1,
      button: 0, preventDefault: () => { prevented = true; } };
    pointerHandlers.get('pointerdown')(event);
    ok(prevented);
    frames(1);
    pointerHandlers.get('pointerup')(event);
    frames(1);
  };
  const oldGlobals = Object.fromEntries(Object.keys(fakeBrowser).map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
  for (const [name, value] of Object.entries(fakeBrowser)) Object.defineProperty(globalThis, name, { value, configurable: true });
  try {
    boot();
    equal(canvas.width, 1280);
    equal(canvas.height, 720);
    ok(labels.includes('Begin fishing'));
    frames(1);
    press('Space');
    ok(labels.includes('AIM THE CAST'));
    const beforeLockedTravel = save;
    press('Digit2');
    equal(status.textContent, 'Unlock Glassbell Shoals on the chart (Tab)');
    equal(save, beforeLockedTravel);
    ok(labels.includes('Candlewake Reef'));
    key('keydown', 'Space');
    frames(39);
    ok(labels.includes('CAST POWER'));
    key('keyup', 'Space');
    frames(1);
    ok(labels.includes('CAST AWAY'));
    for (let frame = 0; frame < 480 && !labels.includes('STRIKE!'); frame++) frames(1);
    ok(labels.includes('STRIKE!'));
    key('keydown', 'Space');
    frames(1);
    ok(labels.includes('LINE TENSION'));
    let holding = true;
    for (let frame = 0; frame < 2200 && !labels.includes('Caught 1'); frame++) {
      const tensionLabel = labels.find(label => /^\d+%$/.test(label));
      const tension = Number.parseInt(tensionLabel, 10);
      const reel = tension < 70 && !labels.includes('IT RUNS — EASE OFF!');
      if (reel !== holding) {
        key(reel ? 'keydown' : 'keyup', 'Space');
        holding = reel;
      }
      frames(1);
    }
    ok(labels.includes('Caught 1'));
    if (holding) key('keyup', 'Space');
    frames(60);
    ok(labels.some(label => label.endsWith(' CATCH')));
    press('KeyJ');
    ok(labels.includes('1 of 48 species'));
    ok(labels.includes('Best caught'));
    press('ArrowRight');
    equal(status.textContent, 'Undiscovered species');
    press('ArrowLeft');
    ok(labels.includes('Best caught'));
    equal(key('keydown', 'Tab', true), true);
    equal(key('keyup', 'Tab', true), true);
    frames(1);
    ok(labels.includes('Lantern Journal'));
    press('Tab');
    ok(labels.includes('Archipelago Chart'));
    equal(focusCalls, 0);
    press('KeyH');
    ok(labels.includes('The Keeper’s Guide'));
    press('Escape');
    ok(labels.includes('Archipelago Chart'));
    press('ArrowDown');
    const beforeRod = JSON.parse(save).coins;
    press('Enter');
    equal(JSON.parse(save).gear.rod, 'copper');
    equal(JSON.parse(save).coins, beforeRod - 105);
    press('ArrowRight');
    ok(labels.includes('Handspool'));
    press('KeyC');
    ok(labels.includes('Mirror Spoon'));
    const beforeCraft = JSON.parse(save).coins;
    press('KeyC');
    equal(JSON.parse(save).gear.bait, 'scale-lure');
    equal(JSON.parse(save).baitStock['scale-lure'], 4);
    equal(JSON.parse(save).materials.scale, 1);
    equal(JSON.parse(save).coins, beforeCraft);
    press('Digit2');
    equal(status.textContent, 'Moored at Glassbell Shoals');
    ok(JSON.parse(save).unlocked.includes('shoals'));
    equal(JSON.parse(save).coins, beforeCraft - WATERS[1].unlockCoins + 80);
    press('KeyF');
    ok(labels.some(label => label.endsWith(' CATCH')));
    ok(!labels.includes('Archipelago Chart'));
    press('Digit1');
    equal(status.textContent, 'Moored at Candlewake Reef');
    press('Digit2');
    equal(status.textContent, 'Moored at Glassbell Shoals');
    equal(JSON.parse(save).coins, beforeCraft - WATERS[1].unlockCoins + 80);
    press('KeyB');
    equal(JSON.parse(save).gear.bait, 'bread');
    press('KeyB');
    equal(JSON.parse(save).gear.bait, 'scale-lure');
    equal(JSON.parse(save).baitStock['scale-lure'], 4);
    press('KeyM');
    ok(labels.includes('Muted'));
    equal(JSON.parse(save).muted, true);
    press('KeyM');
    ok(labels.includes('Sound'));
    equal(JSON.parse(save).muted, false);
    press('KeyH');
    ok(labels.includes('The Keeper’s Guide'));
    press('KeyH');
    ok(!labels.includes('The Keeper’s Guide'));

    press('Tab');
    const reef = chartNode(WATERS[0]).label;
    click(reef.x + reef.w - 3, reef.y + reef.h - 3);
    equal(status.textContent, 'Moored at Candlewake Reef');
    press('ArrowRight');
    click(SHOP_ROWS.x + 16, SHOP_ROWS.y + 20);
    equal(JSON.parse(save).gear.rod, 'willow');
    equal(JSON.parse(save).coins, beforeCraft - WATERS[1].unlockCoins + 80);
    press('Escape');
    ok(!labels.includes('Archipelago Chart'));
    key('keydown', 'Space');
    frames(39);
    key('keyup', 'Space');
    for (let frame = 0; frame < 480 && !labels.includes('STRIKE!'); frame++) frames(1);
    ok(labels.includes('STRIKE!'));
    key('keydown', 'Space');
    frames(1);
    const chartButton = NAV_BUTTONS.find(button => button.value === 'map');
    click(chartButton.x + 20, chartButton.y + 16);
    ok(labels.includes('LINE TENSION'));
    ok(!labels.includes('Archipelago Chart'));
    const readTension = () => Number.parseInt(labels.find(label => /^\d+%$/.test(label)), 10);
    const tension = readTension();
    frames(9);
    ok(readTension() > tension, 'holding Space continues reeling after releasing the pointer');
    key('keyup', 'Space');
  } finally {
    for (const [name, descriptor] of Object.entries(oldGlobals)) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
  }
  timers.length = 0;
  fakeBrowser.location.search = '?shot=cover&seed=9';
  runInNewContext(readFileSync(join(root, 'game/vendor/offline.js'), 'utf8'), { ...fakeBrowser, URLSearchParams });
  equal(fakeBrowser.window.__shotReady, undefined);
  frames(1);
  equal(fakeBrowser.window.__shotReady, true);
  equal(status.textContent, 'cover scene ready');
  ok(labels.includes('Caught 17'));
}

function listFiles(directory, prefix = '') {
  return readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name)).flatMap(entry => {
    const path = join(prefix, entry.name);
    return entry.isDirectory() ? listFiles(join(directory, entry.name), path) : [path];
  });
}

function testOfflineAndPackaging() {
  const game = join(root, 'game');
  const files = listFiles(game);
  same([FIELD.width, FIELD.height], [1280, 720]);
  for (const file of files) {
    const fullPath = join(game, file);
    const body = readFileSync(fullPath, 'utf8');
    ok(!/https?:/i.test(body), file + ' references a remote URL');
    const imports = body.matchAll(/(?:^|\n)\s*(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]|\bimport\s*\(\s*['"]([^'"]+)['"]/g);
    for (const match of imports) {
      const specifier = match[1] ?? match[2];
      const local = /^(\.\.?\/)/.test(specifier);
      ok(local || specifier.startsWith('data:'), file + ' imports ' + specifier);
      if (local) ok(existsSync(resolve(dirname(fullPath), specifier)), specifier + ' exists');
    }
  }
  const bundleCheck = spawnSync(process.execPath, ['tools/sync-offline.mjs', '--check'], { cwd: root, encoding: 'utf8' });
  equal(bundleCheck.status, 0, bundleCheck.stderr);
  const screenshots = join(root, 'screenshots');
  const images = existsSync(screenshots) ? listFiles(screenshots).filter(file => !file.startsWith('.')) : [];
  if (images.length) {
    range(images.length, 3, 4);
    for (const file of images) {
      const path = join(screenshots, file);
      range(statSync(path).size, 8, 262144, file);
      const bytes = readFileSync(path);
      const png = bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'));
      const jpeg = bytes.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'));
      ok(png || jpeg, file + ' has valid image magic');
    }
  } else {
    console.log('    Screenshot count, format, and size skipped because no renders are present.');
  }
  const outputs = [mkdtempSync(join(tmpdir(), 'lantern-dossier-a-')), mkdtempSync(join(tmpdir(), 'lantern-dossier-b-'))];
  try {
    for (const output of outputs) {
      const logPath = join(output, '.run-log');
      const log = openSync(logPath, 'w');
      let result;
      try {
        result = spawnSync(process.execPath, ['main.ts'], {
          cwd: root, env: { ...process.env, MAKEFUN_OUTPUT_DIR: output }, stdio: ['ignore', log, log],
        });
      } finally {
        closeSync(log);
      }
      const message = readFileSync(logPath, 'utf8');
      rmSync(logPath);
      equal(result.error, undefined);
      equal(result.status, images.length ? 0 : 1, message);
      if (!images.length) {
        ok(message.includes('holds no image'), message);
        equal(existsSync(join(output, 'dossier.json')), false);
      }
      same(listFiles(join(output, 'game')), files);
      for (const file of files) same(readFileSync(join(output, 'game', file)), readFileSync(join(game, file)));
    }
    const [first, second] = outputs;
    const copied = listFiles(first);
    same(copied, listFiles(second));
    for (const file of copied) same(readFileSync(join(first, file)), readFileSync(join(second, file)), file);
    if (images.length) {
      ok(copied.includes('dossier.json'));
      const dossier = JSON.parse(readFileSync(join(first, 'dossier.json'), 'utf8'));
      equal(dossier.schema, 'makefun/dossier/v1');
      equal(dossier.images.length, images.length);
    } else {
      console.log('    Compared both copied trees. Dossier byte comparison awaits the final renders.');
    }
  } finally {
    for (const output of outputs) rmSync(output, { recursive: true, force: true });
  }
}

try {
  block('Species and waters', testSpeciesAndWaters);
  block('Gear, quests, voyage, and economy', testGearQuestsAndEconomy);
  block('Quest progress paths', testQuestProgressPaths);
  block('Voyage forecast and save roundtrip', testVoyageAndSave);
  block('Bait cycling and water travel', testBaitAndTravel);
  block('Randomness and weighted rolls', testRandom);
  block('Fishing simulation and timing', testFishing);
  block('Starting economy simulation', testStartingEconomy);
  block('Journal and deterministic stages', testJournalAndShots);
  block('Tension gauge and simulation thresholds', testTensionGauge);
  block('Day summary banner', testDaySummaryBanner);
  block('Lazy audio, mute, tension, warning, and rarity', testAudio);
  block('Canvas labels, keyboard and mouse flow, and direct-open entry', testCanvasAndControls);
  block('Offline sources and submission packaging', testOfflineAndPackaging);
  console.log(`Passed ${assertions.toLocaleString('en-US')} assertions.`);
} catch (error) {
  console.error(`Failed after ${assertions.toLocaleString('en-US')} assertions.`);
  console.error(error);
  process.exitCode = 1;
}
