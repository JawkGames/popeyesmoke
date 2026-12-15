import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  SHOP_SUPPLIES,
  SHOP_UPGRADES,
  SKILL_UNLOCK_BY_STAGE,
  WEAPON_ORDER,
  WEAPONS,
} from "../src/config.js";
import { I18N, t } from "../src/i18n.js";
import { computeFiringLanes } from "../src/input.js";
import {
  computePlayerStats,
  createInitialCampaignState,
  createPlayer,
  createWeaponProjectiles,
  doesShieldBlockShot,
  spawnBossesForStage,
  spawnEnemy,
} from "../src/entities.js";
import { GameEngine } from "../src/engine.js";
import { buildStageContent, STAGE_DEFS } from "../src/stages.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// 1. Verify PNG header dimensions match spritesheet.json
const pngPath = path.join(ROOT, "assets", "spritesheet.png");
const jsonPath = path.join(ROOT, "assets", "spritesheet.json");
assert.ok(fs.existsSync(pngPath), "assets/spritesheet.png missing");
assert.ok(fs.existsSync(jsonPath), "assets/spritesheet.json missing");

const pngBuf = fs.readFileSync(pngPath);
assert.equal(pngBuf.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", "Invalid PNG signature");
const pngW = pngBuf.readUInt32BE(16);
const pngH = pngBuf.readUInt32BE(20);

const atlas = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
assert.equal(atlas.meta.width, pngW, "PNG width mismatch");
assert.equal(atlas.meta.height, pngH, "PNG height mismatch");

const frames = Object.entries(atlas.frames);
assert.ok(frames.length >= 140, `Expected >= 140 frames, got ${frames.length}`);

// Check bounds & zero overlaps across every frame on the single-page sheet
for (let i = 0; i < frames.length; i++) {
  const [name, f] = frames[i];
  assert.ok(f.w > 0 && f.h > 0, `Empty frame: ${name}`);
  assert.ok(f.x >= 0 && f.y >= 0 && f.x + f.w <= pngW && f.y + f.h <= pngH, `Out of bounds: ${name}`);
  for (let j = i + 1; j < frames.length; j++) {
    const [otherName, o] = frames[j];
    const overlap = f.x < o.x + o.w && f.x + f.w > o.x && f.y < o.y + o.h && f.y + f.h > o.y;
    assert.ok(!overlap, `Frame overlap between ${name} and ${otherName}`);
  }
}

// Verify animation & catalog frame references exist
for (const [animName, anim] of Object.entries(atlas.animations)) {
  assert.ok(anim.frames.length > 0, `Empty animation: ${animName}`);
  for (const fn of anim.frames) {
    assert.ok(atlas.frames[fn], `Animation ${animName} references missing frame ${fn}`);
  }
}
for (const entry of atlas.catalog) {
  assert.ok(entry.previewFrames.length > 0, `Catalog ${entry.id} has no previewFrames`);
  for (const fn of entry.previewFrames) {
    assert.ok(atlas.frames[fn], `Catalog ${entry.id} references missing frame ${fn}`);
  }
}

// 2. Verify weapons, skills, shop items & i18n parity (TR & EN)
assert.equal(WEAPON_ORDER.length, 5);
for (const wId of WEAPON_ORDER) {
  const w = WEAPONS[wId];
  assert.ok(atlas.frames[w.icon], `Missing icon ${w.icon}`);
  assert.ok(atlas.frames[w.projSprite], `Missing projectile ${w.projSprite}`);
  assert.ok(t("tr", `weapons.${wId}.name`) !== `weapons.${wId}.name`);
  assert.ok(t("en", `weapons.${wId}.name`) !== `weapons.${wId}.name`);
}

for (const st of [1, 2, 3, 4, 5]) {
  const sk = SKILL_UNLOCK_BY_STAGE[st];
  assert.ok(sk, `Missing skill unlock for stage ${st}`);
  assert.ok(atlas.frames[sk.icon], `Missing skill icon ${sk.icon}`);
  assert.ok(t("tr", `skills.${sk.id}.desc`) !== `skills.${sk.id}.desc`);
  assert.ok(t("en", `skills.${sk.id}.desc`) !== `skills.${sk.id}.desc`);
}

for (const u of SHOP_UPGRADES) {
  assert.ok(atlas.frames[u.icon]);
  assert.ok(I18N.tr.shop.items[u.id] && I18N.en.shop.items[u.id]);
}
for (const s of SHOP_SUPPLIES) {
  assert.ok(atlas.frames[s.icon]);
  assert.ok(I18N.tr.shop.items[s.id] && I18N.en.shop.items[s.id]);
}

// 3. Verify all 6 stages & bosses
assert.equal(STAGE_DEFS.length, 6);
assert.equal(I18N.tr.stages.length, 6);
assert.equal(I18N.en.stages.length, 6);

for (let s = 1; s <= 6; s++) {
  const content = buildStageContent(s);
  assert.ok(content.obstacles.length > 5, `Stage ${s} has too few obstacles`);
  assert.ok(content.destructibles.length > 10, `Stage ${s} has too few destructibles`);
  assert.ok(content.waves.length > 10, `Stage ${s} has too few enemy waves`);
  const drops = new Set(content.destructibles.map((d) => d.drop));
  assert.ok(drops.has("boots"), `Stage ${s} missing boots drop`);
  assert.ok(drops.has("spinach"), `Stage ${s} missing spinach drop`);
  assert.ok(drops.has("skiff"), `Stage ${s} missing skiff drop`);
  assert.ok(drops.has("sweepea"), `Stage ${s} missing sweepea cage`);

  const bosses = spawnBossesForStage(content.def.boss, { enemyHpMult: 1, enemySpeedMult: 1 }, 200);
  if (s === 3) assert.equal(bosses.length, 2, "Stage 3 should spawn Harpoon Twins");
  else assert.equal(bosses.length, 1);
  assert.ok(atlas.frames[`${content.def.boss.key}_walk_0`], `Missing boss sprite for stage ${s}`);
}

// 4. Verify Gun.Smoke 3-way & chord firing + Shield flanking + Upgrade stacking
assert.deepEqual(computeFiringLanes({ left: true, up: false, right: false }), [-32]);
assert.deepEqual(computeFiringLanes({ left: false, up: true, right: false }), [0]);
assert.deepEqual(computeFiringLanes({ left: false, up: false, right: true }), [32]);
assert.deepEqual(computeFiringLanes({ left: true, up: true, right: false }), [-32, 0]);
assert.deepEqual(computeFiringLanes({ left: true, up: true, right: true }), [-32, 0, 32]);

const shieldEnemy = spawnEnemy("shield", 240, 200, { enemyHpMult: 1, enemySpeedMult: 1, enemyFireMult: 1 });
const straightPistol = createWeaponProjectiles("pistol", 240, 300, 0, 1, false, false)[0];
const diagPistol = createWeaponProjectiles("pistol", 140, 300, 32, 1, false, false)[0];
const straightMagnum = createWeaponProjectiles("magnum", 240, 300, 0, 1, false, false)[0];
const superFist = createWeaponProjectiles("pistol", 240, 300, 0, 1, true, true)[0];

assert.equal(doesShieldBlockShot(shieldEnemy, straightPistol), true, "Buckler must block straight pistol shot");
assert.equal(doesShieldBlockShot(shieldEnemy, diagPistol), false, "Diagonal Gun.Smoke flank must bypass buckler");
assert.equal(doesShieldBlockShot(shieldEnemy, straightMagnum), false, "Magnum must pierce buckler");
assert.equal(doesShieldBlockShot(shieldEnemy, superFist), false, "Super Spinach fist must smash buckler");

const camp = createInitialCampaignState("normal");
const player = createPlayer(camp, 3400);
const baseStats = computePlayerStats(player, camp);
camp.upgrades.speed = 3;
player.stageBoots = 2;
const fastStats = computePlayerStats(player, camp);
assert.ok(fastStats.moveSpeed > baseStats.moveSpeed, "Upgrades & stage boots must boost speed");

// 5. Regression test: lethal bullet hit & bomb hit clearing enemyBullets/bombs mid-loop must NOT throw/freeze
const noop = () => {};
const mockCanvas = { width: 480, height: 640, getContext: () => ({ imageSmoothingEnabled: false }) };
const mockAtlas = { ready: false, frames: atlas.frames, getFrame: (k) => atlas.frames[k] };
const mockInput = {
  consumePress: () => false,
  endFrame: noop,
  getMoveVector: () => ({ x: 0, y: 0 }),
  getFireLanes: () => ({ left: false, up: false, right: false, angles: [] }),
  mouseFire: { rightJustDown: false },
};
const mockAudio = { unlock: noop, playSfx: noop, startBgm: noop, stopBgm: noop, toggleMute: () => false, muted: false };
const mockUi = { syncAll: noop, syncHud: noop, showSkillUnlock: noop };

const engine = new GameEngine({
  canvas: mockCanvas,
  atlas: mockAtlas,
  input: mockInput,
  audio: mockAudio,
  ui: mockUi,
});
engine.prepareStage(1, false);
engine.player.hp = 1;
engine.player.invulnTimer = 0;
engine.campaign.lives = 3;
engine.enemyBullets = [
  { x: 100, y: engine.player.y - 120, vx: 0, vy: 120, radius: 5, life: 3, dead: false },
  { x: 140, y: engine.player.y - 120, vx: 0, vy: 120, radius: 5, life: 3, dead: false },
  { x: engine.player.x, y: engine.player.y, vx: 0, vy: 120, radius: 5, life: 3, dead: false },
];
engine._updateEnemyProjectiles(0.016);
assert.equal(engine.campaign.lives, 2, "Player should lose 1 life on lethal bullet hit");
assert.equal(engine.player.hp, engine.player.maxHp, "Player HP should refill on respawn");
assert.equal(engine.enemyBullets.length, 0, "Enemy bullets must clear cleanly on respawn");
assert.equal(engine.state, "PLAYING", "Game must remain PLAYING with lives left");

// Lethal bomb detonation mid-loop with remaining bombs
engine.player.hp = 1;
engine.player.invulnTimer = 0;
engine.campaign.lives = 2;
engine.bombs = [
  { startX: 100, startY: 100, targetX: 100, targetY: 100, timer: 0.2, duration: 1.0, radius: 34 },
  { startX: engine.player.x, startY: engine.player.y, targetX: engine.player.x, targetY: engine.player.y, timer: 1.0, duration: 1.0, radius: 34 },
];
engine._updateEnemyProjectiles(0.016);
assert.equal(engine.campaign.lives, 1, "Player should lose 1 life on lethal bomb blast");
assert.equal(engine.bombs.length, 0, "Bombs must clear cleanly on respawn");
assert.equal(engine.state, "PLAYING");

// Final life lethal bullet transitions cleanly to GAMEOVER during full update()
engine.particles.hitStop = 0;
engine.player.hp = 1;
engine.player.invulnTimer = 0;
engine.campaign.lives = 1;
engine.enemyBullets = [
  { x: 120, y: engine.player.y - 120, vx: 0, vy: 120, radius: 5, life: 3, dead: false },
  { x: engine.player.x, y: engine.player.y, vx: 0, vy: 120, radius: 5, life: 3, dead: false },
];
engine.update(0.016);
assert.equal(engine.state, "GAMEOVER", "Final life bullet hit should transition cleanly to GAMEOVER");

console.log(`ALL CHECKS PASSED: ${frames.length} single-page sprites (${pngW}x${pngH}), 6 stages, 5 weapons, 6 bosses, Gun.Smoke mechanics & bullet-hit respawn verified.`);
