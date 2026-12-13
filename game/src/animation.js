import { FIELD, clamp, lerp } from './config.js';
import { createSeededRandom } from './random.js';

export const ROD_TIP = { x: 273, y: 369 };
export const HOOK_WATER = 459;

export function castTarget(fishing) {
  return {
    x: lerp(492, 770, clamp(fishing.castDistance, 0, 1)) + (fishing.aim - .5) * 211,
    y: lerp(498, 402, clamp(fishing.castDistance, 0, 1)) + (fishing.aim - .5) * 19,
  };
}

export function arcPoint(target, fraction) {
  return {
    x: lerp(ROD_TIP.x, target.x, fraction),
    y: lerp(ROD_TIP.y, target.y, fraction) - Math.sin(fraction * Math.PI) * 140,
  };
}

export function hookPosition(game) {
  const fishing = game.fishing;
  const target = castTarget(fishing);
  if (fishing.phase === 'casting') return arcPoint(target, clamp(fishing.elapsed / fishing.flightTime, 0, 1));
  if (fishing.phase === 'reeling') {
    const run = Math.max(0, fishing.surgeLeft) * 28;
    return {
      x: clamp(323 + fishing.distance * 5.25 + run + Math.sin(game.clock * 3) * 12, 335, 965),
      y: HOOK_WATER + Math.sin(game.clock * 5) * 8,
    };
  }
  const nibble = fishing.phase === 'waiting' && Math.abs(fishing.elapsed - fishing.nibbleTime) < .2;
  return {
    x: target.x + Math.sin(game.clock * 1.8) * 3,
    y: target.y + Math.sin(game.clock * 4) * 3 + (fishing.phase === 'bite' ? 11 : nibble ? 6 : 0),
  };
}

export function burstParticles(seed, x, y, style, count = 30) {
  const rng = createSeededRandom(seed);
  return Array.from({ length: count }, () => ({
    x: x + (rng() - .5) * 25, y: y + rng() * 8, vx: (rng() - .5) * 285,
    vy: -25 - rng() * 170, size: 1.2 + rng() * 3.8, age: rng() * .08,
    life: .42 + rng() * .7, gravity: style === 'spark' ? 52 : 229, style,
  }));
}

export function updateParticles(game, dt) {
  for (const particle of game.particles) {
    particle.age += dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += particle.gravity * dt;
  }
  game.particles = game.particles.filter(particle => particle.age < particle.life && particle.y < FIELD.height);
  for (const label of game.floats) label.age += dt;
  game.floats = game.floats.filter(label => label.age < 1.45);
  game.shake = Math.max(0, game.shake - dt * 19);
}

export function fishLeap(game) {
  const { fishing } = game;
  if (game.shot === 'cover') {
    return { x: 758, y: 335, size: 550, angle: -.24, progress: .48, wake: { x: 866, y: 438 } };
  }
  const hook = hookPosition(game);
  if (fishing.phase === 'caught') {
    const progress = clamp(fishing.elapsed / .9, 0, 1);
    if (progress >= 1) return null;
    return { x: 369 + progress * 180, y: 486 - Math.sin(progress * Math.PI) * 156, size: 214, angle: -.73 + progress * 1.05, progress };
  }
  const jumpDuration = .44 + (fishing.fish?.fight.surge ?? 1) * .23;
  if (fishing.phase !== 'reeling' || fishing.surgeLeft <= 0) return null;
  const progress = clamp(1 - fishing.surgeLeft / jumpDuration, 0, 1);
  return {
    x: hook.x + 36 + progress * 40, y: hook.y - Math.sin(progress * Math.PI) * (game.fishing.fish.id === 'ninth-leviathan' ? 137 : 80),
    size: game.fishing.fish.id === 'ninth-leviathan' ? 340 : 145, angle: -.69 + progress * .95, progress, wake: hook,
  };
}
