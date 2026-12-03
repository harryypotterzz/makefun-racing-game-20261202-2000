// Input: keyboard driving plus mouse clicks on the menu buttons.
// Arrow keys / WASD to drive, Space to handbrake-drift, R to reset to the road,
// P to pause, M to mute. The game reads this state once per frame.

export function makeInput() {
  return {
    keys: new Set(),
    // Mouse click position, consumed by the menu screens (main.js reads + clears).
    click: null,
    muted: false,
  };
}

export function attachInput(input, element) {
  const down = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
      e.preventDefault();
    }
    input.keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  };
  const up = (e) => {
    input.keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', () => input.keys.clear());
  element.addEventListener('mousedown', (e) => {
    const rect = element.getBoundingClientRect();
    input.click = {
      x: (e.clientX - rect.left) * (element.width / rect.width),
      y: (e.clientY - rect.top) * (element.height / rect.height),
    };
  });
}

export function isDown(input, ...names) {
  return names.some((n) => input.keys.has(n));
}

// Driving controls for the player car this frame.
export function drivingInput(input) {
  const up = isDown(input, 'ArrowUp', 'w');
  const down = isDown(input, 'ArrowDown', 's');
  const left = isDown(input, 'ArrowLeft', 'a');
  const right = isDown(input, 'ArrowRight', 'd');
  return {
    throttle: up ? 1 : 0,
    brake: down ? 1 : 0,
    steer: (left ? -1 : 0) + (right ? 1 : 0),
    handbrake: isDown(input, ' '),
  };
}

// One-shot key presses: true once per physical press (main.js clears after reading).
export function pressed(input, name) {
  if (input.keys.has(name)) {
    input.keys.delete(name);
    return true;
  }
  return false;
}
