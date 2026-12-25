import { platform } from './platform.js';
import { Save } from './save.js';
import { AudioManager } from './audio.js';
import { ads } from './ads.js';
import { Localization } from './i18n.js';
import { LANGUAGES } from './lang/index.js';
import { C, weapons, goods } from './config.js';
import { Controls, fullscreen } from './input.js';
import { Campaign } from './game.js';
import { Atlas, View } from './render.js';

platform.applyBodyClass();
const $ = (id) => document.getElementById(id),
  all = (s) => document.querySelectorAll(s);
const native = platform.isNativeApp();
function resize() {
  const x = innerWidth / C.width,
    y = innerHeight / C.height;
  $('screen').style.setProperty('--zoom', native ? x + ',' + y : Math.min(x, y));
}
resize();
window.addEventListener('resize', resize);
const save = new Save(),
  loc = new Localization(save.settings.lang),
  t = (k) => loc.t(k);
const audio = new AudioManager(save.settings),
  art = new Atlas();
const game = new Campaign(audio, save, display);
const input = new Controls(action, audio);
const panel = $('panel'),
  shade = $('shade');
const skills = ['dash', 'smoke', 'bounce', 'broadside', 'super'];
const skillButtons = ['dash', 'smoke', 'broadside'].map((k) =>
  document.querySelector('[data-action="' + k + '"]'),
);
const skillIcons = ['➤', '☁', '✹'];
let overlay = '',
  busy = false,
  pausedFrom = 'play';
