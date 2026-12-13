import { STORAGE_KEY } from './config.js';

const fields = ['journal', 'coins', 'gear', 'ownedGear', 'baitStock', 'materials', 'stats', 'claimed', 'unlocked', 'muted', 'ambient'];

export function loadGame() {
  try {
    const save = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    return Object.fromEntries(fields.filter(field => save[field] != null).map(field => [field, save[field]]));
  } catch {
    return {};
  }
}

export function saveGame(game) {
  try {
    const save = Object.fromEntries(fields.map(field => [field, game[field]]));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Storage may be unavailable in a private session or when opened from disk.
  }
}
