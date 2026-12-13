export const RARITY_MULTIPLIERS = { common: 1, uncommon: 1.23, rare: 1.55, epic: 2, legendary: 2.7 };
export const dayWorth = log => log.reduce((total, fish) => total + fish.coins, 0);

export function catchValue(species, kg, rarityBonus = 1) {
  return Math.max(1, Math.round(species.basePrice * kg * RARITY_MULTIPLIERS[species.rarity] * rarityBonus));
}

export function formatCoins(value) {
  return '◉ ' + Math.round(value).toLocaleString('en-US');
}

export function sellAll(state) {
  const earned = dayWorth(state.hold);
  return { ...state, coins: state.coins + earned, hold: [] };
}
