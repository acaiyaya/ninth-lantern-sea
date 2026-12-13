import { clamp } from './config.js';
import { pickWeighted } from './random.js';
import { catchValue } from './economy.js';

export const RARITIES = {
  common: { color: '#c6e6dc', weight: 68 },
  uncommon: { color: '#8ceeab', weight: 39 },
  rare: { color: '#7addee', weight: 18 },
  epic: { color: '#d7a8ff', weight: 7 },
  legendary: { color: '#ffcf77', weight: 2.9 },
};

const palettes = {
  ember: ['#d86844', '#ffda94', '#a0394c', '#fff1aa'],
  glass: ['#63bcbf', '#c9fff0', '#3c739d', '#88ffe9'],
  pearl: ['#a29abd', '#ffe8e0', '#5e6aa4', '#ffd8fa'],
  ink: ['#48619f', '#a9add9', '#323558', '#a6c6ff'],
  kelp: ['#5a9861', '#e6ed99', '#31766a', '#dafeab'],
  gold: ['#d49b4d', '#ffe4a8', '#a6544c', '#fff2bb'],
  orchid: ['#915eb1', '#edc0ef', '#553a8d', '#ffd0ff'],
  moon: ['#5086a2', '#deedf6', '#335675', '#cbf4ff'],
  star: ['#6052a3', '#ecc6cf', '#3b285e', '#ffe4a1'],
};

const silhouettes = {
  dart: [1.25, .74, 'fork', 'stripes', .76],
  disk: [.88, 1.38, 'fan', 'bands', 1.12],
  eel: [1.65, .58, 'ribbon', 'stars', .52],
  perch: [1.08, 1, 'fork', 'spots', .99],
  kite: [.93, 1.25, 'ribbon', 'stars', 1.65],
  lantern: [1.17, 1.1, 'spade', 'spots', 1.28],
  beam: [1.4, .82, 'spade', 'plain', .82],
  crown: [1.63, .81, 'spade', 'stars', 1.48],
};

