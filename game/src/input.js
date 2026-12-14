// Keyboard and mouse turns. Shift+move shoves; bump attacks.
const DIRS = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  y: [-1, -1], u: [1, -1],
};

export function bindInput(run, redraw, restart) {
  window.addEventListener('keydown', (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (key === 'N' || (key === 'n' && event.shiftKey)) { restart(); return; }
    let action = null;
    if (DIRS[event.key] || DIRS[key]) {
      const [dx, dy] = DIRS[event.key] || DIRS[key];
      action = { dx, dy, shove: event.shiftKey };
    } else if (key === 'f') action = { throwStone: true };
    else if (key === 'b' && !event.shiftKey) action = { brace: true };
    else if (key === 'r') action = { ring: true };
    else if (key === '.' || key === ' ') action = { wait: true };
    if (action) {
      event.preventDefault();
      redraw(action);
    }
  });
}
