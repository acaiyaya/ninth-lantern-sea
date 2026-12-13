import { createFishingState } from './fishing.js';
import { BAITS, createGear } from './gear.js';
import { createJournal, recordCatch } from './journal.js';
import { completedQuests } from './quests.js';
import { dayWorth, sellAll } from './economy.js';
import { createSeededRandom } from './random.js';
import { TIMES_OF_DAY, WEATHERS, WATERS, tideForDay } from './waters.js';

export const CASTS_PER_PHASE = 4;
const CASTS_PER_DAY = CASTS_PER_PHASE * TIMES_OF_DAY.length;

export function createVoyage(seed = 9, saved = {}) {
  const gear = createGear();
  const game = {
    seed, screen: 'title', returnScreen: 'play', clock: 0, aim: .63,
    water: 'reef', time: 'dusk', weather: 'clear', day: 1, casts: 0, tide: tideForDay(seed),
    fishing: createFishingState(seed), particles: [], floats: [], shake: 0,
    log: [], hold: [], journal: createJournal(), catchCard: null, daySummary: null, journalSelected: null,
    coins: 60, unlocked: ['reef'], gear, ownedGear: Object.values(gear),
    baitStock: {}, materials: { scale: 0, shell: 0, 'star-sand': 0 },
    stats: { caught: 0, rarities: 0, legendary: 0, stars: 0 }, claimed: [],
    shopTab: 'rod', shopRow: 0, mapSelected: 0, questIndex: 0, muted: false, ambient: true,
    notice: '', noticeUntil: 0, shot: null, ...saved,
  };
  if (game.gear.bait !== BAITS[0].id && !(game.baitStock[game.gear.bait] > 0)) {
    game.gear = { ...game.gear, bait: BAITS[0].id };
  }
  return game;
}

export function currentWater(game) {
  return WATERS.find(water => water.id === game.water) ?? WATERS[0];
}

function weatherForPhase(seed, phase) {
  if (phase === 0) return 'clear';
  const isMidnight = phase % TIMES_OF_DAY.length === TIMES_OF_DAY.indexOf('midnight');
  if (isMidnight && Math.floor(phase / TIMES_OF_DAY.length) % 3 === 0) return 'aurora';
  const forecast = createSeededRandom(seed ^ Math.imul(phase + 1, 0x9e3779b1));
  return WEATHERS[Math.floor(forecast() * WEATHERS.length)];
}

export function nextWeather(game) {
  const currentPhase = Math.floor(Math.max(0, game.casts - 1) / CASTS_PER_PHASE);
  return weatherForPhase(game.seed, currentPhase + 1);
}

export function advanceVoyage(game) {
  game.day = 1 + Math.floor(game.casts / CASTS_PER_DAY);
  const rollover = game.casts > 0 && game.casts % CASTS_PER_DAY === 0;
  const summary = rollover ? { day: game.day, worth: dayWorth(game.log), until: game.clock + 4 } : null;
  if (summary) {
    game.daySummary = summary;
    game.log = [];
  }
  const phase = Math.floor(game.casts / CASTS_PER_PHASE);
  game.time = TIMES_OF_DAY[phase % TIMES_OF_DAY.length];
  game.tide = tideForDay(game.seed + game.day - 1);
  game.weather = weatherForPhase(game.seed, phase);
  game.casts++;
  return summary;
}

export function settleQuests(game) {
  const completed = completedQuests(game);
  for (const quest of completed) {
    game.coins += quest.reward;
    game.claimed.push(quest.id);
  }
  return completed;
}

export function travelToWater(game, water, allowUnlock = false) {
  const owned = game.unlocked.includes(water.id);
  if (!owned && !allowUnlock) return 'locked';
  if (game.water !== water.id && ['charging', 'casting', 'waiting', 'bite', 'reeling'].includes(game.fishing.phase)) return 'busy';
  if (!owned && game.coins < water.unlockCoins) return 'unaffordable';
  if (!owned) {
    game.coins -= water.unlockCoins;
    game.unlocked.push(water.id);
    settleQuests(game);
  }
  game.water = water.id;
  return owned ? 'arrived' : 'unlocked';
}

export function landCatch(game, fish) {
  const discovered = !game.journal.entries[fish.id];
  const material = ['epic', 'legendary'].includes(fish.rarity) ? 'star-sand'
    : ['rare', 'uncommon'].includes(fish.rarity) ? 'shell' : 'scale';
  game.journal = recordCatch(game.journal, fish);
  game.log.push(fish);
  game.hold.push(fish);
  const sold = sellAll(game);
  game.coins = sold.coins;
  game.hold = sold.hold;
  game.materials[material]++;
  game.stats.caught++;
  if (['rare', 'epic', 'legendary'].includes(fish.rarity)) game.stats.rarities++;
  if (fish.rarity === 'legendary') game.stats.legendary++;
  if (material === 'star-sand') game.stats.stars++;
  game.catchCard = { ...fish, discovered, material };
  return settleQuests(game);
}
