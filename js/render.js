import { C, foes, stages } from './config.js';
const sizes = { sailor: 4, chiefs: 3, coast: 4, loot: 4, raiders: 4 };
const chains = Array.from({ length: 11 }, (_, n) => '×' + n);
const paints = ['#ffd239', '#ff9940', '#60f1fb', '#edeeff', '#79ff9d'];
function disk(c, x, y, r, color) {
  c.beginPath();
  c.arc(x, y, r, 0, 6.284);
  c.fillStyle = color;
  c.fill();
}
function surface(w, h) {
  const a = document.createElement('canvas');
  a.width = w;
  a.height = h;
  return a;
}
export class Atlas {
  constructor() {
    this.images = {};
  }
  async load(progress) {
    let ready = 0;
    const names = Object.keys(sizes);
    await Promise.all(
      names.map(async (name) => {
        const img = new Image();
        img.src = './assets/sprites/' + name + '.png';
        await img.decode();
        this.images[name] = img;
        const flash = surface(img.width, img.height),
          c = flash.getContext('2d');
        c.drawImage(img, 0, 0);
        c.globalCompositeOperation = 'source-atop';
        c.fillStyle = '#fffcecce';
        c.fillRect(0, 0, img.width, img.height);
        this.images[name + 'Hit'] = flash;
        progress(++ready / names.length);
      }),
    );
  }
  draw(c, name, i, x, y, size, hit = false) {
    const img = this.images[hit ? name + 'Hit' : name],
      n = sizes[name],
      s = img.width / n;
    c.drawImage(
      img,
      (i % n) * s,
      Math.floor(i / n) * s,
      s,
      s,
      Math.round(x - size / 2),
      Math.round(y - size / 2),
      size,
      size,
    );
  }
  icon(name, i, size = 48) {
    const cv = surface(size, size);
    this.draw(cv.getContext('2d'), name, i, size / 2, size / 2, size);
    return cv;
  }
}
const tint = ['#ffd89215', '#e3ae5320', '#ff89602b', '#6c88c845', '#d448344a', '#41286066'];
export class View {
  constructor(c, art) {
    this.c = c;
    this.art = art;
    this.map = surface(560, 1440);
  }
  build(stage) {
    const c = this.map.getContext('2d'),
      a = this.art,
      def = stages[stage];
    this.stage = stage;
    c.fillStyle = '#117996';
    c.fillRect(0, 0, 560, 1440);
    for (let j = 0; j < 12; j++)
      for (let i = 0; i < 5; i++) a.draw(c, 'coast', 1, i * 120 + 60, j * 120 + 60, 121);
    const pier = def.tile === 2;
    c.save();
    c.beginPath();
    for (let y = 0; y <= 1440; y += 8) c.lineTo(pier ? 50 : 43 + 14 * Math.sin((y * Math.PI) / 240), y);
    for (let y = 1440; y >= 0; y -= 8) c.lineTo(pier ? 510 : 517 + 15 * Math.cos((y * Math.PI) / 240), y);
    c.closePath();
    c.lineWidth = 14;
    c.strokeStyle = pier ? '#502b20' : '#f9fff6dd';
    c.stroke();
    c.clip();
    for (let y = 0; y < 12; y++)
      for (let x = 0; x < 4; x++) {
        a.draw(c, 'coast', def.tile, 100 + x * 120, 60 + y * 120, 121);
      }
    c.fillStyle = def.tile === 0 ? '#ffdd9c99' : pier ? '#ebb77888' : '#e6c69299';
    c.fillRect(0, 0, 560, 1440);
    c.restore();
    for (let i = 0; i < 12; i++) {
      const id = def.prop[i % 3];
      a.draw(c, 'coast', id, i % 2 ? 539 : 20, 61 + i * 120, id === 13 || id === 4 ? 114 : 79);
      if (!pier) a.draw(c, 'coast', 7, i % 2 ? 77 : 485, 73 + i * 120, 29);
    }
    c.fillStyle = tint[stage];
    c.fillRect(0, 0, 560, 1440);
  }
  draw(g) {
    const c = this.c,
      a = this.art,
      r = g.run,
      p = g.p,
      time = g.time;
    if (this.stage !== r.stage) this.build(r.stage);
    c.save();
    const shake = g.active ? g.shake : 0;
    if (shake) c.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    const y = Math.round(g.travel % 1440);
    c.drawImage(this.map, -10, y - 1440);
    c.drawImage(this.map, -10, y);
    if (r.stage === 3) {
      c.beginPath();
      c.moveTo(0, 380);
      const h = 380 + Math.sin(time * 1.7) * 350;
      c.lineTo(540, h - 95);
      c.lineTo(540, h + 95);
      c.fillStyle = '#fffed747';
      c.fill();
    }
    for (let i = 0; i < g.drops.length; i++) {
      const d = g.drops[i];
      if (!d.on) continue;
      const yp = d.y + Math.sin(d.age * 7) * 4;
      disk(c, d.x, yp, 20, '#fff5b999');
      a.draw(
        c,
        d.kind === 16 ? 'chiefs' : 'loot',
        d.kind === 16 ? 7 : d.kind,
        d.x,
        yp,
        d.kind === 0 ? 32 : 46,
      );
    }
    for (let i = 0; i < g.units.length; i++) {
      const u = g.units[i];
      if (!u.on) continue;
      const size = u.box ? 64 : u.boss ? (u.phase === 2 ? 160 : 128) : foes[u.type].size;
      c.fillStyle = '#3913313b';
      c.beginPath();
      c.ellipse(u.x, u.y + size * 0.35, size * 0.34, size * 0.106, 0, 0, 6.29);
      c.fill();
      const frame = u.box ? 7 - u.type : u.boss ? u.type : 2 * u.type + (Math.floor(u.age * 6) % 2);
      a.draw(
        c,
        u.box ? 'coast' : u.boss ? 'chiefs' : 'raiders',
        frame,
        u.x,
        u.y + (u.boss ? Math.sin(u.age * 6) * 3 : 0),
        size,
        u.flash > 0,
      );
      if (u.hp < u.max && !u.boss && !u.box) {
        c.fillStyle = '#27142b';
        c.fillRect(u.x - 17, u.y - size * 0.51, 34, 5);
        c.fillStyle = '#ff6242';
        c.fillRect(u.x - 16, u.y - size * 0.51 + 1, (32 * u.hp) / u.max, 3);
      }
      if (!u.box && u.wait > 0 && u.wait < 0.23 && (u.boss || foes[u.type].delay)) {
        disk(c, u.x, u.y + size * 0.27, 9, '#e93636');
        disk(c, u.x, u.y + size * 0.27, 4, 'white');
      }
    }
    if (r.armor) a.draw(c, 'coast', 12, p.x, p.y + 8, 114);
    if (r.up.gull) a.draw(c, 'chiefs', 7, p.x - 44, p.y + 7 * Math.sin(time * 6), 48);
    if (r.up.parrot) a.draw(c, 'chiefs', 8, p.x + 44, p.y + 7 * Math.cos(time * 6), 46);
    if (p.inv > 0 || g.cloud > 0) {
      disk(c, p.x, p.y, 43 + Math.sin(time * 9) * 3, g.fury > 0 ? '#9aff36aa' : '#aaf5ff88');
      c.lineWidth = 3;
      c.strokeStyle = g.fury > 0 ? '#64dd19' : '#eafeff';
      c.stroke();
    }
    const pose =
      g.state === 'won'
        ? 15
        : p.hit > 0
          ? 12
          : p.flash > 0.38
            ? 13
            : p.flash > 0
              ? 14
              : p.shoot > 0
                ? p.pose
                : (p.moving ? 4 : 0) + (Math.floor(p.walk) % 4);
    a.draw(c, 'sailor', pose, p.x, p.y + Math.sin(p.walk * 3) * 1.8, g.fury > 0 ? 105 : 85, p.hit > 0.17);
    if (p.flare > 0 && p.hit <= 0 && p.flash <= 0) {
      for (let lane = 0; lane < 3; lane++)
        if (p.muzzle & (1 << lane)) {
          a.draw(c, 'loot', 12, p.x + (lane - 1) * 33, p.y - (lane === 1 ? 41 : 29), 23);
        }
    }
    if (g.cloud > 0) {
      c.globalAlpha = 0.58;
      a.draw(c, 'loot', 15, p.x, p.y + 13, 103);
      c.globalAlpha = 1;
    }
    for (let i = 0; i < g.effects.length; i++) {
      const f = g.effects[i];
      if (!f.on) continue;
      const k = f.age / f.duration;
      c.globalAlpha = 1 - k;
      if (f.spark) disk(c, f.x, f.y, f.size * (1 - k), f.spark % 2 ? '#ff821f' : '#fff5b0');
      else a.draw(c, 'loot', k < 0.23 ? 13 : k < 0.68 ? 14 : 15, f.x, f.y, f.size * (0.7 + k));
    }
    c.globalAlpha = 1;
    for (let i = 0; i < g.rounds.length; i++) {
      const b = g.rounds[i];
      if (!b.on) continue;
      if (b.bad) {
        disk(c, b.x, b.y, b.radius + 4, '#341331');
        disk(c, b.x, b.y, b.radius + 1, '#ff224d');
        disk(c, b.x - 1, b.y - 1, b.radius * 0.59, '#fff4c7');
      } else {
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(b.x, b.y);
        c.lineTo(b.x - b.vx * 0.016, b.y - b.vy * 0.016);
        c.lineWidth = b.radius * 2 + 3;
        c.strokeStyle = '#402338';
        c.stroke();
        c.lineWidth = b.radius * 2;
        c.strokeStyle = paints[b.kind];
        c.stroke();
        disk(c, b.x, b.y, b.radius * 0.62, '#fff');
      }
    }
    if (g.chain > 1) {
      c.font = '28px Lilita';
      c.strokeStyle = '#362137';
      c.lineWidth = 5;
      c.fillStyle = '#fff1a2';
      const text = chains[g.chain];
      c.strokeText(text, 20, 177);
      c.fillText(text, 20, 177);
    }
    c.restore();
  }
}
