// Keyboard + touch input. The game reads a plain state object each frame;
// edge-triggered actions (interact, map, shop) queue into `pressed`.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set();
    this.joy = { active: false, dx: 0, dy: 0, id: null, ox: 0, oy: 0 };
    this.touchButtons = { sprint: false };
    this.mouse = { x: 0, y: 0, down: false };

    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (!e.repeat) this.pressed.add(k);
      this.keys.add(k);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => { this.keys.clear(); this.joy.active = false; });

    canvas.addEventListener('pointermove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - r.left;
      this.mouse.y = e.clientY - r.top;
      if (this.joy.active && e.pointerId === this.joy.id) {
        const dx = this.mouse.x - this.joy.ox;
        const dy = this.mouse.y - this.joy.oy;
        const len = Math.hypot(dx, dy) || 1;
        const mag = Math.min(1, len / 55);
        this.joy.dx = (dx / len) * mag;
        this.joy.dy = (dy / len) * mag;
      }
    });
    canvas.addEventListener('pointerdown', (e) => {
      this.mouse.down = true;
      this.pressed.add('pointer');
      const r = canvas.getBoundingClientRect();
      const x = e.clientX - r.left; const y = e.clientY - r.top;
      // Left half of a touch screen is the virtual joystick.
      if (e.pointerType === 'touch' && x < r.width * 0.55) {
        this.joy.active = true; this.joy.id = e.pointerId;
        this.joy.ox = x; this.joy.oy = y; this.joy.dx = 0; this.joy.dy = 0;
      }
    });
    const release = (e) => {
      this.mouse.down = false;
      if (this.joy.id === e.pointerId) { this.joy.active = false; this.joy.dx = 0; this.joy.dy = 0; }
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
  }

  // Movement vector in [-1, 1] from WASD/arrows or the touch joystick.
  axis() {
    let x = 0; let y = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) x += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) y -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) y += 1;
    if (this.joy.active) { x += this.joy.dx; y += this.joy.dy; }
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    return { x, y };
  }

  get sprint() {
    return this.keys.has('shift') || this.touchButtons.sprint;
  }

  wasPressed(key) {
    if (this.pressed.has(key)) { this.pressed.delete(key); return true; }
    return false;
  }

  endFrame() { this.pressed.clear(); }
}
