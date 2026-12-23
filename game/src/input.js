// Keyboard and mouse input. Held keys steer; one-shot presses (item, pause,
// restart, start) are queued so a tap between frames is never lost.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set();
    this.mouseSteer = 0;
    this.mouseDown = false;
    addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (!e.repeat) this.pressed.add(k);
      this.keys.add(k);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    addEventListener('blur', () => { this.keys.clear(); this.mouseDown = false; this.mouseSteer = 0; });
    canvas.addEventListener('pointerdown', (e) => {
      this.mouseDown = true;
      this.pressed.add('click');
      this.updateMouseSteer(e, canvas);
    });
    canvas.addEventListener('pointermove', (e) => { if (this.mouseDown) this.updateMouseSteer(e, canvas); });
    addEventListener('pointerup', () => { this.mouseDown = false; this.mouseSteer = 0; });
  }

  updateMouseSteer(e, canvas) {
    const r = canvas.getBoundingClientRect();
    const rel = ((e.clientX - r.left) / r.width) * 2 - 1; // -1 left edge … 1 right edge
    this.mouseSteer = Math.max(-1, Math.min(1, rel * 1.6));
  }

  held(...names) { return names.some((n) => this.keys.has(n)); }

  /** Take a one-shot press, consuming it. */
  take(...names) {
    for (const n of names) if (this.pressed.delete(n)) return true;
    return false;
  }

  clearPressed() { this.pressed.clear(); }

  /** The player's driving control for this step. Mouse held = accelerate + steer to pointer. */
  drivingControl() {
    let steer = 0;
    if (this.held('arrowleft', 'a')) steer -= 1;
    if (this.held('arrowright', 'd')) steer += 1;
    if (this.mouseDown && steer === 0) steer = this.mouseSteer;
    return {
      throttle: this.held('arrowup', 'w') || this.mouseDown ? 1 : 0,
      brake: this.held('arrowdown', 's') ? 1 : 0,
      steer,
      drift: this.held('shift', 'x'),
    };
  }
}
