// Harbor League — keyboard + mouse input, one clean state object.
// main.js reads this each frame; nothing else touches DOM events.
export function createInput(canvas) {
  const keys = new Set();
  const input = {
    keys,
    moveX: 0,
    moveY: 0,
    passPressed: false,
    shootHeld: false,
    shootReleased: false,
    shootCharge: 0,
    sprintHeld: false,
    switchPressed: false,
    clickX: null,
    clickY: null,
    clickPressed: false,
    anyKeyPressed: false,
  };

  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
  };

  function refreshMove() {
    input.moveX = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
    input.moveY = (keys.has('down') ? 1 : 0) - (keys.has('up') ? 1 : 0);
    const len = Math.hypot(input.moveX, input.moveY);
    if (len > 0) { input.moveX /= len; input.moveY /= len; }
  }

  window.addEventListener('keydown', (event) => {
    input.anyKeyPressed = true;
    const action = KEYMAP[event.code];
    if (action) { keys.add(action); refreshMove(); event.preventDefault(); }
    if (event.code === 'KeyX') input.passPressed = true;
    if (event.code === 'Space') {
      if (!event.repeat) input.shootHeld = true;
      event.preventDefault();
    }
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') input.sprintHeld = true;
    if (event.code === 'Tab' || event.code === 'KeyQ') {
      input.switchPressed = true;
      event.preventDefault();
    }
    if (event.code === 'Enter') input.anyKeyPressed = true;
  });

  window.addEventListener('keyup', (event) => {
    const action = KEYMAP[event.code];
    if (action) { keys.delete(action); refreshMove(); }
    if (event.code === 'Space') {
      input.shootHeld = false;
      input.shootReleased = true;
    }
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') input.sprintHeld = false;
  });

  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.clickX = (event.clientX - rect.left) * (canvas.width / rect.width);
    input.clickY = (event.clientY - rect.top) * (canvas.height / rect.height);
    input.clickPressed = true;
    input.anyKeyPressed = true;
  });

  window.addEventListener('blur', () => {
    keys.clear();
    input.shootHeld = false;
    input.sprintHeld = false;
    refreshMove();
  });

  // Edge-triggered flags are consumed by the loop once per frame.
  input.consumeEdges = function consumeEdges() {
    const edges = {
      pass: input.passPressed,
      shootRelease: input.shootReleased,
      switch: input.switchPressed,
      click: input.clickPressed,
      clickX: input.clickX,
      clickY: input.clickY,
      anyKey: input.anyKeyPressed,
    };
    input.passPressed = false;
    input.shootReleased = false;
    input.switchPressed = false;
    input.clickPressed = false;
    input.clickX = null;
    input.clickY = null;
    input.anyKeyPressed = false;
    return edges;
  };

  return input;
}
