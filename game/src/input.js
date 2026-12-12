// Keyboard + mouse/touch input, translated into game intents.
// WASD/arrows steer; a click or tap sets a destination the lantern-bearer
// pathfinds to; SHIFT dashes; H asks for a hint; P pauses; R restarts.
export function createInput(canvas, view, handlers) {
  const keys = new Set();
  let pointerTile = null;

  const toView = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * view.width,
      y: ((event.clientY - rect.top) / rect.height) * view.height,
    };
  };

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    keys.add(key);
    handlers.onKey(key);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', (event) => {
    const point = toView(event);
    pointerTile = point;
    handlers.onPointer(point);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (event.buttons > 0) handlers.onPointerDrag(toView(event));
  });

  return {
    // Current steering vector from the keyboard, normalised.
    direction() {
      let dx = 0;
      let dy = 0;
      if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
      if (keys.has('d') || keys.has('arrowright')) dx += 1;
      if (keys.has('w') || keys.has('arrowup')) dy -= 1;
      if (keys.has('s') || keys.has('arrowdown')) dy += 1;
      const length = Math.hypot(dx, dy);
      return length === 0 ? { dx: 0, dy: 0 } : { dx: dx / length, dy: dy / length };
    },
    dashHeld() {
      return keys.has('shift') || keys.has(' ');
    },
    lastPointer() {
      return pointerTile;
    },
  };
}