const svg = (paths) => '<svg viewBox="0 0 48 48" aria-hidden="true">' + paths + '</svg>';
function volume() {
  const n = audio.soundState;
  const path =
    n === 2
      ? 'M31 16L45 32 M31 32L45 16'
      : n === 1
        ? 'M31 17Q39 24 31 31'
        : 'M31 17Q39 24 31 31 M38 10Q52 24 38 38';
  for (const el of all('[data-action=sound]'))
    el.innerHTML = svg(
      '<path fill="currentColor" d="M2 17H12L24 6V42L12 31H2Z"/><path d="' +
        path +
        '" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>',
    );
}
function controls() {
  for (const el of all('[data-action=full]'))
    el.innerHTML = svg(
      '<path d="M5 18V5H18 M30 5H43V18 M43 30V43H30 M18 43H5V30" stroke="currentColor" stroke-width="6" fill="none"/>',
    );
  for (const el of all('[data-fire]'))
    el.innerHTML = svg(
      '<path d="M24 2 46 26H33V45H15V26H2Z" fill="#fff6ce" stroke="#5b2416" stroke-linejoin="round" stroke-width="3"/>',
    );
  $('spin').append(art.icon('loot', 1, 50));
  $('money').append(art.icon('loot', 0, 28), document.createElement('span'));
  $('lives').append(art.icon('sailor', 15, 36), document.createElement('span'));
  $('version').textContent = 'v' + C.surum;
  volume();
}
const last = {};
function write(el, key, value) {
  if (last[key] === value) return;
  last[key] = value;
  el.textContent = value;
}
function cooldown(i, time) {
  const el = skillButtons[i],
    n = Math.max(0, Math.ceil(time));
  if (el.remaining === n) return;
  el.remaining = n;
  el.textContent = n || skillIcons[i];
  el.disabled = n > 0;
}
function hud() {
  const r = game.run;
  if (last.hp !== r.hp || last.armor !== r.armor) {
    $('hearts').textContent = '♥'.repeat(Math.max(0, r.hp)) + '◆'.repeat(r.armor);
    $('hearts').style.fontSize = r.hp + r.armor > 6 ? '15px' : '22px';
    last.hp = r.hp;
    last.armor = r.armor;
  }
  write($('lives').lastChild, 'life', '×' + r.lives);
  write($('score'), 'score', r.score);
  write($('money').lastChild, 'gold', r.gold);
  if (last.weapon !== r.weapon) {
    $('weapon').replaceChildren(art.icon('loot', weapons[r.weapon].art, 53));
    last.weapon = r.weapon;
  }
  const pct = game.fury > 0 ? Math.ceil((100 * game.fury) / (r.stage >= 5 ? C.superFury : C.fury)) : r.charge;
  if (last.charge !== pct || last.ready !== r.charge >= 100) {
    $('spin').firstElementChild.style.transform = 'scaleY(' + pct / 100 + ')';
    $('spin').classList.toggle('ready', r.charge >= 100);
    last.charge = pct;
    last.ready = r.charge >= 100;
  }
  const chief = game.bossHP > 0;
  const progress = chief ? game.bossHP / game.bossMax : game.wave / game.stage.waves.length;
  if (progress !== last.progress) {
    $('route').firstElementChild.style.transform = 'scaleX(' + progress + ')';
    last.progress = progress;
  }
  cooldown(0, game.coolDash);
  cooldown(1, game.coolSmoke);
  cooldown(2, game.coolGun);
}
function home() {
  $('best').textContent = '★ ' + t('best') + '  ' + save.hiScore;
  const el = document.querySelector('[data-action=resumeRun]');
  el.hidden = !save.checkpoint;
  el.textContent = t('continue');
  document.querySelector('[data-action=start]').textContent = t('play');
  document.querySelector('[data-action=lang]').textContent = loc.info().flag + ' ' + loc.info().name;
}
function show(key) {
  shade.hidden = false;
  const h = document.createElement('h2');
  h.textContent = key;
  panel.replaceChildren(h);
}
function line(str) {
  const el = document.createElement('p');
  el.textContent = str;
  panel.append(el);
  return el;
}
function group(type = 'icons') {
  const el = document.createElement('div');
  el.className = type;
  panel.append(el);
  return el;
}
function button(label, click, style = '', parent = panel) {
  const b = document.createElement('button');
  b.textContent = label;
  b.className = style;
  b.onclick = () => {
    if (!busy) click();
  };
  parent.append(b);
  return b;
}
function language() {
  overlay = 'lang';
  show(t('language'));
  const list = group('grid');
  for (const l of LANGUAGES)
    button(
      l.flag + ' ' + l.name,
      async () => {
        busy = true;
        if (await loc.setLanguage(l.code)) {
          save.settings.lang = l.code;
          save.flush();
          home();
        }
        busy = false;
        back();
      },
      loc.lang === l.code ? 'active' : '',
      list,
    );
  button(t('back'), back);
}
function help() {
  overlay = 'help';
  show(t('howto'));
  group().append(art.icon('sailor', 8, 101), art.icon('sailor', 9, 101), art.icon('sailor', 10, 101));
  line(t('help'));
  const bar = group();
  for (const w of weapons) bar.append(art.icon('loot', w.art, 59));
  line('WASD  /  ← ↑ ↓ →').dir = 'ltr';
  line('↖ J / Z     ↑ K / X     ↗ L / C').dir = 'ltr';
  line('Q / E  ·  1 – 5  ·  Space  ·  O');
  button(t('back'), back, 'main');
}
function shop() {
  show(t('shop'));
  const r = game.run;
  const wallet = group('shophead');
  wallet.append(art.icon('chiefs', 6, 94), art.icon('loot', 0, 44), String(r.gold));
  line(t('clear') + '  ·  ' + t(skills[r.stage]) + ' ✓');
  const list = group('grid shop');
  for (let i = 0; i < goods.length; i++) {
    const [key, sheet, id, , cap] = goods[i];
    const b = button('', () => game.buy(i), '', list);
    const desc = document.createElement('span'),
      price = document.createElement('b');
    desc.textContent = t(key);
    price.textContent =
      cap && r.up[key] >= cap ? '✓' : '● ' + game.price(i) + (cap > 1 ? '   ' + r.up[key] + '/' + cap : '');
    desc.append(price);
    b.append(art.icon(sheet, id, 43), desc);
    b.disabled = !game.available(i);
  }
  button(
    t('next'),
    async () => {
      busy = true;
      try {
        await ads.maybeInterstitial();
      } finally {
        busy = false;
      }
      r.stage++;
      game.begin();
      if (document.hidden) pause();
    },
    'main',
  );
}
function display(state) {
  const menu = state === 'home';
  $('home').hidden = !menu;
  $('fight').hidden = menu;
  shade.hidden = true;
  overlay = '';
  if (!game.active) input.reset();
  if (menu) {
    home();
    return;
  }
  const r = game.run,
    s = game.stage;
  const name = loc.lang === 'tr' ? s.tr : s.name;
  const chief = game.bossHP > 0;
  $('route').classList.toggle('boss', chief);
  $('place').textContent = chief ? '☠ ' + s.boss : t('stage') + ' ' + (r.stage + 1) + ' · ' + name;
  for (let i = 0; i < 3; i++) {
    skillButtons[i].hidden = r.stage < [1, 2, 4][i];
    skillButtons[i].setAttribute('aria-label', t(skills[[0, 1, 3][i]]));
  }
  hud();
  const leave = () => game.mode('home');
  switch (state) {
    case 'intro':
      show(t('stage') + ' ' + (r.stage + 1));
      line(name);
      panel.append(art.icon('chiefs', r.stage, 151));
      line('☠ ' + s.boss);
      if (r.stage > 0) line('★ ' + t(skills[r.stage - 1]));
      break;
    case 'pause':
      show(t('paused'));
      button(t('resume'), back, 'main');
      button(t('menu'), leave);
      break;
    case 'shop':
      shop();
      break;
    case 'won':
      show(t('clear'));
      panel.append(art.icon('sailor', 15, 138));
      line(t('stageScore') + '  ' + (r.score - game.initial));
      break;
    case 'over':
    case 'victory': {
      const win = state === 'victory';
      if (!win) audio.play('gameover');
      show(t(win ? 'victory' : 'gameover'));
      panel.append(art.icon('sailor', win ? 14 : 12, 163));
      line(t('score') + '  ' + r.score + '    ★ ' + save.hiScore);
      if (!win && !r.used) {
        const note = line(t('extraLife'));
        button(
          (native ? '▶  ' : '') + t('continue'),
          async () => {
            busy = true;
            const ok = await ads.showRewarded();
            busy = false;
            if (ok) {
              game.reward();
              if (document.hidden) pause();
            } else note.textContent = t('adFail');
          },
          'main',
        );
      }
      button(t('play'), () => game.start(), win || r.used ? 'main' : '');
      button(t('menu'), leave);
      break;
    }
  }
}
function pause() {
  input.reset();
  if (game.active || game.state === 'intro') {
    pausedFrom = game.state;
    game.mode('pause');
  }
}
function back() {
  if (busy) return;
  if (overlay) {
    overlay = '';
    shade.hidden = true;
  } else if (game.state === 'pause') game.mode(pausedFrom);
  else if (['over', 'victory'].includes(game.state)) game.mode('home');
  else pause();
}
function action(k) {
  if (busy) return;
  if (typeof k === 'number') {
    game.select(k);
    return;
  }
  switch (k) {
    case 'full':
      fullscreen();
      break;
    case 'sound':
      audio.cycleSound();
      save.flush();
      volume();
      break;
    case 'pause':
      back();
      break;
    case 'lang':
      language();
      break;
    case 'help':
      help();
      break;
    case 'start':
      game.start();
      break;
    case 'resumeRun':
      game.start(true);
      break;
    case 'prev':
    case 'weapon':
      if (game.active) game.select(game.run.weapon + (k === 'prev' ? -1 : 1));
      break;
    default:
      game.use(k, input);
  }
}
function background(hidden) {
  if (hidden) {
    pause();
    save.flush();
  }
  audio.setBackground(hidden || ads.busy);
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || b.hasAttribute('data-fire')) return;
  audio.play('click', 0.48);
  if (b.dataset.action) action(b.dataset.action);
});
window.addEventListener('smokeback', back);
window.addEventListener('blur', pause);
window.addEventListener('pagehide', () => background(true));
window.addEventListener('pageshow', () => background(document.hidden));
document.addEventListener('visibilitychange', () => background(document.hidden));
document.addEventListener('pause', () => background(true));
document.addEventListener('resume', () => background(false));