const rows = {
  reef: [
    ['wicktail', 'Wicktail', 'common', .4, 2.8, 21, 'ember', 'dart', 'It shoals in the warm cone beneath a lantern.'],
    ['copperfin', 'Copperfin', 'common', .8, 4.2, 19, 'gold', 'perch', 'Its scales darken from copper to blue when it sleeps.'],
    ['milkwater-sprat', 'Milkwater Sprat', 'common', .3, 2.1, 24, 'pearl', 'beam', 'Watch for a silver seam in the breakers at dawn.'],
    ['apricot-drum', 'Apricot Drum', 'uncommon', 1.3, 5.6, 22, 'ember', 'disk', 'Before a storm, its swim bladder hums.'],
    ['reef-ribbon', 'Reef Ribbon', 'uncommon', .9, 4.8, 25, 'glass', 'eel', 'It ties its tail to coral when the tide is fast.'],
    ['sunspoke', 'Sunspoke', 'rare', 2.8, 9.7, 20, 'gold', 'kite', 'Each ray of its fins catches a different color of sunrise.'],
    ['choirscale', 'Choirscale', 'epic', 3.8, 13.2, 23, 'orchid', 'lantern', 'Older fish click in harmony when the water warms.'],
    ['crown-of-embers', 'Crown of Embers', 'legendary', 13, 38, 22, 'ember', 'crown', 'Its fins were once mistaken for a reef fire.'],
  ],
  shoals: [
    ['bellminnow', 'Bellminnow', 'common', .7, 3.4, 24, 'glass', 'dart', 'When a school turns, the whole shoal flashes green.'],
    ['brineglass', 'Brineglass', 'common', 1, 4.7, 20, 'moon', 'beam', 'Its belly is clear enough to see the last meal.'],
    ['porcelain-dab', 'Porcelain Dab', 'common', .8, 4.6, 23, 'pearl', 'disk', 'It sculls between shells on the outgoing tide.'],
    ['chime-carp', 'Chime Carp', 'uncommon', 1.6, 6.2, 25, 'gold', 'perch', 'Its bony gill covers click in shallow water.'],
    ['glazier-eel', 'Glazier Eel', 'uncommon', 1.9, 6.8, 21, 'glass', 'eel', 'Only its bright pupils show on the sand at dusk.'],
    ['blue-orison', 'Blue Orison', 'rare', 3.1, 12.5, 23, 'ink', 'kite', 'A ring of blue pinpoints marks each fin.'],
    ['broken-bell', 'Broken Bell', 'epic', 6, 18, 24, 'orchid', 'lantern', 'A split fin makes it crook sideways on the run.'],
    ['moon-carillon', 'Moon Carillon', 'legendary', 19, 51, 22, 'pearl', 'crown', 'It surfaces for exactly one breath beneath the moon.'],
  ],
  kelp: [
    ['greenthread', 'Greenthread', 'common', .8, 4.6, 24, 'kelp', 'eel', 'By day it passes for a torn kelp frond.'],
    ['fen-button', 'Fen Button', 'common', 1.1, 5.3, 25, 'gold', 'disk', 'It grazes pinholes in the larger fronds.'],
    ['marsh-wick', 'Marsh Wick', 'common', 1.2, 5.2, 23, 'glass', 'dart', 'Its pale snout shows first in the lantern beam.'],
    ['laceback', 'Laceback', 'uncommon', 2.2, 8.4, 24, 'moon', 'perch', 'Its broken stripes mimic sunlight through the canopy.'],
    ['mourning-ray', 'Mourning Ray', 'uncommon', 3.1, 9.5, 23, 'ink', 'kite', 'It wraps both fins around a fallen stalk to rest.'],
    ['orchid-jack', 'Orchid Jack', 'rare', 4, 13, 26, 'orchid', 'lantern', 'Its violet throat shines when it chases shrimp.'],
    ['widow-lamp', 'Widow Lamp', 'epic', 7, 24, 25, 'kelp', 'beam', 'A yellow light under its chin draws prey from the mud.'],
    ['kelp-cathedral', 'Kelp Cathedral', 'legendary', 22, 64, 23, 'kelp', 'crown', 'Its fins shelter whole schools when it crosses the forest.'],
  ],
  ruins: [
    ['sable-skipper', 'Sable Skipper', 'common', 1.4, 5.8, 24, 'ink', 'dart', 'It feeds from the steps of the old sea wall.'],
    ['brickling', 'Brickling', 'common', 1.5, 6.4, 25, 'ember', 'perch', 'Its scales recall the kiln bricks scattered in the ruins.'],
    ['plaster-sole', 'Plaster Sole', 'common', .9, 5.5, 26, 'pearl', 'disk', 'It disappears against the pale masonry.'],
    ['gargoyle-dace', 'Gargoyle Dace', 'uncommon', 2.8, 10, 25, 'moon', 'lantern', 'It keeps watch from the old spouts.'],
    ['vault-eel', 'Vault Eel', 'uncommon', 3.2, 11, 25, 'orchid', 'eel', 'It sleeps in the gap behind the bell.'],
    ['reliquary-ray', 'Reliquary Ray', 'rare', 5.3, 17.6, 26, 'gold', 'kite', 'It lifts gold dust from the fallen altar.'],
    ['vesper-latch', 'Vesper Latch', 'epic', 9.2, 27, 26, 'star', 'beam', 'Its jaw opens sideways like a bent hinge.'],
    ['sable-bellkeeper', 'Sable Bellkeeper', 'legendary', 28, 79, 24, 'orchid', 'crown', 'The bell seems to ring when it brushes the tower.'],
  ],
  sound: [
    ['gale-needle', 'Gale Needle', 'common', 1.9, 7.8, 26, 'moon', 'dart', 'It keeps to the bright edge of a breaking wave.'],
    ['squall-penny', 'Squall Penny', 'common', 2.1, 8.5, 25, 'gold', 'disk', 'Rain coaxes whole schools up from the sand.'],
    ['slate-herring', 'Slate Herring', 'common', 1.8, 7.9, 26, 'ink', 'beam', 'Its flank carries the blue of a storm cloud.'],
    ['bolt-perch', 'Bolt Perch', 'uncommon', 3.6, 11.8, 25, 'glass', 'perch', 'The zigzag of its scales flashes when it turns.'],
    ['wind-bridle', 'Wind Bridle', 'uncommon', 4.2, 15.4, 25, 'pearl', 'eel', 'Two long barbels trail behind its jaw.'],
    ['sleet-kite', 'Sleet Kite', 'rare', 7, 21, 27, 'moon', 'kite', 'It glides up the face of a wave like a bird.'],
    ['thunder-mantle', 'Thunder Mantle', 'epic', 12, 36, 25, 'ink', 'lantern', 'Its great dorsal fin ripples before it bolts.'],
    ['tempest-oracle', 'Tempest Oracle', 'legendary', 34, 105, 25, 'glass', 'crown', 'Its blue outline sometimes appears inside waves.'],
  ],
  abyss: [
    ['ash-lantern', 'Ash Lantern', 'common', 2.8, 9.8, 28, 'pearl', 'lantern', 'It banks its light until a smaller fish swims close.'],
    ['pale-keel', 'Pale Keel', 'common', 3, 11.2, 27, 'moon', 'beam', 'Its white back can be seen from the mast.'],
    ['gravesilt', 'Gravesilt', 'common', 2.6, 10.1, 29, 'ink', 'disk', 'A fan-shaped tail stirs clouds from the trench lip.'],
    ['hushcoil', 'Hushcoil', 'uncommon', 5.4, 17, 26, 'orchid', 'eel', 'It circles a sinking light without touching it.'],
    ['ion-widow', 'Ion Widow', 'uncommon', 6.2, 20, 25, 'star', 'perch', 'A dusting of stars glows on its cheek.'],
    ['halo-lantern', 'Halo Lantern', 'rare', 9, 32, 28, 'glass', 'kite', 'A ring of light follows the sweep of its fins.'],
    ['violet-archivist', 'Violet Archivist', 'epic', 21, 62, 24, 'orchid', 'lantern', 'Each one has a different constellation across its back.'],
    ['ninth-leviathan', 'The Ninth Lantern Leviathan', 'legendary', 96, 238, 24, 'star', 'crown', 'The ninth lantern burns behind its eyes. Midnight auroras draw it up.'],
  ],
};

