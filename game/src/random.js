export function createSeededRandom(seed = 0) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashStringToSeed(text) {
  let hash = 2166136261;
  for (const character of String(text)) hash = Math.imul(hash ^ character.codePointAt(0), 16777619);
  return hash >>> 0;
}

export function pickWeighted(rng, values, weight = entry => entry.weight) {
  const weights = values.map(value => Math.max(0, Number(weight(value)) || 0));
  const total = weights.reduce((sum, amount) => sum + amount, 0);
  if (!total || !Number.isFinite(total)) return undefined;
  let roll = rng() * total;
  return values.find((_, index) => (roll -= weights[index]) < 0);
}
