export const FIELD = { width: 1280, height: 720, horizon: 299 };
export const STEP = 1 / 120;
export const PALETTE = {
  ink: '#091321', panel: '#101d2b', edge: '#567074', paper: '#f8ecd2',
  muted: '#bed3d1', gold: '#ffd589', amber: '#ffae73', teal: '#84f2d1',
  red: '#ff8387', violet: '#d4b2ff',
};
export const FONT = {
  title: 'Georgia, serif',
  hud: 'system-ui, sans-serif',
  mono: 'ui-monospace, Consolas, monospace',
};
export const STORAGE_KEY = 'ninth-lantern-sea.save.v1';
export const MATERIALS = ['scale', 'shell', 'star-sand'];
export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export const lerp = (from, to, mix) => from + (to - from) * mix;
