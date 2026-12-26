export const FIRE_ANGLE_DEG = 32;

/**
 * Computes active Gun.Smoke firing lane angles in degrees (0 = straight up, -32 = left, +32 = right).
 * Supports single-direction and simultaneous chord firing when multiple lanes are pressed.
 */
export function computeFiringLanes({ left, up, right }) {
  const lanes = [];
  if (left) lanes.push(-FIRE_ANGLE_DEG);
  if (up) lanes.push(0);
  if (right) lanes.push(FIRE_ANGLE_DEG);
  return lanes;
}

export class InputController {
  constructor(canvas = null) {
    this.canvas = canvas;
    this.keys = new Set();
    this.justPressed = new Set();
    this.virtualMove = { x: 0, y: 0 };
    this.virtualFire = { left: false, up: false, right: false };
    this.mouseFire = { down: false, lane: "up", rightJustDown: false };
    this.pointer = { x: 240, y: 200 };

    if (typeof window !== "undefined") {
      this._bindEvents();
    }
  }

  _bindEvents() {
    window.addEventListener("keydown", (e) => {
      const code = e.code;
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) {
        const tag = document.activeElement?.tagName;
        if (tag !== "INPUT" && tag !== "TEXTAREA") {
          e.preventDefault();
        }
      }
      if (!this.keys.has(code)) {
        this.justPressed.add(code);
      }
      this.keys.add(code);
    });

    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener("blur", () => this.clear());

    if (this.canvas) {
      const updatePointer = (clientX, clientY) => {
        const rect = this.canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        this.pointer.x = ((clientX - rect.left) / rect.width) * this.canvas.width;
        this.pointer.y = ((clientY - rect.top) / rect.height) * this.canvas.height;
      };

      this.canvas.addEventListener("mousemove", (e) => updatePointer(e.clientX, e.clientY));
      this.canvas.addEventListener("mousedown", (e) => {
        updatePointer(e.clientX, e.clientY);
        if (e.button === 0) {
          this.mouseFire.down = true;
        } else if (e.button === 2) {
          this.mouseFire.rightJustDown = true;
        }
      });
      window.addEventListener("mouseup", (e) => {
        if (e.button === 0) this.mouseFire.down = false;
      });
      this.canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    }
  }

  clear(){this.keys.clear();this.justPressed.clear();this.virtualMove={x:0,y:0};this.virtualFire={left:false,up:false,right:false};this.mouseFire.down=false;this.mouseFire.rightJustDown=false;}

  setVirtualMove(x, y) {
    this.virtualMove.x = x;
    this.virtualMove.y = y;
  }

  setVirtualFire(lane, active) {
    if (lane in this.virtualFire) {
      this.virtualFire[lane] = active;
    }
  }

  triggerAction(code) {
    this.justPressed.add(code);
  }

  isDown(code) {
    return this.keys.has(code);
  }

  consumePress(code) {
    if (this.justPressed.has(code)) {
      this.justPressed.delete(code);
      return true;
    }
    return false;
  }

  endFrame() {
    this.justPressed.clear();
    this.mouseFire.rightJustDown = false;
  }

  getMoveVector() {
    let mx = this.virtualMove.x;
    let my = this.virtualMove.y;
    if (this.isDown("KeyA") || this.isDown("ArrowLeft")) mx -= 1;
    if (this.isDown("KeyD") || this.isDown("ArrowRight")) mx += 1;
    if (this.isDown("KeyW") || this.isDown("ArrowUp")) my -= 1;
    if (this.isDown("KeyS") || this.isDown("ArrowDown")) my += 1;

    // Gamepad support
    if (typeof navigator !== "undefined" && navigator.getGamepads) {
      const gp = navigator.getGamepads()[0];
      if (gp) {
        if (Math.abs(gp.axes[0]) > 0.25) mx += gp.axes[0];
        if (Math.abs(gp.axes[1]) > 0.25) my += gp.axes[1];
      }
    }

    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }
    return { x: mx, y: my };
  }

  getFireLanes(playerScreenX = 240, playerScreenY = 500) {
    let left = this.isDown("KeyJ") || this.isDown("KeyZ") || this.virtualFire.left;
    let up = this.isDown("KeyK") || this.isDown("KeyX") || this.virtualFire.up;
    let right = this.isDown("KeyL") || this.isDown("KeyC") || this.virtualFire.right;

    if (this.mouseFire.down) {
      const dx = this.pointer.x - playerScreenX;
      const dy = Math.min(-40, this.pointer.y - playerScreenY);
      const angleDeg = (Math.atan2(dx, -dy) * 180) / Math.PI;
      if (angleDeg < -16) left = true;
      else if (angleDeg > 16) right = true;
      else up = true;
    }

    if (typeof navigator !== "undefined" && navigator.getGamepads) {
      const gp = navigator.getGamepads()[0];
      if (gp) {
        if (gp.buttons[2]?.pressed) left = true;
        if (gp.buttons[3]?.pressed) up = true;
        if (gp.buttons[1]?.pressed) right = true;
      }
    }

    return {
      left,
      up,
      right,
      angles: computeFiringLanes({ left, up, right }),
    };
  }
}
