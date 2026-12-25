import { C, stages, weapons, foes, goods } from './config.js';
const { sin, cos, atan2, abs, min, max } = Math;
const dt = C.step;
const pool = (size) => Array.from({ length: size }, (_, id) => ({ id, on: false }));
const alloc = (list) => {
  for (let i = 0; i < list.length; i++)
    if (!list[i].on) {
      list[i].on = true;
      return list[i];
    }
};
const wipe = (list) => {
  for (let i = 0; i < list.length; i++) list[i].on = false;
};
const clamp = (v, a, b) => min(b, max(a, v));
const near = (a, b, r) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 < r * r;
const live = (s) => s === 'play' || s === 'boss';
export class Campaign {
  constructor(audio, save, notify) {
    this.audio = audio;
    this.save = save;
    this.notify = notify;
    this.units = pool(C.enemyCap);
    this.rounds = pool(C.roundCap);
    this.effects = pool(C.particleCap);
    this.drops = pool(C.dropCap);
    this.cool = new Float32Array(3);
    this.state = 'home';
  }
  get active() {
    return live(this.state);
  }
  get stage() {
    return stages[this.run.stage];
  }
  get maxHP() {
    return C.hp + this.run.up.heart;
  }
  mode(s) {
    this.state = s;
    this.notify(s);
  }
  start(resume = false) {
    const up = {};
    for (const [key] of goods) up[key] = 0;
    this.run = resume
      ? structuredClone(this.save.checkpoint)
      : {
          stage: 0,
          score: 0,
          gold: 0,
          hp: C.hp,
          lives: C.lives,
          weapon: 0,
          charge: 50,
          armor: 0,
          used: false,
          up,
        };
    this.begin();
  }
  begin() {
    const r = this.run;
    this.save.setCheckpoint(structuredClone(r));
    this.save.flush();
    wipe(this.units);
    wipe(this.rounds);
    wipe(this.effects);
    wipe(this.drops);
    this.p = {
      x: 270,
      y: C.startY,
      inv: C.grace,
      hit: 0,
      walk: 0,
      moving: false,
      pose: 0,
      shoot: 0,
      flash: 0,
      flare: 0,
      muzzle: 0,
    };
    this.initial = r.score;
    this.time =
      this.travel =
      this.wave =
      this.chain =
      this.chainTime =
      this.shake =
      this.fury =
      this.dash =
      this.cloud =
      this.barrage =
      this.ally =
      this.bossHP =
        0;
    this.serial = 0;
    this.cool.fill(0);
    this.coolDash = this.coolSmoke = this.coolGun = 0;
    this.spawn = 0.35;
    this.timer = C.intro;
    this.mode('intro');
  }
  buy(i) {
    const [key, , , , limit] = goods[i],
      r = this.run;
    if (!this.available(i)) return;
    r.gold -= this.price(i);
    if (limit) r.up[key]++;
    if (key === 'heal') r.hp = min(this.maxHP, r.hp + 2);
    if (key === 'heart') r.hp++;
    if (key === 'spin') r.charge = 100;
    if (key === 'boat') r.armor = 3;
    if (key === 'life') r.lives++;
    this.audio.play('gem');
    this.notify('shop');
  }
  price(i) {
    const [key, , , cost] = goods[i];
    return cost + this.run.up[key] * 45;
  }
  available(i) {
    const [key, , , , limit] = goods[i],
      r = this.run;
    if ((limit && r.up[key] >= limit) || this.price(i) > r.gold) return false;
    return !(
      (key === 'heal' && r.hp >= this.maxHP) ||
      (key === 'spin' && r.charge >= 100) ||
      (key === 'boat' && r.armor === 3)
    );
  }
  select(index) {
    if (!this.active) return;
    this.run.weapon = (index + weapons.length) % weapons.length;
    this.audio.play('click', 0.65);
  }
  use(key, input) {
    if (!this.active) return;
    const r = this.run,
      p = this.p;
    if (key === 'spin' && r.charge >= 100 && this.fury <= 0) {
      r.charge = 0;
      this.fury = r.stage >= 5 ? C.superFury : C.fury;
      p.flash = 0.64;
      p.inv = max(p.inv, this.fury);
      this.clearShots();
      this.burst(p, 1);
      this.audio.play('life');
    } else if (key === 'dash' && r.stage >= 1 && this.coolDash <= 0) {
      this.coolDash = C.dash;
      this.dash = 0.16;
      this.dx = input.x;
      this.dy = input.x || input.y ? input.y : -1;
      p.inv = max(p.inv, 0.38);
      this.audio.play('warp', 0.5);
    } else if (key === 'smoke' && r.stage >= 2 && this.coolSmoke <= 0) {
      this.coolSmoke = C.smoke;
      this.cloud = 2.1;
      this.clearShots();
      this.audio.play('warp');
    } else if (key === 'broadside' && r.stage >= 4 && this.coolGun <= 0) {
      this.coolGun = C.broadside;
      this.barrage = 0.8;
      this.salvo = 0;
    }
  }
  clearShots() {
    for (const b of this.rounds) if (b.bad) b.on = false;
  }
  burst(at, scale = 1, kind = 0) {
    this.shake = max(this.shake, scale * C.shake);
    for (let i = 0; i < 1 + Math.ceil(scale * 10); i++) {
      const f = alloc(this.effects);
      if (!f) return;
      const a = Math.random() * 6.283,
        v = 85 + Math.random() * 230;
      f.x = at.x;
      f.y = at.y;
      f.vx = i ? cos(a) * v : 0;
      f.vy = i ? sin(a) * v : -40;
      f.age = 0;
      f.duration = i ? 0.19 + Math.random() * 0.24 : 0.34;
      f.size = i ? 3 + Math.random() * 6 : 90 * scale;
      f.spark = i;
      f.kind = kind;
    }
  }
  drop(at, kind, value = 1) {
    const a = alloc(this.drops);
    if (!a) return;
    a.kind = kind;
    a.x = at.x;
    a.y = at.y;
    a.value = value;
    a.age = 0;
  }
  collect(a) {
    a.on = false;
    const r = this.run;
    if (a.kind === 0) r.gold += a.value;
    if (a.kind === 1) r.charge = min(100, r.charge + C.spinach);
    if (a.kind === 2) r.hp = min(this.maxHP, r.hp + 1);
    if (a.kind === 11) r.armor = 3;
    if (a.kind >= 4 && a.kind <= 8) r.weapon = a.kind - 4;
    if (a.kind === 16) {
      const key = r.up.gull ? 'parrot' : 'gull';
      if (r.up[key]) r.gold += 70;
      else r.up[key] = 1;
    }
    this.audio.play(a.kind === 0 ? 'gem' : 'pickup', 0.45);
  }
  add(type, x, y, chief = false) {
    const u = alloc(this.units);
    if (!u) return;
    const data = chief ? this.stage : foes[type];
    u.type = type;
    u.boss = chief;
    u.origin = u.x = x;
    u.y = y;
    u.phase = 1;
    u.box = !chief && type < 0;
    u.r = chief ? 46 : u.box ? 25 : data.r;
    u.hp = u.max = chief ? data.hp : u.box ? 3 : data.hp;
    u.age = u.flash = u.volley = 0;
    u.wait = chief ? 1.45 : 1 + Math.random() * 0.75;
    u.speed = chief || u.box ? 0 : data.speed;
    u.seed = ++this.serial;
    return u;
  }
  formation() {
    const i = this.wave++,
      pattern = this.stage.waves[i];
    for (let k = 0; k < 5; k++) {
      if (pattern[k] === '.') continue;
      this.add(+pattern[k], 82 + 94 * k, 28 - abs(k - 2) * 22);
    }
    if (i % 3 === 1) {
      const box = -1 - (((i - 1) / 3) % 4);
      this.add(box, i % 2 ? 168 : 372, -135);
    }
    this.spawn = this.stage.period + 1.05;
  }
  showdown() {
    wipe(this.units);
    wipe(this.rounds);
    const id = this.run.stage,
      twins = id === 2;
    this.add(id, twins ? 155 : 270, 5, true);
    if (twins) this.add(id, 385, 5, true);
    this.bossHP = this.bossMax = this.stage.hp * (twins ? 2 : 1);
    this.audio.play('warp');
    this.mode('boss');
  }
  shot(x, y, angle, speed, bad, damage = 1, kind = 0, range = 1200) {
    const b = alloc(this.rounds);
    if (!b) return;
    b.x = x;
    b.y = y;
    b.vx = sin(angle) * speed;
    b.vy = -cos(angle) * speed;
    b.bad = bad;
    b.power = damage;
    b.kind = kind;
    b.range = range;
    b.last = -1;
    b.speed = speed;
    b.bounced = false;
    b.radius = bad ? (kind === 1 ? 12 : 8) : kind === 3 ? 9 : 5;
  }
  fan(u, n, spread, speed, offset = 0, kind = 0) {
    const aim = atan2(this.p.x - u.x, u.y - this.p.y) + offset;
    for (let j = 0; j < n; j++)
      this.shot(u.x, u.y + 16, aim + (j - (n - 1) / 2) * spread, speed, true, 1, kind);
  }
  bossMove(u) {
    const id = u.type,
      t = u.age;
    const low = u.hp < u.max * 0.45;
    if (id === 5 && low && u.phase === 1) {
      u.phase = 2;
      u.wait = 1.1;
      this.burst(u, 1.5);
      this.clearShots();
      this.audio.play('boom');
    }
    const freq = C.bossMotion[id];
    u.x = u.origin + sin(t * freq) * (id === 2 ? 71 : 153);
    u.y = min(205, t * 168) + sin(t * 2) * 24;
    if (id === 4) u.y += max(0, sin(t * 1.7)) ** 6 * 238;
    if (u.wait > 0 || this.cloud > 0) return;
    const turn = u.volley++ % 2 ? 1 : -1;
    switch (id) {
      case 0:
        this.fan(u, low ? 5 : 3, 0.28, 236);
        break;
      case 1:
        this.fan(u, 3, 0.37, 185, turn * 0.15, 1);
        this.fan(u, 1, 0, 310);
        break;
      case 2:
        this.fan(u, 2, 0.22, 315, turn * 0.13);
        break;
      case 3:
        for (let i = 0; i < 11; i++) this.shot(u.x, u.y, (i * 6.283) / 11 + t, 194, true);
        break;
      case 4:
        this.fan(u, 5, 0.33, 247);
        break;
      case 5:
        this.fan(u, 7, 0.26, 222, turn * 0.12);
        if (low) {
          this.fan(u, 2, 0.32, 324, 0, 1);
          if (turn > 0) this.add(6, 80 + Math.random() * 380, 55);
        }
        break;
    }
    u.wait = C.bossDelay[id] * (low ? 0.77 : 1);
    this.audio.play('harpoon', 0.26, 0.72);
  }
  enemy(u) {
    u.age += dt;
    u.wait -= dt;
    u.flash -= dt;
    if (u.boss) {
      this.bossMove(u);
      return;
    }
    if (u.box) {
      u.y += C.scroll * dt;
      return;
    }
    const d = foes[u.type],
      t = u.age,
      p = this.p;
    u.y += u.speed * dt;
    switch (d.move) {
      case 'chase':
        u.x += clamp(p.x - u.x, -78, 78) * dt;
        break;
      case 'zig':
        u.x = u.origin + sin(t * 2.7) * 63;
        break;
      case 'crab':
        u.x = u.origin + sin(t * 4) * 52;
        break;
      case 'bomb':
        u.x = u.origin + sin(t) * 76;
        break;
      case 'shield':
        u.x += clamp(p.x - u.x, -46, 46) * dt;
        break;
      case 'diver':
        u.x = u.origin + sin(t * 2) * 43;
        break;
      case 'fly':
        u.x = u.origin + sin(t * 3) * 108;
        break;
      case 'brute':
        u.x += clamp(p.x - u.x, -95, 95) * dt;
        break;
    }
    u.x = clamp(u.x, 56, 484);
    if (d.delay && u.y > 95 && u.y < p.y - 48 && u.wait <= 0 && this.cloud <= 0) {
      this.fan(
        u,
        u.type === 7 ? 4 : u.type === 1 ? 2 : 1,
        0.26,
        u.type === 5 ? 360 : u.type === 3 ? 168 : 213,
        0,
        u.type === 3 ? 1 : 0,
      );
      u.wait = d.delay;
    }
  }
  hurt() {
    const p = this.p,
      r = this.run;
    if (p.inv > 0 || this.cloud > 0) return;
    this.chain = 0;
    p.hit = 0.26;
    p.inv = C.grace;
    this.burst(p, 0.7);
    this.audio.play('crash');
    if (r.armor > 0) {
      r.armor--;
      return;
    }
    if (--r.hp > 0) return;
    this.audio.play('die');
    this.clearShots();
    if (--r.lives <= 0) {
      this.mode('over');
      return;
    }
    this.revive();
  }
  revive() {
    this.run.hp = this.maxHP;
    this.clearShots();
    this.p.x = 270;
    this.p.y = C.startY;
    this.p.inv = 3;
  }
  reward() {
    this.run.used = true;
    const checkpoint = this.save.checkpoint;
    if (checkpoint) {
      checkpoint.used = true;
      this.save.flush();
    }
    this.run.lives = 1;
    this.revive();
    this.mode(this.bossHP > 0 ? 'boss' : 'play');
  }
  impact(u, b) {
    const r = this.run;
    if (!u.boss && u.type === 4 && b.kind !== 3 && abs(b.vx) < 65 && this.fury <= 0 && u.age < 4) {
      this.audio.play('shield', 0.23);
      this.burst(b, 0.24);
      b.on = false;
      return;
    }
    if (u.boss) this.bossHP = max(0, this.bossHP - min(u.hp, b.power));
    u.hp -= b.power;
    u.flash = 0.085;
    if (b.kind !== 3) b.on = false;
    b.last = u.seed;
    if (u.hp > 0) return;
    u.on = false;
    this.burst(u, u.boss ? 1.8 : u.box ? 0.52 : 0.76);
    this.audio.play('boom', u.boss ? 0.9 : 0.36, 1 + Math.random() * 0.21);
    if (u.box) {
      const kind = u.type === -4 ? 16 : u.type === -3 ? 11 : u.type === -2 ? 2 : 1;
      this.drop(u, kind);
      return;
    }
    this.chain = min(10, this.chain + 1);
    this.chainTime = 2.35;
    r.score += (u.boss ? 2000 : 100 + 25 * u.type) * this.chain;
    this.save.setHiScore(r.score);
    if (this.fury <= 0) r.charge = min(100, r.charge + C.charge);
    if (u.boss) r.gold += 120;
    else this.drop(u, u.seed % 9 === 0 ? 1 : 0, C.coin);
  }
  fire(input) {
    const p = this.p,
      r = this.run,
      w = weapons[r.weapon],
      f = this.fury > 0;
    let any = false,
      mask = 0;
    for (let lane = 0; lane < 3; lane++) {
      this.cool[lane] -= dt;
      if (!(input.mask & (1 << lane))) continue;
      mask |= 1 << lane;
      if (this.cool[lane] > 0) continue;
      any = true;
      const a = (lane - 1) * C.angle;
      for (let i = 0; i < w.count; i++) {
        const angle = a + (i - (w.count - 1) / 2) * (w.spread || 0);
        this.shot(
          p.x + sin(a) * 29,
          p.y - 25,
          angle,
          w.speed,
          false,
          w.damage * (f ? 1.65 : 1),
          r.weapon,
          w.range + r.up.range * C.rangeBoost,
        );
      }
      this.cool[lane] = w.delay * (1 - r.up.rate * C.fireBoost) * (f ? 0.61 : 1);
    }
    if (mask) {
      p.pose = (mask & 5) === 5 ? 11 : mask & 1 ? 8 : mask & 4 ? 10 : 9;
      p.shoot = 0.115;
    }
    if (any) {
      p.muzzle = mask;
      p.flare = 0.055;
    }
    if (any) this.audio.play(r.weapon === 2 ? 'harpoon' : 'pump', 0.35, r.weapon === 3 ? 0.7 : 1.3);
    if (this.ally <= 0 && mask) {
      if (r.up.gull) this.shot(p.x - 44, p.y - 8, -0.08, 635, false, 1.7, 4);
      if (r.up.parrot) this.shot(p.x + 44, p.y - 8, 0.08, 685, false, 2, 4);
      if (r.armor) this.shot(p.x, p.y - 52, 0, 810, false, 3, 3);
      this.ally = C.allyRate;
    }
  }
  round(b) {
    const p = this.p;
    if (!b.bad && b.kind === 4) {
      let target = null,
        best = Infinity;
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (!u.on || u.y > b.y + 15) continue;
        const dist = (u.x - b.x) ** 2 + (u.y - b.y) ** 2;
        if (dist < best) {
          target = u;
          best = dist;
        }
      }
      if (target) {
        const aim = atan2(target.x - b.x, b.y - target.y);
        b.vx += (sin(aim) * b.speed - b.vx) * 0.17;
        b.vy += (-cos(aim) * b.speed - b.vy) * 0.17;
      }
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.range -= b.speed * dt;
    if (!b.bad && this.run.stage >= 3 && !b.bounced && (b.x < 25 || b.x > 515)) {
      b.vx *= -1;
      b.bounced = true;
    }
    if (b.y < 0 || b.y > 785 || b.x < 0 || b.x > 540 || b.range <= 0) {
      b.on = false;
      return;
    }
    if (b.bad) {
      if (near(b, p, C.hitRadius + b.radius)) {
        b.on = false;
        this.hurt();
      }
      return;
    }
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (u.on && u.y > 72 && b.last !== u.seed && near(b, u, b.radius + u.r)) {
        this.impact(u, b);
        break;
      }
    }
  }
  tick(input) {
    if (this.state === 'intro' || this.state === 'won') {
      if ((this.timer -= dt) <= 0) {
        if (this.state === 'intro') this.mode('play');
        else if (this.run.stage === 5) {
          this.save.clearCheckpoint();
          this.save.flush();
          this.mode('victory');
        } else this.mode('shop');
      }
      return;
    }
    if (!this.active) return;
    const p = this.p,
      r = this.run;
    this.time += dt;
    this.fury -= dt;
    this.dash -= dt;
    this.cloud -= dt;
    this.barrage -= dt;
    this.ally -= dt;
    this.coolDash -= dt;
    this.coolSmoke -= dt;
    this.coolGun -= dt;
    p.inv -= dt;
    p.hit -= dt;
    p.shoot -= dt;
    p.flash -= dt;
    p.flare -= dt;
    if ((this.chainTime -= dt) <= 0) this.chain = 0;
    this.shake = max(0, this.shake - dt * 34);
    if (this.state === 'play') {
      this.travel += C.scroll * dt;
      if ((this.spawn -= dt) <= 0) {
        if (this.wave < this.stage.waves.length) this.formation();
        else if (this.spawn < -3.4) this.showdown();
      }
    }
    const dash = this.dash > 0,
      v = (dash ? 1010 : C.speed + C.speedBoost * r.up.speed) * dt;
    p.x = clamp(p.x + v * (dash ? this.dx : input.x), C.left, C.right);
    p.y = clamp(p.y + v * (dash ? this.dy : input.y), C.top, C.bottom);
    p.moving = !!(input.x || input.y);
    p.walk += dt * (p.moving ? 13 : 7);
    this.fire(input);
    if (this.barrage > 0 && (this.salvo -= dt) <= 0) {
      this.salvo = 0.18;
      this.shake = 4;
      for (let i = 0; i < 8; i++) this.shot(55 + i * 62, 737, 0, 980, false, 3.5, 3);
    }
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (!u.on) continue;
      this.enemy(u);
      if (u.y > 800) u.on = false;
      else if (!u.box && near(u, p, u.r + C.hitRadius)) this.hurt();
      if (!this.active) return;
    }
    for (let i = 0; i < this.rounds.length; i++) {
      const b = this.rounds[i];
      if (b.on) this.round(b);
      if (!this.active) return;
      if (this.state === 'boss' && this.bossHP < 0.001) {
        this.bossHP = 0;
        this.timer = C.win;
        this.save.levelDone(r.stage + 1, r.score - this.initial);
        this.audio.play(r.stage === 5 ? 'victory' : 'clear');
        this.mode('won');
        return;
      }
    }
    for (let i = 0; i < this.drops.length; i++) {
      const a = this.drops[i];
      if (!a.on) continue;
      a.age += dt;
      if (near(a, p, C.magnet + C.magnetBoost * r.up.magnet) || (a.age > 2.5 && a.kind === 0)) {
        a.x += (p.x - a.x) * 0.18;
        a.y += (p.y - a.y) * 0.18;
      } else a.y += dt * 104;
      if (near(a, p, 36)) this.collect(a);
      if (a.y > 775) a.on = false;
    }
    for (let i = 0; i < this.effects.length; i++) {
      const f = this.effects[i];
      if (!f.on) continue;
      f.age += dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      if (f.age >= f.duration) f.on = false;
    }
  }
}
