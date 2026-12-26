export class SpriteAtlas {
  constructor() {
    this.image = null;
    this.data = null;
    this.ready = false;
    this._outfitCache=new Map();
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

  outfitFrame(name,variant,colors){
    if(!variant||!colors||!name.startsWith('popeye_'))return null;
    const key=variant+':'+name;if(this._outfitCache.has(key))return this._outfitCache.get(key);
    const f=this.getFrame(name);if(!f)return null;
    const canvas=document.createElement('canvas');canvas.width=f.w;canvas.height=f.h;
    const context=canvas.getContext('2d',{willReadFrequently:true});context.imageSmoothingEnabled=false;
    context.drawImage(this.image,f.x,f.y,f.w,f.h,0,0,f.w,f.h);
    const data=context.getImageData(0,0,f.w,f.h);
    const src=[[28,49,98],[46,78,146],[18,31,66],[42,94,158],[27,62,112]];
    for(let y=0;y<f.h;y++)for(let x=0;x<f.w;x++){
      // Only uniform torso / pants. Keep face, white cap, original anchor tattoos & outlined limbs.
      if(y<f.h*.34||x<f.w*.27||x>f.w*.76)continue;
      const i=(y*f.w+x)*4;
      if(data.data[i+3]===0)continue;
      const k=src.findIndex(rgb=>rgb[0]===data.data[i]&&rgb[1]===data.data[i+1]&&rgb[2]===data.data[i+2]);
      if(k>=0){const dst=colors[k];data.data[i]=dst[0];data.data[i+1]=dst[1];data.data[i+2]=dst[2]}
    }
    context.putImageData(data,0,0);
    this._outfitCache.set(key,canvas);return canvas;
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
      const dressed=this.outfitFrame(frameName,opts.outfit,opts.colors);
      if(dressed)ctx.drawImage(dressed,0,0,f.w,f.h,ox,oy,drawW,drawH);
      else ctx.drawImage(this.image,f.x,f.y,f.w,f.h,ox,oy,drawW,drawH);
    }
    ctx.restore();
  }
}
