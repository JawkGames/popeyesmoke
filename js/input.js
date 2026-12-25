import { platform } from './platform.js';
export async function fullscreen() {
  if (platform.isNativeApp()) return;
  try {
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      screen.orientation?.unlock?.();
      await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    } else {
      const root = document.documentElement;
      await (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
      await screen.orientation?.lock?.('portrait');
    }
  } catch {}
}
const lanes = { KeyJ: 1, KeyZ: 1, KeyK: 2, KeyX: 2, KeyL: 4, KeyC: 4 };
const actions = {
  KeyP: 'pause',
  Escape: 'pause',
  KeyM: 'sound',
  KeyO: 'full',
  Space: 'spin',
  KeyQ: 'prev',
  KeyE: 'weapon',
  ShiftLeft: 'dash',
  ShiftRight: 'dash',
  KeyF: 'smoke',
  KeyG: 'broadside',
};
export class Controls {
  constructor(action, audio) {
    this.keys = new Set();
    this.fingers = new Map();
    const stick = document.querySelector('#stick'),
      buttons = document.querySelectorAll('[data-fire]');
    const steer = (e) => {
      const rect = stick.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5,
        y = (e.clientY - rect.top) / rect.height - 0.5;
      const dist = Math.hypot(x, y),
        norm = Math.max(0.29, dist);
      this.ax = dist > 0.06 ? x / norm : 0;
      this.ay = dist > 0.06 ? y / norm : 0;
      this.sync();
    };
    this.sync = () => {
      const hold = (a, b) => +(this.keys.has(a) || this.keys.has(b));
      const x = this.ax + hold('ArrowRight', 'KeyD') - hold('ArrowLeft', 'KeyA');
      const y = this.ay + hold('ArrowDown', 'KeyS') - hold('ArrowUp', 'KeyW');
      const f = Math.max(1, Math.hypot(x, y));
      this.x = x / f;
      this.y = y / f;
      stick.firstElementChild.style.transform = 'translate(' + this.x * 46 + 'px,' + this.y * 46 + 'px)';
      let mask = 0;
      for (const code of this.keys) mask |= lanes[code] || 0;
      for (const bit of this.fingers.values()) mask |= bit;
      this.mask = mask;
      for (const b of buttons) b.classList.toggle('down', !!(mask & +b.dataset.fire));
    };
    this.reset();
    window.addEventListener('pointerdown', () => audio.unlock(), true);
    stick.onpointerdown = (e) => {
      this.pointer = e.pointerId;
      stick.setPointerCapture(e.pointerId);
      steer(e);
    };
    stick.onpointermove = (e) => {
      if (this.pointer === e.pointerId) steer(e);
    };
    for (const btn of buttons) {
      btn.onpointerdown = (e) => {
        btn.setPointerCapture(e.pointerId);
        this.fingers.set(e.pointerId, +btn.dataset.fire);
        this.sync();
      };
      btn.onpointermove = (e) => {
        if (!this.fingers.has(e.pointerId)) return;
        const bit = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-fire]')?.dataset.fire;
        if (bit) {
          this.fingers.set(e.pointerId, +bit);
          this.sync();
        }
      };
    }
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
      window.addEventListener(event, (e) => {
        if (this.pointer === e.pointerId) {
          this.pointer = null;
          this.ax = this.ay = 0;
        }
        this.fingers.delete(e.pointerId);
        this.sync();
      });
    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      const k = e.code;
      if (k.startsWith('Arrow') || k === 'Space') e.preventDefault();
      if (e.repeat) return;
      audio.unlock();
      this.keys.add(k);
      this.sync();
      if (actions[k]) action(actions[k]);
      if (/^Digit[1-5]$/.test(k)) action(+k.slice(-1) - 1);
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      this.sync();
    });
    document.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  reset() {
    this.keys.clear();
    this.fingers.clear();
    this.pointer = null;
    this.ax = this.ay = 0;
    this.sync();
  }
}
