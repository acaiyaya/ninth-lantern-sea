import { burstParticles } from './animation.js';
import { createJournal, recordCatch } from './journal.js';
import { SPECIES } from './species.js';
import { CASTS_PER_PHASE, createVoyage } from './voyage.js';
import { TIMES_OF_DAY, tideForDay } from './waters.js';

const subject = id => SPECIES.find(species => species.id === id);
const shotNames = ['cover', 'cast', 'journal', 'map'];
const coverLog = [
  ['hushcoil', 11.8, 362], ['pale-keel', 8.2, 221], ['violet-archivist', 21.4, 1027], ['halo-lantern', 16.8, 729],
];
const reefLog = [
  ['wicktail', 2.4, 50], ['apricot-drum', 4.2, 114], ['sunspoke', 7.7, 239], ['choirscale', 12.1, 557],
];

function catchEntry([id, kg, coins]) {
  const fish = subject(id);
  return { id, kg, coins, name: fish.name, rarity: fish.rarity };
}

function stagedLog(entries, count, worth) {
  const displayed = entries.map(catchEntry);
  const balance = worth - displayed.reduce((sum, entry) => sum + entry.coins, 0);
  const earlier = count - displayed.length;
  const average = Math.floor(balance / earlier);
  const repeats = Array.from({ length: earlier }, (_, index) => {
    const fish = displayed[index % displayed.length];
    return { ...fish, kg: 2.5 + (index % 7) * .3, coins: average + (index < balance % earlier ? 1 : 0) };
  });
  return [...repeats, ...displayed];
}

export function stageShot(name, game = createVoyage()) {
  if (!shotNames.includes(name)) return game;
  const seed = game.seed;
  Object.assign(game, createVoyage(seed), {
    shot: name, clock: { cover: 17.42, cast: 6.72, journal: 12.87, map: 21.19 }[name],
    screen: name === 'journal' || name === 'map' ? name : 'play',
    coins: name === 'cast' ? 786 : 2480, day: name === 'cast' ? 1 : 3,
    unlocked: ['reef', 'shoals', 'kelp'],
    materials: { scale: 9, shell: 4, 'star-sand': 2 },
  });
  if (name === 'cast') {
    Object.assign(game, { water: 'reef', weather: 'clear', time: 'dawn', log: stagedLog(reefLog, 9, 1940) });
    Object.assign(game.fishing, {
      phase: 'bite', elapsed: .29, waitTime: 3.73, nibbleTime: 2.13, biteWindow: 1.10,
      castDistance: .94, power: .86, aim: .77, fish: subject('sunspoke'),
    });
    game.particles = burstParticles(seed + 4, 805, 422, 'splash', 21).map((particle, index) => ({
      ...particle, x: particle.x + particle.vx * .25, y: particle.y + particle.vy * (.16 + (index % 4) * .022), age: .20,
    }));
    return game;
  }
  Object.assign(game, {
    water: name === 'cover' ? 'abyss' : name === 'journal' ? 'ruins' : 'shoals',
    weather: name === 'map' ? 'starfall' : 'aurora',
    time: name === 'map' ? 'pre-dawn' : 'midnight',
    log: stagedLog(coverLog, 17, 4280),
    gear: { ...game.gear, bait: 'star-lure', rod: 'bellwood' },
    ownedGear: [...game.ownedGear, 'bellwood'],
    baitStock: { 'star-lure': 4 }, mapSelected: 1, shopRow: 1,
    stats: { caught: 57, rarities: 12, legendary: 1, stars: 3 },
    claimed: ['first-light', 'reef-round', 'keep-lantern', 'ink-stains', 'chart-reader', 'across-channel', 'golden-water'],
  });
  const fish = subject(name === 'cover' ? 'ninth-leviathan' : name === 'journal' ? 'reliquary-ray' : 'blue-orison');
  Object.assign(game.fishing, {
    phase: 'reeling', fish, elapsed: 4.1, tension: name === 'cover' ? 86 : 61,
    stamina: .35, distance: 62, maxDistance: 145, castDistance: .92, aim: .82,
    surgeIn: .37, surgeLeft: name === 'cover' ? 0 : .36, drag: .5, wear: .16,
  });
  const spray = name === 'cover'
    ? [...burstParticles(seed + 92, 866, 438, 'splash', 83), ...burstParticles(seed + 127, 746, 420, 'splash', 25)]
    : burstParticles(seed + 92, 670, 452, 'splash', 69);
  game.particles = spray.map((particle, index) => {
    const age = .08 + (index % 7) * .037;
    return { ...particle, age, x: particle.x + particle.vx * age * 2.3, y: particle.y + particle.vy * age * 1.8 };
  });

  if (name === 'journal' || name === 'map') {
    const phase = (game.day - 1) * TIMES_OF_DAY.length + TIMES_OF_DAY.indexOf(game.time);
    game.casts = phase * CASTS_PER_PHASE + 1;
    game.tide = tideForDay(seed + game.day - 1);
    const unknown = new Set([7, 13, 15, 19, 22, 23, 28, 31, 34, 35, 37, 38, 39, 44]);
    const repeatCatches = { wicktail: 3, copperfin: 2, 'apricot-drum': 2, bellminnow: 2, greenthread: 1 };
    game.journal = SPECIES.reduce((journal, specimen, index) => {
      if (unknown.has(index)) return journal;
      const recent = game.log.filter(fish => fish.id === specimen.id);
      const earlier = (repeatCatches[specimen.id] ?? 0) + Number(recent.length === 0);
      const kg = specimen.id === 'ninth-leviathan' ? 181.8 : specimen.minKg + 1.6;
      const previous = catchEntry([specimen.id, kg, specimen.id === 'ninth-leviathan' ? 3106 : 95 + index * 18]);
      for (let caught = 0; caught < earlier; caught++) journal = recordCatch(journal, previous);
      for (const fish of recent) journal = recordCatch(journal, fish);
      return journal;
    }, createJournal());
  }
  if (name === 'journal') game.journalSelected = fish.id;
  return game;
}
