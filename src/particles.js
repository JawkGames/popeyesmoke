export class ParticleSystem {
  constructor() {
    this.particles = [];
    this.explosions = [];
    this.smokeZones = [];
    this.broadsideStrikes = [];
    this.floaters = [];
    this.footprints = [];
    this.shake = 0;
    this.hitStop = 0;
  }

  clear() {
    this.particles.length = 0;
    this.explosions.length = 0;
    this.smokeZones.length = 0;
    this.broadsideStrikes.length = 0;
    this.floaters.length = 0;
    this.footprints.length = 0;
    this.shake = 0;
    this.hitStop = 0;
  }

  addShake(amount) {
    this.shake = Math.min(14, Math.max(this.shake, amount));
  }

  addHitStop(sec) {
    this.hitStop = Math.max(this.hitStop, sec);
  }

  spawnFootprint(x, y, isWater) {
    this.footprints.push({
      x,
      y,
      isWater,
      life: isWater ? 0.55 : 2.6,
      maxLife: isWater ? 0.55 : 2.6,
      radius: isWater ? 5 : 2.5,
    });
    if (this.footprints.length > 90) this.footprints.shift();
  }

  spawnSplash(x, y, count = 6, color = "#dff8ff") {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const spd = 25 + Math.random() * 55;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 15,
        size: 2 + Math.random() * 2,
        color,
        life: 0.25 + Math.random() * 0.2,
        maxLife: 0.45,
        gravity: 90,
      });
    }
  }

  spawnSplinters(x, y, color = "#b87439", count = 8) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 110;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 40,
        size: 3 + Math.random() * 3,
        color,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
        gravity: 220,
      });
    }
  }

  spawnMuzzleFlash(x, y, color = "#ffe178") {
    for (let i = 0; i < 4; i++) {
      const ang = -Math.PI / 2 + (Math.random() - 0.5) * 1.1;
      const spd = 55 + Math.random() * 70;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 3,
        color,
        life: 0.12,
        maxLife: 0.12,
        gravity: 0,
      });
    }
  }

  spawnPipeSmoke(x, y) {
    this.particles.push({
      x,
      y,
      vx: 10 + Math.random() * 12,
      vy: -24 - Math.random() * 14,
      size: 3 + Math.random() * 2,
      color: "rgba(245, 248, 255, 0.78)",
      life: 0.65,
      maxLife: 0.65,
      gravity: -8,
    });
  }

  spawnExplosion(x, y, scale = 1.1) {
    this.explosions.push({ x, y, scale, timer: 0, duration: 0.36 });
    this.spawnSplinters(x, y, "#f8a532", 7);
    this.addShake(4 * scale);
  }

  spawnSmokeZone(x, y, radius = 96, duration = 4.6) {
    this.smokeZones.push({ x, y, radius, life: duration, maxLife: duration });
  }

  spawnBroadsideStrike(x, y, delay = 0.55) {
    this.broadsideStrikes.push({ x, y, timer: delay, maxDelay: delay, detonated: false });
  }

  spawnFloater(x, y, text, color = "#ffe375") {
    this.floaters.push({ x, y, text, color, life: 1.05, maxLife: 1.05 });
  }

  update(dt) {
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 28);
    if (this.hitStop > 0) this.hitStop = Math.max(0, this.hitStop - dt);

    for (let i = this.footprints.length - 1; i >= 0; i--) {
      const fp = this.footprints[i];
      fp.life -= dt;
      if (fp.isWater) fp.radius += dt * 18;
      if (fp.life <= 0) this.footprints.splice(i, 1);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vy += (p.gravity || 0) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.explosions.length - 1; i >= 0; i--) {
      const ex = this.explosions[i];
      ex.timer += dt;
      if (ex.timer >= ex.duration) this.explosions.splice(i, 1);
    }

    for (let i = this.smokeZones.length - 1; i >= 0; i--) {
      this.smokeZones[i].life -= dt;
      if (this.smokeZones[i].life <= 0) this.smokeZones.splice(i, 1);
    }

    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const fl = this.floaters[i];
      fl.life -= dt;
      fl.y -= 28 * dt;
      if (fl.life <= 0) this.floaters.splice(i, 1);
    }
  }

  renderWorld(ctx, cameraY, atlas) {
    // Footprints & water ripples
    for (const fp of this.footprints) {
      const sy = fp.y - cameraY;
      if (sy < -20 || sy > 660) continue;
      const alpha = Math.max(0, fp.life / fp.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha * 0.45;
      if (fp.isWater) {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(fp.x, sy, fp.radius * 1.3, fp.radius * 0.7, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = "rgba(128, 92, 42, 0.55)";
        ctx.beginPath();
        ctx.ellipse(fp.x, sy, 3.2, 2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Pipe smoke zones
    for (const sz of this.smokeZones) {
      const sy = sz.y - cameraY;
      const ratio = Math.min(1, sz.life / sz.maxLife);
      ctx.save();
      ctx.globalAlpha = 0.45 * ratio;
      ctx.fillStyle = "#e8f0f6";
      ctx.beginPath();
      ctx.arc(sz.x, sy, sz.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#9fb8cb";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.restore();
    }

    // Broadside incoming strike markers
    for (const bs of this.broadsideStrikes) {
      const sy = bs.y - cameraY;
      const t = 1 - Math.max(0, bs.timer / bs.maxDelay);
      ctx.save();
      ctx.strokeStyle = "#e03c28";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(bs.x, sy, 34 * (1.2 - t * 0.4), 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "rgba(224, 60, 40, 0.25)";
      ctx.beginPath();
      ctx.arc(bs.x, sy, 32 * t, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Particles
    for (const p of this.particles) {
      const sy = p.y - cameraY;
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x - p.size / 2), Math.round(sy - p.size / 2), p.size, p.size);
      ctx.restore();
    }

    // Multi-frame pixel explosions
    for (const ex of this.explosions) {
      const sy = ex.y - cameraY;
      const idx = Math.min(3, Math.floor((ex.timer / ex.duration) * 4));
      atlas.drawFrame(ctx, `fx_explosion_${idx}`, ex.x, sy, { scale: ex.scale, anchorY: 0.5 });
    }

    // Floating callouts
    ctx.save();
    ctx.font = "bold 12px 'Chakra Petch', monospace";
    ctx.textAlign = "center";
    for (const fl of this.floaters) {
      const sy = fl.y - cameraY;
      ctx.globalAlpha = Math.min(1, (fl.life / fl.maxLife) * 1.4);
      ctx.fillStyle = "#171324";
      ctx.fillText(fl.text, Math.round(fl.x) + 1, Math.round(sy) + 1);
      ctx.fillStyle = fl.color;
      ctx.fillText(fl.text, Math.round(fl.x), Math.round(sy));
    }
    ctx.restore();
  }
}
