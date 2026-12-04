// Keyboard and mouse input: held keys as a thrust vector, single-press
// actions (scan, land, start, restart, mute), and mouse position with clicks.

/** Fresh input state, attached to the window by attachInput. */
export function createInput() {
  return {
    keys: new Set(),
    pressed: new Set(),
    mouseX: 0,
    mouseY: 0,
    clicked: false,
    clickX: 0,
    clickY: 0,
  };
}

const KEY_ALIASES = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  KeyE: 'scan',
  Space: 'land',
  KeyL: 'land',
  Enter: 'start',
  KeyR: 'restart',
  KeyM: 'mute',
};

/** Listen on the window; call once at boot. */
export function attachInput(input, canvas) {
  window.addEventListener('keydown', (event) => {
    const action = KEY_ALIASES[event.code];
    if (!action) return;
    if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
    if (!event.repeat) {
      input.keys.add(action);
      input.pressed.add(action);
    }
  });
  window.addEventListener('keyup', (event) => {
    const action = KEY_ALIASES[event.code];
    if (action) input.keys.delete(action);
  });
  window.addEventListener('blur', () => input.keys.clear());
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.clicked = true;
    input.clickX = event.clientX - rect.left;
    input.clickY = event.clientY - rect.top;
  });
}

/** The thrust direction from the held movement keys, or zero. */
export function thrustVector(input) {
  return {
    x: (input.keys.has('right') ? 1 : 0) - (input.keys.has('left') ? 1 : 0),
    y: (input.keys.has('down') ? 1 : 0) - (input.keys.has('up') ? 1 : 0),
  };
}

/** True once for a key pressed since the last frame; clears on read. */
export function wasPressed(input, action) {
  const pressed = input.pressed.has(action);
  if (pressed) input.pressed.delete(action);
  return pressed;
}

/** True once for a mouse click since the last frame; clears on read. */
export function takeClick(input) {
  if (!input.clicked) return null;
  input.clicked = false;
  return { x: input.clickX, y: input.clickY };
}

/** Clear single-press state at the end of a frame. */
export function endFrameInput(input) {
  input.pressed.clear();
}
