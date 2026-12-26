import { AudioEngine } from "./audio.js";
import { GameEngine } from "./engine.js";
import { InputController } from "./input.js";
import { SpriteAtlas } from "./sprites.js";
import { GameUI } from "./ui.js";
import { ads } from "./ads.js";

async function boot() {
  const native=Boolean(window.Capacitor?.isNativePlatform?.());
  document.body.classList.toggle('native-app',native);
  const load=p=>{document.getElementById('load-progress').style.width=p+'%';document.getElementById('load-color').style.clipPath='inset(0 '+(100-p)+'% 0 0)'};
  load(12);
  const canvas = document.getElementById("game-canvas");
  const atlas = new SpriteAtlas();
  await atlas.load();load(70);
  if(document.fonts?.ready)await document.fonts.ready;

  const audio = new AudioEngine();
  const input = new InputController(canvas);
  const ui = new GameUI({ atlas, audio });

  const engine = new GameEngine({ canvas, atlas, input, audio, ui });
  ui.bind(engine);
  engine.initTitleBackdrop();
  ui.syncAll(engine);
  // Fit the 3:4 physics canvas to actual remaining mobile height without stretching it.
  const frame=document.querySelector('.viewport-frame'),touch=document.getElementById('touch-bar'),hud=document.querySelector('.mobile-hud');
  const fitBoard=()=>{if(innerWidth>1040)return;const available=Math.max(120,frame.clientHeight-touch.offsetHeight-hud.offsetHeight-9);
    const w=Math.floor(Math.min(frame.clientWidth-6,(available-6)*.75)),h=Math.floor(w/.75);
    frame.style.setProperty('--fit-width',(w+6)+'px');frame.style.setProperty('--fit-height',(h+6)+'px');};
  fitBoard();window.addEventListener('resize',fitBoard);if(typeof ResizeObserver!=='undefined')new ResizeObserver(fitBoard).observe(frame);
  engine.start();
  load(100);requestAnimationFrame(()=>requestAnimationFrame(()=>document.getElementById('loading')?.remove()));
  ads.init(audio);
  const background=()=>{audio.block('background',true);input.clear();ui.resetTouch?.();if(!ads.busy&&['PLAYING','BOSS_FIGHT','BOSS_INTRO'].includes(engine.state))engine.togglePause()};
  window.addEventListener('blur',background);
  window.addEventListener('focus',()=>{if(!document.hidden)audio.block('background',false)});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)background();else audio.block('background',false)});
  window.addEventListener('keydown',e=>{if(e.code==='KeyO'&&!e.repeat&&!native)ui.fullscreen()});
  window.smokeBack=()=>{if(ads.busy)return true;for(const id of ['modal-profile','modal-language','modal-guide','modal-atlas','modal-story','modal-scores']){const el=document.getElementById(id);if(el&&!el.classList.contains('hidden')){el.classList.add('hidden');return true}}if(['PLAYING','BOSS_FIGHT','BOSS_INTRO','PAUSED'].includes(engine.state)){engine.togglePause();return true}if(engine.state!=='TITLE'){engine.returnToTitle();return true}return false};


  // Expose cleanly for automated verification / console debugging
  if(!native)window.__POPEYE_SMOKE__ = engine;
}

boot().catch((err) => {
  console.error("Failed to boot Popeye.Smoke:", err);
  const el=document.getElementById("loading");if(el){const msg=document.createElement("p");msg.textContent="Loading error. Tap to retry.";msg.style.color="white";msg.onclick=()=>location.reload();el.append(msg)}
});
