import { clamp } from './config.js';
import { createSeededRandom } from './random.js';

export const TIMES_OF_DAY = ['dusk', 'midnight', 'pre-dawn', 'dawn'];
export const WEATHERS = ['clear', 'starfall', 'mist', 'rain', 'aurora'];

export const WATERS = [
  { id: 'reef', name: 'Candlewake Reef', tagline: 'Where the first lantern touches the tide.', palette: { sky: '#29224d', water: '#124757', glow: '#f9ad73' }, unlockCoins: 0, mapX: .17, mapY: .73, difficulty: 1 },
  { id: 'shoals', name: 'Glassbell Shoals', tagline: 'The shallows ring like little bells.', palette: { sky: '#182e56', water: '#11516e', glow: '#a2ddff' }, unlockCoins: 180, mapX: .30, mapY: .43, difficulty: 1.10 },
  { id: 'kelp', name: 'Widow’s Kelp', tagline: 'Leave a light where the green roads cross.', palette: { sky: '#163042', water: '#114844', glow: '#9ce9ac' }, unlockCoins: 420, mapX: .48, mapY: .69, difficulty: 1.19 },
  { id: 'ruins', name: 'Sablelight Ruins', tagline: 'The drowned bell still keeps the hour.', palette: { sky: '#2a2445', water: '#323450', glow: '#e4a7f9' }, unlockCoins: 760, mapX: .52, mapY: .32, difficulty: 1.28 },
  { id: 'sound', name: 'Stormglass Sound', tagline: 'The wind catches every line.', palette: { sky: '#202741', water: '#234364', glow: '#b0cdff' }, unlockCoins: 1200, mapX: .78, mapY: .49, difficulty: 1.38 },
  { id: 'abyss', name: 'Abyss Trench', tagline: 'Eight lanterns went out. One came back.', palette: { sky: '#1b1845', water: '#1b395c', glow: '#ad8fff' }, unlockCoins: 1900, mapX: .81, mapY: .13, difficulty: 1.50 },
];

const TIDES = [
  { name: 'Flood tide', bonus: .16 },
  { name: 'Ebb tide', bonus: -.06 },
  { name: 'Slack tide', bonus: .04 },
  { name: 'Spring tide', bonus: .24 },
];

export function tideForDay(seed) {
  return TIDES[Math.floor(createSeededRandom(seed ^ 0x8ae1f013)() * TIDES.length)];
}

export function biteRateFor(water, time, weather, tide = TIDES[0], baitBonus = 0) {
  const hourBonus = time === 'dusk' || time === 'dawn' ? .18 : 0;
  const weatherBonus = { clear: .02, starfall: .22, mist: -.03, rain: .11, aurora: .27 }[weather] ?? 0;
  return clamp((1 + hourBonus + weatherBonus + tide.bonus + baitBonus) / Math.sqrt(water.difficulty), .55, 2.25);
}
