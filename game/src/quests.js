import { discoveredCount } from './journal.js';

export const QUESTS = [
  { id: 'first-light', name: 'First Light', desc: 'Land your first catch.', target: 1, kind: 'caught', reward: 45 },
  { id: 'reef-round', name: 'Reef Round', desc: 'Land five fish.', target: 5, kind: 'caught', reward: 65 },
  { id: 'keep-lantern', name: 'Keep the Lantern', desc: 'Land fifteen fish.', target: 15, kind: 'caught', reward: 110 },
  { id: 'ink-stains', name: 'Ink Stains', desc: 'Discover six species.', target: 6, kind: 'discovered', reward: 95 },
  { id: 'chart-reader', name: 'Chart Reader', desc: 'Discover eighteen species.', target: 18, kind: 'discovered', reward: 200 },
  { id: 'keeper-index', name: 'Keeper’s Index', desc: 'Discover all forty-eight species.', target: 48, kind: 'discovered', reward: 1250 },
  { id: 'rare-company', name: 'Rare Company', desc: 'Land three rare or better fish.', target: 3, kind: 'rarities', reward: 140 },
  { id: 'golden-water', name: 'Golden Water', desc: 'Land a legendary fish.', target: 1, kind: 'legendary', reward: 240 },
  { id: 'across-channel', name: 'Across the Channel', desc: 'Open a second water.', target: 2, kind: 'waters', reward: 80 },
  { id: 'far-lantern', name: 'The Far Lantern', desc: 'Open all six waters.', target: 6, kind: 'waters', reward: 650 },
  { id: 'heavy-weather', name: 'Heavy Weather', desc: 'Land one fish of at least 20 kg.', target: 20, kind: 'bestKg', reward: 260 },
  { id: 'hull-of-stars', name: 'Hull of Stars', desc: 'Fish up five measures of star-sand.', target: 5, kind: 'stars', reward: 185 },
];

export function questProgress(state) {
  const values = {
    caught: state.stats.caught, discovered: discoveredCount(state.journal),
    rarities: state.stats.rarities, legendary: state.stats.legendary,
    waters: state.unlocked.length, bestKg: state.journal.best?.kg ?? 0, stars: state.stats.stars,
  };
  return QUESTS.map(quest => ({ ...quest, current: Math.min(quest.target, values[quest.kind] ?? 0), claimed: state.claimed.includes(quest.id) }));
}

export function completedQuests(state) {
  return questProgress(state).filter(quest => quest.current >= quest.target && !quest.claimed);
}
