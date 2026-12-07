// CUP FINAL — input.js
// Keyboard and mouse, read once a frame. WASD or arrows steer, Space shoots,
// X passes, Shift sprints, P pauses, M mutes, Enter starts, R restarts, Q
// switches to the teammate nearest the ball. A click shoots toward the point.

const MOVE_KEYS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

const state = {
  keys: new Set(),
  pressed: new Set(),
  mouse: { x: 0, y: 0, moved: false, clicked: false, down: false },
};

export function attachInput(canvas, onFirstGesture) {
  let gestured = false;
  const gesture = () => {
    if (!gestured) {
      gestured = true;
      onFirstGesture();
    }
  };
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) state.pressed.add(e.code);
    state.keys.add(e.code);
    gesture();
  });
  window.addEventListener('keyup', (e) => state.keys.delete(e.code));
  window.addEventListener('blur', () => state.keys.clear());
  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    state.mouse.x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    state.mouse.y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    state.mouse.moved = true;
  });
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    state.mouse.x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    state.mouse.y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    state.mouse.moved = true;
    state.mouse.down = true;
    state.mouse.clicked = true;
    gesture();
  });
  window.addEventListener('pointerup', () => { state.mouse.down = false; });
}

/** The steering vector for this frame, normalised. */
export function steerVector() {
  let x = 0;
  let y = 0;
  for (const code of state.keys) {
    const d = MOVE_KEYS[code];
    if (d) {
      x += d[0];
      y += d[1];
    }
  }
  const len = Math.hypot(x, y);
  return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
}

export function keyDown(code) {
  return state.keys.has(code);
}

export function shootHeld() {
  return state.keys.has('Space') || state.mouse.down;
}

export function shootPressed() {
  return state.pressed.has('Space') || state.mouse.clicked;
}

export function passPressed() {
  return state.pressed.has('KeyX');
}

export function sprintHeld() {
  return state.keys.has('ShiftLeft') || state.keys.has('ShiftRight');
}

export function wasKeyPressed(code) {
  return state.pressed.has(code);
}

export function mousePos() {
  return { x: state.mouse.x, y: state.mouse.y, moved: state.mouse.moved };
}

/** Clear the just-pressed set at the end of each frame. */
export function endFrameInput() {
  state.pressed.clear();
  state.mouse.clicked = false;
}