class Coast extends Phaser.Scene {
  create() {
    const tex = this.textures.createCanvas('stage', C.width, C.height);
    this.add.image(0, 0, 'stage').setOrigin(0);
    this.view = new View(tex.context, art);
    this.acc = 0;
    controls();
    display('home');
    $('menu').hidden = false;
    ads.init(audio);
  }
  update(_, delta) {
    if (game.state === 'home') return;
    if (!game.active && game.state !== 'intro' && game.state !== 'won' && this.last === game.state) return;
    this.acc += Math.min(delta / 1000, C.limit);
    while (this.acc >= C.step) {
      game.tick(input);
      this.acc -= C.step;
    }
    this.view.draw(game);
    hud();
    this.last = game.state;
  }
}
async function boot() {
  const color = $('art'),
    mono = color.cloneNode(true);
  mono.removeAttribute('id');
  mono.className = 'mono';
  mono.style.filter = 'grayscale(1)';
  mono.setAttribute('aria-hidden', 'true');
  color.before(mono);
  let sprites = 0,
    sounds = 0,
    ratio = 0;
  color.style.clipPath = 'inset(0 100% 0 0)';
  await Promise.all([
    color.querySelector('img').decode(),
    document.fonts.load('96px Lilita').catch(() => {}),
  ]);
  const fill = new Promise((resolve) => {
    let stamp = performance.now();
    function frame(now) {
      ratio = Math.min((sprites + sounds) / 2, ratio + (now - stamp) / 725);
      stamp = now;
      color.style.clipPath = 'inset(0 ' + (1 - ratio) * 100 + '% 0 0)';
      if (ratio < 1) requestAnimationFrame(frame);
      else resolve();
    }
    requestAnimationFrame(frame);
  });
  await Promise.all([loc.init(), art.load((n) => (sprites = n)), audio.preload((n) => (sounds = n)), fill]);
  mono.remove();
  new Phaser.Game({
    type: Phaser.CANVAS,
    parent: 'field',
    width: C.width,
    height: C.height,
    scene: Coast,
    audio: { noAudio: true },
    input: { keyboard: false, mouse: false, touch: false },
    banner: false,
  });
}
boot().catch((err) => {
  console.error(err);
  show('Popeye Smoke');
  line('⚠ ' + err.message);
  button('↻', () => location.reload());
});
