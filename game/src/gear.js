const rod = (id, name, price, reach, strike, flex, desc) => ({ id, name, price, reach, strike, flex, desc });
const reel = (id, name, price, speed, control, desc) => ({ id, name, price, speed, control, desc });
const line = (id, name, price, strength, desc) => ({ id, name, price, strength, desc });
const bait = (id, name, price, bite, rarity, strike, pack, desc) => ({ id, name, price, bite, rarity, strike, pack, desc });
const boat = (id, name, price, stability, desc) => ({ id, name, price, stability, desc });

export const RODS = [
  rod('willow', 'Willow Rod', 35, 1, 0, 1, 'An old river rod with a forgiving bend.'),
  rod('copper', 'Copper Guide', 105, 1.08, .09, 1.08, 'Extra reach and a longer strike window.'),
  rod('bellwood', 'Bellwood Rod', 280, 1.16, .15, 1.16, 'A supple tip softens a sharp run.'),
  rod('sable', 'Sablewood Rod', 720, 1.23, .23, 1.25, 'A long cast with plenty of give.'),
  rod('lantern', 'Keeper’s Rod', 1650, 1.31, .32, 1.38, 'Built to bend beneath the trench.'),
];

export const REELS = [
  reel('handspool', 'Handspool', 25, 1, 1, 'Simple brass spool and a leather brake.'),
  reel('copper-reel', 'Copper Reel', 140, 1.12, 1.10, 'Retrieves more line with less heat.'),
  reel('flywheel', 'Tide Flywheel', 460, 1.26, 1.23, 'Smooth enough to hold steady tension.'),
  reel('starwheel', 'Starwheel', 1120, 1.44, 1.38, 'Fast retrieval and precise braking.'),
];

export const LINES = [
  line('linen', 'Waxed Linen', 20, 1, 'The keeper’s everyday line.'),
  line('silk', 'Glass Silk', 115, 1.19, 'Holds out a little longer under strain.'),
  line('braid', 'Sable Braid', 335, 1.40, 'Woven for fish that run hard.'),
  line('silverwire', 'Silverwire', 920, 1.68, 'Greater tolerance when tension peaks.'),
];

export const BAITS = [
  bait('bread', 'Lantern Bread', 6, .00, .00, .00, 5, 'A bottomless tin of crumbs for an ordinary bite.'),
  bait('shrimp', 'Glow Shrimp', 34, .19, .13, .06, 7, 'Seven bites of bright reef shrimp.'),
  bait('moth', 'Moon Moth', 84, .27, .24, .11, 7, 'Seven soft flies that draw fish out of cover.'),
  bait('scale-lure', 'Mirror Spoon', 110, .31, .35, .12, 4, 'A polished scale reflecting the last of the light.'),
  bait('shell-lure', 'Bell Jig', 195, .38, .48, .16, 4, 'A hollow shell that chatters as it sinks.'),
  bait('star-lure', 'Little Comet', 330, .49, .66, .22, 4, 'A star-sand lure for the deepest casts.'),
];

export const BOATS = [
  boat('cutter', 'Wick Cutter', 45, 1, 'One seat and a tall lantern mast.'),
  boat('dinghy', 'Bell Dinghy', 260, 1.10, 'A deeper hull softens every tug.'),
  boat('skiff', 'Sable Skiff', 660, 1.22, 'Wider planks steady the keeper in rough water.'),
  boat('vessel', 'Starwake', 1450, 1.36, 'A ballasted launch for the trench.'),
];

export const RECIPES = [
  { id: 'scale-lure', name: 'Mirror Spoon', cost: { scale: 3 } },
  { id: 'shell-lure', name: 'Bell Jig', cost: { scale: 2, shell: 2 } },
  { id: 'star-lure', name: 'Little Comet', cost: { shell: 2, 'star-sand': 2 } },
];

export const GEAR_GROUPS = { rod: RODS, reel: REELS, line: LINES, bait: BAITS, boat: BOATS };

export function shopCatalog() {
  return Object.entries(GEAR_GROUPS).flatMap(([kind, items]) => items.map(item => ({ ...item, kind })));
}

export function createGear() {
  return Object.fromEntries(Object.entries(GEAR_GROUPS).map(([kind, items]) => [kind, items[0].id]));
}

export function equippedGear(equipped) {
  return Object.fromEntries(Object.entries(GEAR_GROUPS).map(([kind, items]) => [
    kind, items.find(item => item.id === equipped[kind]) ?? items[0],
  ]));
}

export function canAfford(state, item) {
  return state.coins >= item.price;
}

export function applyPurchase(state, item) {
  const equipment = item.kind !== 'bait';
  const owned = state.ownedGear.includes(item.id);
  if (!owned && !canAfford(state, item)) return state;
  return {
    ...state,
    coins: state.coins - (owned ? 0 : item.price),
    gear: { ...state.gear, [item.kind]: item.id },
    ownedGear: equipment && !owned ? [...state.ownedGear, item.id] : state.ownedGear,
    baitStock: equipment || owned ? state.baitStock : { ...state.baitStock, [item.id]: (state.baitStock[item.id] ?? 0) + item.pack },
  };
}

export function equipBait(state, id) {
  if (id !== BAITS[0].id && !(state.baitStock[id] > 0)) return state;
  return { ...state, gear: { ...state.gear, bait: id } };
}

export function cycleBait(state) {
  const selected = BAITS.findIndex(bait => bait.id === state.gear.bait);
  const order = [...BAITS.slice(selected + 1), ...BAITS.slice(0, selected + 1)];
  const next = order.find(bait => bait.id === BAITS[0].id || state.baitStock[bait.id] > 0);
  return next.id === state.gear.bait ? state : equipBait(state, next.id);
}

export function craftLure(state, recipe) {
  const costs = Object.entries(recipe.cost);
  if (costs.some(([material, cost]) => (state.materials[material] ?? 0) < cost)) return state;
  const lure = BAITS.find(item => item.id === recipe.id);
  return {
    ...state,
    gear: { ...state.gear, bait: lure.id },
    baitStock: { ...state.baitStock, [lure.id]: (state.baitStock[lure.id] ?? 0) + lure.pack },
    materials: { ...state.materials, ...Object.fromEntries(costs.map(([material, cost]) => [material, state.materials[material] - cost])) },
  };
}
