import { clamp, lerp } from './config.js';
import { createSeededRandom } from './random.js';
import { rollSpecies, rollWeightKg, priceForCatch } from './species.js';
import { biteRateFor } from './waters.js';
import { equippedGear } from './gear.js';

export const PHASES = ['idle', 'charging', 'casting', 'waiting', 'bite', 'reeling', 'caught', 'escaped', 'linebreak'];
export const DRAG_LEVELS = [0.25, 0.5, 0.75, 1];
export const SURGE_WARNING = .6;
export const CATCH_CARD_DELAY = .75;
export const MAX_TENSION = 112;
export const TENSION_THRESHOLDS = { sweet: 37, strain: 73, danger: 84 };

export function createFishingState(seed = 0) {
  return {
    rng: createSeededRandom(seed), phase: 'idle', elapsed: 0, charge: 0, power: 0, aim: .62,
    castDistance: 0, flightTime: .7, waitTime: 0, nibbleTime: 0, biteWindow: .9,
    distance: 0, maxDistance: 1, stamina: 1, tension: 0, wear: 0, overload: 0,
    surgeIn: Infinity, surgeLeft: 0, fish: null, result: null, cause: '',
    drag: .5, settings: null,
  };
}

function enter(state, phase, cause = '') {
  state.phase = phase;
  state.elapsed = 0;
  state.cause = cause;
  return state;
}

export function resetFishing(state) {
  state.fish = null;
  state.result = null;
  state.charge = 0;
  return enter(state, 'idle');
}

export function startCharge(state) {
  if (state.phase !== 'idle') return state;
  state.charge = .13;
  return enter(state, 'charging');
}

export function chargePower(elapsed) {
  return .13 + .87 * (1 - Math.abs(((elapsed * 1.65) % 2) - 1));
}

export function releaseCast(state, power = state.charge, aim = state.aim, gear = equippedGear({})) {
  if (state.phase !== 'charging') return state;
  state.power = clamp(power, .12, 1);
  state.aim = clamp(aim, 0, 1);
  state.castDistance = clamp((.23 + state.power * .74) * gear.rod.reach, .23, 1.25);
  state.flightTime = lerp(.49, .86, state.power);
  return enter(state, 'casting');
}

export function scheduleBite(state, water, time, weather, tide, gear = equippedGear({})) {
  const biteRate = biteRateFor(water, time, weather, tide, gear.bait.bite);
  state.waitTime = (2.1 + state.rng() * 3.3) / biteRate;
  state.nibbleTime = state.waitTime * (.40 + state.rng() * .22);
  state.biteWindow = .9 + gear.rod.strike + gear.bait.strike;
  state.fish = rollSpecies(state.rng, water, time, weather, gear.bait.rarity, state.castDistance, tide.bonus);
  state.settings = {
    speed: gear.reel.speed, control: gear.reel.control * gear.rod.flex,
    strength: gear.line.strength, environment: water.difficulty / gear.boat.stability,
  };
  return enter(state, 'waiting');
}

export function strike(state) {
  if (state.phase === 'waiting') return enter(state, 'escaped', 'early');
  if (state.phase !== 'bite') return state;
  if (state.elapsed >= state.biteWindow) return enter(state, 'escaped', 'late');
  const fight = state.fish.fight;
  state.maxDistance = 104 + fight.power * 27;
  state.distance = 27 + state.castDistance * 39 + fight.power * 12;
  state.tension = 31;
  state.stamina = 1;
  state.wear = 0;
  state.overload = 0;
  state.surgeIn = 1.48 + state.rng() * .55;
  state.surgeLeft = 0;
  return enter(state, 'reeling');
}

export function tensionZone(tension) {
  if (tension >= TENSION_THRESHOLDS.danger) return 'danger';
  if (tension >= TENSION_THRESHOLDS.strain) return 'strain';
  if (tension >= TENSION_THRESHOLDS.sweet) return 'sweet';
  return 'slack';
}

export function surgeStatus(state) {
  if (state.surgeLeft > 0) return 'active';
  if (state.surgeIn <= SURGE_WARNING) return 'warning';
  return '';
}

export function setDrag(state, direction) {
  const index = DRAG_LEVELS.indexOf(state.drag);
  state.drag = DRAG_LEVELS[clamp(index + direction, 0, DRAG_LEVELS.length - 1)];
  return state;
}

export function reelStep(state, dt, reeling, drag = state.drag) {
  if (state.phase !== 'reeling' || !(dt > 0)) return state;
  const fight = state.fish.fight;
  const settings = state.settings;
  const strength = fight.power * settings.environment;
  state.elapsed += dt;
  state.surgeIn -= dt;
  state.surgeLeft = Math.max(0, state.surgeLeft - dt);
  if (state.surgeIn <= 0) {
    state.surgeLeft = .44 + fight.surge * .23;
    state.surgeIn = state.surgeLeft + 1.22 + state.rng() * 1.56;
  }
  const running = state.surgeLeft > 0;
  const zone = tensionZone(state.tension);
  const pull = running ? 83 * fight.surge : 0;
  const load = (15 + 22 * drag + strength * 13 + pull) / settings.control;
  const release = 46 + 7 * settings.control - (running ? strength * 19 : 0);
  state.tension = clamp(state.tension + (reeling ? load : -release) * dt, 0, MAX_TENSION);

  const drain = { slack: -.105, sweet: .245, strain: .35, danger: .24 }[zone];
  const staminaChange = reeling || zone !== 'slack' ? drain / fight.stamina : -.092;
  state.stamina = clamp(state.stamina - staminaChange * dt, 0, 1);
  const gain = (14.5 + 13 * drag) * settings.speed / Math.sqrt(strength);
  const retreat = (running ? 23 : zone === 'slack' ? 9 : 3) * strength * (.48 + .52 * state.stamina);
  state.distance = clamp(state.distance + (reeling ? (running ? retreat * .38 : 0) - gain : retreat) * dt, 0, state.maxDistance);

  const wearing = state.tension > 92 ? (state.tension - 84) / 43 : state.tension >= TENSION_THRESHOLDS.strain ? .055 : -.28;
  state.wear = clamp(state.wear + wearing * dt / settings.strength, 0, 1);
  state.overload = state.tension > 100 ? state.overload + dt : 0;
  if (state.overload >= .5 * settings.strength || state.wear >= 1) return enter(state, 'linebreak', 'tension');
  if (state.distance >= state.maxDistance) return enter(state, 'escaped', 'run');
  if (state.distance <= 0 || state.stamina <= 0) {
    const fish = state.fish;
    const kg = rollWeightKg(state.rng, fish);
    state.result = { id: fish.id, name: fish.name, rarity: fish.rarity, kg, coins: priceForCatch(fish, kg) };
    return enter(state, 'caught');
  }
  return state;
}

export function fishingStep(state, dt, holding) {
  if (state.phase === 'reeling') return reelStep(state, dt, holding);
  state.elapsed += dt;
  if (state.phase === 'charging') state.charge = chargePower(state.elapsed);
  if (state.phase === 'bite' && state.elapsed >= state.biteWindow) return enter(state, 'escaped', 'late');
  if (state.phase === 'waiting' && state.elapsed >= state.waitTime) return enter(state, 'bite');
  return state;
}