const habitats = [
  [['dusk', 'dawn'], ['clear', 'mist', 'starfall']],
  [['dusk', 'midnight', 'dawn'], ['clear', 'rain', 'starfall']],
  [['midnight', 'pre-dawn', 'dawn'], ['mist', 'clear', 'aurora']],
  [['dusk', 'dawn'], ['rain', 'clear', 'mist']],
  [['midnight', 'pre-dawn'], ['mist', 'aurora', 'rain']],
  [['pre-dawn', 'dawn'], ['starfall', 'clear', 'rain']],
  [['dusk', 'midnight'], ['starfall', 'aurora', 'mist']],
  [['midnight', 'pre-dawn'], ['aurora', 'starfall']],
];
const difficultyTiers = {
  common: [.72, .81, .75],
  uncommon: [.89, 1.04, .91],
  rare: [1.03, 1.20, 1.03],
  epic: [1.21, 1.37, 1.16],
  legendary: [1.43, 1.61, 1.25],
};

export const SPECIES = Object.entries(rows).flatMap(([water, inhabitants]) => inhabitants.map((row, index) => {
  const [id, name, rarity, minKg, maxKg, basePrice, colors, shape, blurb] = row;
  const [body, belly, fin, glow] = palettes[colors];
  const [length, depth, tail, pattern, finSize] = silhouettes[shape];
  const boss = id === 'ninth-leviathan';
  const [times, weathers] = boss ? [['midnight'], ['aurora']] : habitats[index];
  const [power, stamina, surge] = boss ? [1.82, 1.88, 1.48] : difficultyTiers[rarity];
  return {
    id, name, water, rarity, minKg, maxKg, basePrice, colors: { body, belly, fin, glow },
    shape: { length, depth, tail, pattern, finSize }, times, weathers,
    fight: { power: power + (index % 3) * .025, stamina, surge }, blurb,
  };
}));

export function speciesInWater(water) {
  return SPECIES.filter(species => species.water === (water.id ?? water));
}

export function speciesWeight(species, time, weather, baitBonus = 0, castDistance = .5, tideBonus = 0) {
  if (species.id === 'ninth-leviathan' && (time !== 'midnight' || weather !== 'aurora')) return 0;
  const tier = Object.keys(RARITIES).indexOf(species.rarity);
  const habitat = (species.times.includes(time) ? 1 : .32) * (species.weathers.includes(weather) ? 1 : .43);
  const depth = clamp(.55 + castDistance + baitBonus * .65 + tideBonus * .65, .36, 2.25);
  return RARITIES[species.rarity].weight * habitat * depth ** tier;
}

export function rollSpecies(rng, water, time, weather, baitBonus = 0, castDistance = .5, tideBonus = 0) {
  return pickWeighted(rng, speciesInWater(water), species => speciesWeight(species, time, weather, baitBonus, castDistance, tideBonus));
}

export function rollWeightKg(rng, species) {
  const weight = species.minKg + (species.maxKg - species.minKg) * rng() ** 1.75;
  return Math.round(weight * 10) / 10;
}

export function priceForCatch(species, kg, rarityBonus = 1) {
  return catchValue(species, kg, rarityBonus);
}
