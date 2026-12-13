import { clamp, lerp } from './config.js';
import { MAX_TENSION, TENSION_THRESHOLDS } from './fishing.js';
import { RARITIES } from './species.js';

const rarityOrder = Object.keys(RARITIES);

export function createAudio() {
  let context;
  let master;
  let ambient;
  let muted = false;
  let ambientOn = true;
  let lastReel = 0;
  let lastCreak = 0;

  function ready() {
    if (!context) {
      const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      if (!Audio) return;
      context = new Audio();
      master = context.createGain();
      master.gain.value = muted ? 0 : .42;
      master.connect(context.destination);
      ambient = context.createGain();
      ambient.gain.value = ambientOn ? 1 : 0;
      ambient.connect(master);
      for (const [hz, amplitude] of [[55, .015], [82.41, .009], [110, .0035], [164.82, .0025]]) {
        const oscillator = context.createOscillator();
        const drone = context.createGain();
        oscillator.frequency.value = hz;
        drone.gain.value = amplitude;
        oscillator.connect(drone).connect(ambient);
        oscillator.start();
      }
    }
    if (context.state === 'suspended') void context.resume().catch(() => {});
  }

  function tone(from, to, duration, volume, type = 'sine', delay = 0) {
    if (!context || muted) return;
    const t = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, t);
    oscillator.frequency.exponentialRampToValueAtTime(to, t + duration);
    envelope.gain.setValueAtTime(.001, t);
    envelope.gain.exponentialRampToValueAtTime(volume, t + Math.min(.025, duration * .32));
    envelope.gain.exponentialRampToValueAtTime(.001, t + duration);
    oscillator.connect(envelope).connect(master);
    oscillator.start(t);
    oscillator.stop(t + duration + .01);
  }

  function event(name, rarity) {
    switch (name) {
      case 'cast': tone(173, 685, .19, .19, 'triangle'); break;
      case 'splash':
        tone(340, 53, .28, .28, 'triangle');
        tone(790, 180, .15, .13, 'sine', .025);
        break;
      case 'nibble': tone(520, 365, .075, .07, 'triangle'); break;
      case 'bite':
        tone(790, 213, .19, .33, 'triangle');
        tone(1120, 565, .13, .21, 'sine', .065);
        break;
      case 'hook': tone(210, 403, .105, .19, 'triangle'); break;
      case 'warning': tone(960, 410, .065, .19, 'triangle'); break;
      case 'linebreak': tone(400, 39, .27, .2, 'sawtooth'); break;
      case 'escaped': tone(233, 116, .22, .13, 'triangle'); break;
      case 'caught': {
        const pitch = 2 ** (Math.max(0, rarityOrder.indexOf(rarity)) / 6);
        [392, 494, 587, 784, 988].forEach((note, index) => {
          const frequency = note * pitch;
          tone(frequency, frequency, .39, .15, 'sine', index * .083);
        });
        break;
      }
      case 'purchase': tone(466, 698, .14, .16, 'triangle'); break;
    }
  }

  function reel(time, tension, holding) {
    if (!context || muted) return;
    if (holding && time - lastReel >= .105) {
      tone(290 + tension * 3, 165, .042, .11, 'triangle');
      lastReel = time;
    }
    const strain = TENSION_THRESHOLDS.strain;
    const load = clamp((tension - strain) / (MAX_TENSION - strain), 0, 1);
    if (tension >= strain && time - lastCreak >= lerp(.40, .16, load)) {
      tone(lerp(155, 245, load), lerp(76, 125, load), .12, lerp(.055, .085, load), 'sawtooth');
      lastCreak = time;
    }
  }

  function setMuted(value) {
    muted = value;
    if (context) master.gain.setTargetAtTime(muted ? 0 : .42, context.currentTime, .035);
  }
  function setAmbient(value) {
    ambientOn = value;
    if (context) ambient.gain.setTargetAtTime(value ? 1 : 0, context.currentTime, .18);
  }
  return { ready, event, reel, setMuted, setAmbient };
}
