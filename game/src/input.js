import { FIELD } from './config.js';

const keys = new Set([
  'Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyQ', 'KeyE', 'KeyJ', 'KeyH',
  'KeyM', 'KeyA', 'KeyB', 'KeyC', 'KeyF', 'Enter', 'Tab', 'Escape', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6',
]);

export function createInput(canvas, onGesture) {
  const held = new Set();
  let pointer = null;
  let position = { x: FIELD.width * .63, y: FIELD.height * .5 };
  let actions = [];
  let moved = false;

  function getPosition(event) {
    const bounds = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - bounds.left) / bounds.width * FIELD.width,
      y: (event.clientY - bounds.top) / bounds.height * FIELD.height,
    };
  }

  window.addEventListener('keydown', event => {
    if (!keys.has(event.code) || event.metaKey || event.ctrlKey || event.altKey) return;
    event.preventDefault();
    if (event.code === 'Tab' && event.shiftKey) return;
    if (held.has(event.code)) return;
    held.add(event.code);
    onGesture();
    actions.push({ type: 'down', code: event.code });
  });
  window.addEventListener('keyup', event => {
    if ((event.code === 'Tab' || event.code === 'Space') && !event.metaKey && !event.ctrlKey && !event.altKey) event.preventDefault();
    if (held.delete(event.code)) actions.push({ type: 'up', code: event.code });
  });
  window.addEventListener('blur', () => {
    for (const code of held) actions.push({ type: 'cancel', code });
    held.clear();
    pointer = null;
  });
  canvas.addEventListener('pointermove', event => {
    position = getPosition(event);
    moved = true;
  });
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || pointer !== null) return;
    event.preventDefault();
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(event.pointerId);
    onGesture();
    position = getPosition(event);
    moved = true;
    pointer = event.pointerId;
    held.add('Pointer');
    actions.push({ type: 'down', code: 'Pointer', ...position });
  });
  function endPointer(event, type) {
    if (event.pointerId !== pointer) return;
    pointer = null;
    held.delete('Pointer');
    actions.push({ type, code: 'Pointer', ...getPosition(event) });
  }
  canvas.addEventListener('pointerup', event => endPointer(event, 'up'));
  canvas.addEventListener('pointercancel', event => endPointer(event, 'cancel'));

  return {
    holding: code => held.has(code),
    aim: () => {
      if (!moved) return null;
      moved = false;
      return position;
    },
    drain: () => {
      const queue = actions;
      actions = [];
      return queue;
    },
  };
}
