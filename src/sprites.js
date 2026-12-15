export class SpriteAtlas {
  constructor() {
    this.image = null;
    this.data = null;
    this.ready = false;
    this._flashCanvas = document.createElement("canvas");
    this._flashCanvas.width = 96;
    this._flashCanvas.height = 96;
    this._flashCtx = this._flashCanvas.getContext("2d");
  }

  async load() {
    const [atlasRes, img] = await Promise.all([
      fetch("./assets/spritesheet.json").then((r) => {
        if (!r.ok) throw new Error(`Failed to load spritesheet.json: ${r.status}`);
        return r.json();
      }),
      new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error("Failed to load assets/spritesheet.png"));
        image.src = "./assets/spritesheet.png";
      }),
    ]);
    this.data = atlasRes;
    this.image = img;
    this.ready = true;
    return this;
  }

  getFrame(name) {
    return this.data?.frames?.[name] || null;
  }

  getAnimationFrame(animName, timeSec) {
    const anim = this.data?.animations?.[animName];
    if (!anim || !anim.frames?.length) return animName;
    const idx = Math.floor(timeSec * (anim.fps || 6)) % anim.frames.length;
    return anim.frames[idx];
  }

  drawFrame(ctx, frameName, x, y, opts = {}) {
    if (!this.ready) return;
    const f = this.getFrame(frameName);
    if (!f) return;

    const scale = opts.scale ?? 1;
    const flipX = Boolean(opts.flipX);
    const alpha = opts.alpha ?? 1;
    const rotation = opts.rotation ?? 0;
    const flash = Boolean(opts.flash);
    const anchorX = opts.anchorX ?? f.anchorX ?? 0.5;
    const anchorY = opts.anchorY ?? f.anchorY ?? 0.5;

    const drawW = f.w * scale;
    const drawH = f.h * scale;
    const ox = -drawW * anchorX;
    const oy = -drawH * anchorY;

    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(Math.round(x), Math.round(y));
    if (rotation) ctx.rotate(rotation);
    if (flipX) ctx.scale(-1, 1);

    if (flash) {
      const fc = this._flashCtx;
      if (this._flashCanvas.width < f.w || this._flashCanvas.height < f.h) {
        this._flashCanvas.width = Math.max(96, f.w);
        this._flashCanvas.height = Math.max(96, f.h);
      }
      fc.globalCompositeOperation = "source-over";
      fc.clearRect(0, 0, f.w, f.h);
      fc.drawImage(this.image, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h);
      fc.globalCompositeOperation = "source-atop";
      fc.fillStyle = "rgba(255, 255, 255, 0.9)";
      fc.fillRect(0, 0, f.w, f.h);
      fc.globalCompositeOperation = "source-over";
      ctx.drawImage(this._flashCanvas, 0, 0, f.w, f.h, ox, oy, drawW, drawH);
    } else {
      ctx.drawImage(this.image, f.x, f.y, f.w, f.h, ox, oy, drawW, drawH);
    }
    ctx.restore();
  }
}
