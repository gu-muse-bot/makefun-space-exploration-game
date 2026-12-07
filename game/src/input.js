// Keyboard and pointer input. Held keys give a thrust direction and a held scan; one-shot
// presses (launch/confirm, pause, land) are queued as bit flags and taken once by the loop,
// so a press between two frames is never lost and never counted twice. Mouse: click steers
// the ship toward the point (a thrust direction), double-click scans.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_LAND = 4;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const SCAN_KEYS = new Set(['KeyF', 'ShiftLeft', 'ShiftRight']);
const CONFIRM = new Set(['Enter']);
const LAND = new Set(['KeyE', 'Space']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(canvas) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let scan = false;
  let actions = 0;
  // Where the pointer last pointed, for click-to-steer; null when the mouse is idle.
  let pointer = null;

  function press(event, set) {
    if (set.has(event.code)) return true;
    return false;
  }

  window.addEventListener('keydown', (event) => {
    if (press(event, UP)) up = true;
    else if (press(event, DOWN)) down = true;
    else if (press(event, LEFT)) left = true;
    else if (press(event, RIGHT)) right = true;
    else if (press(event, SCAN_KEYS)) scan = true;
    else if (press(event, CONFIRM)) { if (!event.repeat) actions |= ACTION_CONFIRM; }
    else if (press(event, LAND)) { if (!event.repeat) actions |= ACTION_LAND; }
    else if (press(event, PAUSE)) { if (!event.repeat) actions |= ACTION_PAUSE; }
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (press(event, UP)) up = false;
    else if (press(event, DOWN)) down = false;
    else if (press(event, LEFT)) left = false;
    else if (press(event, RIGHT)) right = false;
    else if (press(event, SCAN_KEYS)) scan = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    up = false; down = false; left = false; right = false; scan = false; pointer = null;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top, at: performance.now() };
    actions |= ACTION_CONFIRM;
  });
  canvas.addEventListener('pointerup', () => {
    pointer = null;
  });

  return {
    /** Thrust direction this frame, -1..1 on each axis (keyboard, or toward the pointer). */
    thrust(shipX, shipY, scale) {
      let tx = (right ? 1 : 0) - (left ? 1 : 0);
      let ty = (down ? 1 : 0) - (up ? 1 : 0);
      if (tx === 0 && ty === 0 && pointer) {
        const dx = pointer.x / scale - shipX;
        const dy = pointer.y / scale - shipY;
        const length = Math.hypot(dx, dy);
        if (length > 24) {
          tx = dx / length;
          ty = dy / length;
        }
      }
      return { tx, ty };
    },
    scanHeld() {
      return scan;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
