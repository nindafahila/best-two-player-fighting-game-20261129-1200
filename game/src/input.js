'use strict';
/* Ember Clash — keyboard + mouse input.
   P1: A/D move, W jump, S guard/crouch, F jab, G heavy, H special.
   P2: arrows move/jump/guard, Comma jab, Period heavy, Slash special.
   Enter/Space confirm, P pause, M mute. Mouse clicks on registered buttons. */

const ECInput = {
  keys: Object.create(null),
  pressed: Object.create(null),
  mouse: { x: 0, y: 0, clicked: false, down: false },
  buttons: [],
  _attached: false,

  attach(canvas) {
    if (this._attached || typeof window === 'undefined') return;
    this._attached = true;
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys[e.code] = true;
      this.pressed[e.code] = true;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    window.addEventListener('blur', () => { this.keys = Object.create(null); });
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
    });
    canvas.addEventListener('mousedown', (e) => {
      this.mouse.down = true;
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
      this.mouse.clicked = true;
    });
    window.addEventListener('mouseup', () => { this.mouse.down = false; });
  },

  registerButton(id, x, y, w, h, onClick) {
    this.buttons.push({ id, x, y, w, h, onClick });
  },

  clearButtons() { this.buttons.length = 0; },

  // Run once per frame after the game has read input: fires clicked buttons.
  pumpButtons() {
    if (!this.mouse.clicked) return;
    this.mouse.clicked = false;
    for (const b of this.buttons) {
      if (this.mouse.x >= b.x && this.mouse.x <= b.x + b.w &&
          this.mouse.y >= b.y && this.mouse.y <= b.y + b.h) {
        b.onClick();
        return;
      }
    }
  },

  endFrame() {
    this.pressed = Object.create(null);
  },

  // Logical pad for one player: {left,right,jump,guard,jab,heavy,special} (edge-triggered attacks).
  pad(player) {
    const k = this.keys;
    const p = this.pressed;
    if (player === 1) {
      return {
        left: !!k.KeyA, right: !!k.KeyD, jump: !!p.KeyW, guard: !!k.KeyS,
        jab: !!p.KeyF, heavy: !!p.KeyG, special: !!p.KeyH,
      };
    }
    return {
      left: !!k.ArrowLeft, right: !!k.ArrowRight, jump: !!p.ArrowUp, guard: !!k.ArrowDown,
      jab: !!p.Comma, heavy: !!p.Period, special: !!p.Slash,
    };
  },

  confirmPressed() { return !!(this.pressed.Enter || this.pressed.Space); },
  pausePressed() { return !!this.pressed.KeyP; },
  mutePressed() { return !!this.pressed.KeyM; },
};
