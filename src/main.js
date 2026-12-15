import { AudioEngine } from "./audio.js";
import { GameEngine } from "./engine.js";
import { InputController } from "./input.js";
import { SpriteAtlas } from "./sprites.js";
import { GameUI } from "./ui.js";

async function boot() {
  const canvas = document.getElementById("game-canvas");
  const atlas = new SpriteAtlas();
  await atlas.load();

  const audio = new AudioEngine();
  const input = new InputController(canvas);
  const ui = new GameUI({ atlas, audio });

  const engine = new GameEngine({ canvas, atlas, input, audio, ui });
  ui.bind(engine);
  engine.initTitleBackdrop();
  ui.syncAll(engine);
  engine.start();

  // Expose cleanly for automated verification / console debugging
  window.__POPEYE_SMOKE__ = engine;
}

boot().catch((err) => {
  console.error("Failed to boot Popeye.Smoke:", err);
});
