// input.js — keyboard and mouse state for the game. Tracks held keys, the
// mouse position in canvas coordinates, and how long the shoot button has
// been held so a shot can be charged for power.

export class InputState {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.mouseX = 640;
    this.mouseY = 360;
    this.mouseDown = false;
    this.mouseDownAt = 0;
    this.shootHeldSince = null;
    this.shootReleasedPower = null;
    this.consumedClicks = [];
    this._onKeyDown = (event) => this._handleKey(event, true);
    this._onKeyUp = (event) => this._handleKey(event, false);
    this._onMouseMove = (event) => this._handleMouseMove(event);
    this._onMouseDown = (event) => this._handleMouseDown(event);
    this._onMouseUp = (event) => this._handleMouseUp(event);
    this._onContextMenu = (event) => event.preventDefault();
    this._onBlur = () => {
      this.keys.clear();
      this.mouseDown = false;
      this.shootHeldSince = null;
    };
  }

  attach() {
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    this.canvas.addEventListener('mousemove', this._onMouseMove);
    this.canvas.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
    this.canvas.addEventListener('contextmenu', this._onContextMenu);
  }

  _handleKey(event, down) {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
      event.preventDefault();
    }
    if (down) this.keys.add(key);
    else this.keys.delete(key);
    if (down && key === ' ') this.shootHeldSince = performance.now();
    if (!down && key === ' ') this._finishShootCharge();
  }

  _handleMouseMove(event) {
    const rect = this.canvas.getBoundingClientRect();
    this.mouseX = ((event.clientX - rect.left) / rect.width) * this.canvas.width;
    this.mouseY = ((event.clientY - rect.top) / rect.height) * this.canvas.height;
  }

  _handleMouseDown(event) {
    this._handleMouseMove(event);
    this.mouseDown = true;
    this.mouseDownAt = performance.now();
    if (event.button === 0) this.consumedClicks.push({ x: this.mouseX, y: this.mouseY, at: this.mouseDownAt });
    if (event.button === 2) this.shootHeldSince = performance.now();
  }

  _handleMouseUp(event) {
    if (event.button === 0) this.mouseDown = false;
    if (event.button === 2) this._finishShootCharge();
  }

  _finishShootCharge() {
    if (this.shootHeldSince === null) return;
    const heldSeconds = (performance.now() - this.shootHeldSince) / 1000;
    this.shootHeldSince = null;
    // 0.15s tap is a weak shot, 0.9s hold is full power.
    this.shootReleasedPower = Math.min(1, Math.max(0.12, heldSeconds / 0.9));
  }

  takeShootPower() {
    const power = this.shootReleasedPower;
    this.shootReleasedPower = null;
    return power;
  }

  takeClicks() {
    const clicks = this.consumedClicks;
    this.consumedClicks = [];
    return clicks;
  }

  // Movement vector from WASD or arrow keys, normalised.
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) x += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) y -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.hypot(x, y);
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  get sprinting() {
    return this.keys.has('shift');
  }

  get tacklePressed() {
    return this.keys.has('x') || this.keys.has('c');
  }
}
