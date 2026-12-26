import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  DIFFICULTIES,
  SHOP_UPGRADES, SHOP_SUPPLIES,
  SKILL_UNLOCK_BY_STAGE,
  STORAGE_KEYS,
  WEAPON_ORDER,
  WEAPONS,
} from "./config.js";
import { t } from "./i18n.js";
import {
  computePlayerStats,
  createInitialCampaignState,
  createPlayer,
  createWeaponProjectiles,
  doesShieldBlockShot,
  spawnBossesForStage,
  spawnEnemy,
} from "./entities.js";
import { ParticleSystem } from "./particles.js";
import { buildStageContent, stageSlot, stageDifficulty, circuitOf, stageNumber } from "./stages.js";
import { SUITS, loadProfile, saveProfile, validCheckpoint, gain, stageAward } from './profile.js';
import { ads } from './ads.js';

export class GameEngine {
  constructor({ canvas, atlas, input, audio, ui, adService=ads }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.ctx.imageSmoothingEnabled = false;
    this.atlas = atlas;
    this.input = input;
    this.audio = audio;
    this.ui = ui;
    this.ads=adService;this.profile=loadProfile();
    this.stageSettled=false;this.stageCoinAward=0;this.stageDoubled=false;this.reviveUsed=false;this.pauseSpinUsed=false;this.reviveState="PLAYING";

    this.lang="tr";try{if(localStorage.getItem(STORAGE_KEYS.LANG)==="en")this.lang="en"}catch{}
    this.state = "TITLE"; // TITLE, WANTED, PLAYING, BOSS_INTRO, BOSS_FIGHT, SKILL_UNLOCK, SHOP, PAUSED, GAMEOVER, VICTORY
    this.prevStateBeforePause = "PLAYING";
    this.campaign = createInitialCampaignState("normal");
    this.stageContent = null;
    this.player = null;
    this.cameraY = 0;
    this.bossArenaY = 0;

    this.enemies = [];
    this.bosses = [];
    this.playerBullets = [];
    this.enemyBullets = [];
    this.bombs = [];
    this.pickups = [];
    this.particles = new ParticleSystem();

    this.globalTime = 0;
    this.introTimer = 0;
    this.stageClearTimer = 0;
    this.oliveRescued = false;
    this.highScores = this._loadHighScores();
    for(const record of this.highScores){const n=record?.won?record.stage:Math.max(0,(record?.stage||1)-1);if(Number.isSafeInteger(n))this.profile.best=Math.max(this.profile.best,n);}
    this.ngPlusUnlocked =
      typeof localStorage !== "undefined" && localStorage.getItem(STORAGE_KEYS.NG_PLUS) === "1";

    this._lastTime = 0;
    this._rafId = null;
  }

  _loadHighScores() {
    try {
      const raw = typeof localStorage !== "undefined" ? localStorage.getItem(STORAGE_KEYS.HIGH_SCORES) : null;
      const parsed=raw?JSON.parse(raw):[];return Array.isArray(parsed)?parsed.filter(e=>e&&typeof e==="object"&&Number.isFinite(e.score)):[];
    } catch {
      return [];
    }
  }

  _saveScoreEntry(won = false) {
    const entry = {
      name: "POPEYE",
      score: Math.round(this.campaign.score),
      stage: this.campaign.stage,
      diff: this.campaign.difficulty,
      won,
      date: new Date().toISOString().slice(0, 10),
    };
    this.highScores.push(entry);
    this.highScores.sort((a, b) => b.score - a.score);
    this.highScores = this.highScores.slice(0, 8);
    try {
      localStorage.setItem(STORAGE_KEYS.HIGH_SCORES, JSON.stringify(this.highScores));
      if (won) {
        this.ngPlusUnlocked = true;
        localStorage.setItem(STORAGE_KEYS.NG_PLUS, "1");
      }
    } catch {
      // ignore storage quota errors
    }
  }

  getBestScore() {
    const top = this.highScores[0]?.score || 0;
    return Math.max(top, Math.round(this.campaign?.score || 0));
  }

  setLanguage(lang) {
    this.lang = lang;
    try {
      localStorage.setItem(STORAGE_KEYS.LANG, lang);
    } catch {
      // ignore
    }
    this.ui.syncAll(this);
  }

  initTitleBackdrop() {
    this.stageContent = buildStageContent(1);
    this.cameraY = this.stageContent.def.length - CANVAS_HEIGHT - 120;
  }

  start() {
    if (!this.stageContent) this.initTitleBackdrop();
    this._lastTime = performance.now();
    const loop = (now) => {
      this._rafId = requestAnimationFrame(loop);
      const rawDt = (now - this._lastTime) / 1000;
      const dt = Number.isFinite(rawDt) ? Math.min(0.05, Math.max(0.001, rawDt)) : 0.016;
      this._lastTime = now;
      try {
        this.update(dt);
        this.render();
      } catch (err) {
        console.error("Game loop error:", err);
      }
    };
    this._rafId = requestAnimationFrame(loop);
  }

  startNewCampaign(difficulty = "normal") {
    this.audio.unlock();
    this.campaign = createInitialCampaignState(difficulty);
    this.campaign.permanent={...this.profile.perks};
    this.prepareStage(1, true);
  }

  persistProfile(){saveProfile(this.profile);}
  checkpoint(phase='stage'){
    this.profile.checkpoint=validCheckpoint({phase,campaign:this.campaign,award:this.stageCoinAward,doubled:this.stageDoubled});
    this.persistProfile();
  }
  resumeCampaign(){
    if(this.ads.busy)return false;
    const cp=validCheckpoint(this.profile.checkpoint);if(!cp)return false;
    this.audio.unlock();this.campaign=cp.campaign;this.campaign.permanent={...this.profile.perks};
    if(cp.phase==='stage'){this.prepareStage(this.campaign.stage,true);return true;}
    this.stageContent=buildStageContent(this.campaign.stage);this.cameraY=0;
    this.player=createPlayer(this.campaign,this.stageContent.def.length);
    this.stageSettled=true;this.stageCoinAward=cp.award;this.stageDoubled=cp.doubled;
    this.oliveRescued=stageSlot(this.campaign.stage)===6;this.stageClearTimer=0;
    this.state=cp.phase==='victory'?'VICTORY':'SHOP';this.audio.startBgm(cp.phase==='victory'?'victory':'shop');this.ui.syncAll(this);return true;
  }
  async rewardRevive(){
    if(this.state!=='GAMEOVER'||this.reviveUsed||this.ads.busy||!this.player)return false;
    if(!await this.ads.showRewarded())return false;
    if(this.state!=='GAMEOVER'||this.reviveUsed)return false;
    this.reviveUsed=true;this.campaign.lives=1;this.player.hp=this.player.maxHp;this.player.invulnTimer=3;
    this.player.hurtTimer=0;this.enemyBullets.length=0;this.bombs.length=0;this.input.clear?.();
    this.state=this.reviveState;this.audio.startBgm(this.state==='BOSS_FIGHT'?'boss':'stage');this.ui.syncAll(this);return true;
  }
  async rewardSpinach(){
    if(this.state!=='PAUSED'||this.pauseSpinUsed||!this.player||this.player.spinach>=100||this.ads.busy)return false;
    if(!await this.ads.showRewarded())return false;
    if(this.state!=='PAUSED'||this.pauseSpinUsed)return false;
    this.pauseSpinUsed=true;this.player.spinach=Math.min(100,this.player.spinach+50);this.ui.syncAll(this);return true;
  }
  async rewardDouble(){
    if(!['SHOP','VICTORY'].includes(this.state)||!this.stageCoinAward||this.stageDoubled||this.ads.busy)return false;
    if(!await this.ads.showRewardedInterstitial())return false;
    if(!['SHOP','VICTORY'].includes(this.state)||this.stageDoubled)return false;
    this.stageDoubled=true;gain(this.profile,this.stageCoinAward);this.checkpoint(this.state==='VICTORY'?'victory':'shop');this.ui.syncAll(this);return true;
  }
  buyShopUpgrade(id,ad=false){
    if(this.state!=='SHOP')return false;
    const u=SHOP_UPGRADES.find(q=>q.id===id),c=this.campaign;
    if(!u)return false;const lv=c.upgrades[u.id]||0;
    if(lv>=u.maxLevel)return false;
    const cost=u.baseCost+lv*u.stepCost;
    if(ad){c.adUpgrades??={};c.adUpgrades[id]=(c.adUpgrades[id]||0)+1;
      if(c.adUpgrades[id]<3){this.checkpoint('shop');return true;}
    }else{if(c.gold<cost)return false;c.gold-=cost;}
    c.upgrades[id]=lv+1;c.adUpgrades[id]=0;this.checkpoint('shop');return true;
  }
  async rewardShopUpgrade(id){
    if(this.state!=='SHOP'||this.ads.busy)return false;
    const u=SHOP_UPGRADES.find(q=>q.id===id);if(!u||this.campaign.upgrades[id]>=u.maxLevel)return false;
    if(!await this.ads.showRewarded())return false;
    if(this.state!=='SHOP')return false;return this.buyShopUpgrade(id,true);
  }
  async rewardShopGold(){
    if(this.state!=='SHOP'||this.ads.busy||(this.campaign.adSupplies?.gold||0)>=2)return false;
    if(!await this.ads.showRewarded())return false;
    if(this.state!=='SHOP')return false;
    this.campaign.adSupplies??={};this.campaign.adSupplies.gold=(this.campaign.adSupplies.gold||0)+1;
    this.campaign.gold=Math.min(Number.MAX_SAFE_INTEGER,this.campaign.gold+180);this.checkpoint('shop');this.ui.syncAll(this);return true;
  }
  continueVoyage(){
    if(this.state!=='VICTORY')return false;
    this.openShop();return true;
  }

  retryCurrentStage() {
    const diff = DIFFICULTIES[this.campaign.difficulty] || DIFFICULTIES.normal;
    this.campaign.lives = diff.startLives;
    this.campaign.combo = 1;
    this.prepareStage(this.campaign.stage, true);
  }

  prepareStage(stageNum, showWanted = true) {
    this.campaign.stage=stageNumber(stageNum);
    this.stageSettled=false;this.stageCoinAward=0;this.stageDoubled=false;this.reviveUsed=false;this.pauseSpinUsed=false;this.campaign.adSupplies={};
    this.campaign.permanent={...this.profile.perks};
    this.stageContent=buildStageContent(this.campaign.stage);
    const len = this.stageContent.def.length;
    this.cameraY = len - CANVAS_HEIGHT;
    this.bossArenaY = 0;

    this.player = createPlayer(this.campaign, len);
    this.enemies = [];
    this.bosses = [];
    this.playerBullets = [];
    this.enemyBullets = [];
    this.bombs = [];
    this.pickups = [];
    this.particles.clear();
    this.oliveRescued = false;
    this.stageClearTimer = 0;
    this.checkpoint("stage");

    if (showWanted) {
      this.state = "WANTED";
      this.audio.startBgm("shop");
    } else {
      this.launchStage();
    }
    this.ui.syncAll(this);
  }

  launchStage() {
    this.audio.unlock();
    this.state = "PLAYING";
    this.audio.startBgm("stage");
    this.ui.syncAll(this);
  }

  togglePause() {
    if(this.ads.busy)return;
    if (this.state === "PLAYING" || this.state === "BOSS_FIGHT" || this.state === "BOSS_INTRO") {
      this.prevStateBeforePause = this.state;
      this.state = "PAUSED";
      this.input.clear?.();
      this.ui.syncAll(this);
    } else if (this.state === "PAUSED") {
      this.state = this.prevStateBeforePause;
      this.ui.syncAll(this);
    }
  }

  returnToTitle() {
    this.audio.stopBgm();
    this.player = null;
    this.enemies = [];
    this.bosses = [];
    this.playerBullets = [];
    this.enemyBullets = [];
    this.bombs = [];
    this.pickups = [];
    this.particles.clear();
    this.initTitleBackdrop();
    this.state = "TITLE";
    this.ui.syncAll(this);
  }

  selectWeapon(weaponId) {
    if (!WEAPONS[weaponId]) return;
    if (!WEAPONS[weaponId].infinite && (this.campaign.ammo[weaponId] || 0) <= 0) return;
    this.campaign.activeWeapon = weaponId;
    this.ui.syncHud(this);
  }

  cycleWeapon(dir = 1) {
    const idx = WEAPON_ORDER.indexOf(this.campaign.activeWeapon);
    for (let step = 1; step <= WEAPON_ORDER.length; step++) {
      const nextId = WEAPON_ORDER[(idx + dir * step + WEAPON_ORDER.length) % WEAPON_ORDER.length];
      if (WEAPONS[nextId].infinite || (this.campaign.ammo[nextId] || 0) > 0) {
        this.selectWeapon(nextId);
        return;
      }
    }
  }

  update(dt) {
    if(this.ads.busy){this.input.endFrame();return;}
    if (!Number.isFinite(dt)) dt = 0.016;
    this.globalTime += dt;

    // Global hotkeys
    if (this.input.consumePress("KeyM")) {
      this.audio.toggleMute();
      this.ui.syncHud(this);
    }
    if (this.input.consumePress("KeyP") || this.input.consumePress("Escape")) {
      this.togglePause();
    }

    // Weapon hotkeys
    for (let i = 0; i < WEAPON_ORDER.length; i++) {
      if (this.input.consumePress(`Digit${i + 1}`)) this.selectWeapon(WEAPON_ORDER[i]);
    }
    if (this.input.consumePress("KeyQ")) this.cycleWeapon(-1);
    if (this.input.consumePress("KeyE")) this.cycleWeapon(1);

    if (this.state === "BOSS_INTRO") {
      this.introTimer -= dt;
      this.particles.update(dt);
      if (this.introTimer <= 0) {
        this.state = "BOSS_FIGHT";
        this.audio.startBgm("boss");
        this.ui.syncAll(this);
      }
      this.input.endFrame();
      return;
    }

    if (this.state === "TITLE" && this.stageContent) {
      this.cameraY -= 22 * dt;
      if (this.cameraY < 640) this.cameraY = this.stageContent.def.length - CANVAS_HEIGHT;
      this.input.endFrame();
      return;
    }

    if (this.state !== "PLAYING" && this.state !== "BOSS_FIGHT") {
      this.input.endFrame();
      return;
    }

    if (this.particles.hitStop > 0) {
      this.particles.update(dt);
      this.input.endFrame();
      return;
    }

    if (this.stageClearTimer > 0) {
      this.stageClearTimer -= dt;
      this.particles.update(dt);
      if (this.stageClearTimer <= 0) {
        this._finishStageProgression();
      }
      this.input.endFrame();
      return;
    }

    const isActiveState = () => this.state === "PLAYING" || this.state === "BOSS_FIGHT";

    this._updatePlayer(dt);
    if (!isActiveState()) { this.input.endFrame(); return; }
    this._updateScrollAndSpawns(dt);
    this._updatePlayerBullets(dt);
    this._updateEnemies(dt);
    this._updateBosses(dt);
    if (!isActiveState()) { this.input.endFrame(); return; }
    this._updateEnemyProjectiles(dt);
    if (!isActiveState()) { this.input.endFrame(); return; }
    this._updatePickups(dt);
    this._updateBroadsideStrikes(dt);
    this.particles.update(dt);

    // Decay combo
    if (this.campaign.combo > 1) {
      this.campaign.comboTimer -= dt;
      if (this.campaign.comboTimer <= 0) {
        this.campaign.combo = 1;
      }
    }

    this.ui.syncHud(this);
    this.input.endFrame();
  }

  _isWalkable(wx, wy) {
    const shore = this.stageContent.def.getShore(wy);
    // Check shallow crossing or pier bridge over water!
    const onPier = (shore.pierZones || []).some(
      (pz) => wy >= pz.y0 && wy <= pz.y1 && wx >= pz.x && wx <= pz.x + pz.w
    );
    const inShallows = (shore.shallowCrossings || []).some((sc) => wy >= sc.y0 && wy <= sc.y1);

    if (!onPier && !inShallows) {
      if (wx < shore.leftWaterEnd + 6 || wx > shore.rightWaterStart - 6) {
        return false;
      }
    }

    if (wx < 18 || wx > CANVAS_WIDTH - 18) return false;

    for (const ob of this.stageContent.obstacles) {
      if (
        wx > ob.x - ob.w * 0.44 &&
        wx < ob.x + ob.w * 0.44 &&
        wy > ob.y - ob.h * 0.36 &&
        wy < ob.y + ob.h * 0.42
      ) {
        return false;
      }
    }
    return true;
  }

  _isInWater(wx, wy) {
    const shore = this.stageContent.def.getShore(wy);
    const onPier = (shore.pierZones || []).some(
      (pz) => wy >= pz.y0 && wy <= pz.y1 && wx >= pz.x && wx <= pz.x + pz.w
    );
    if (onPier) return false;
    return wx < shore.leftWaterEnd + 18 || wx > shore.rightWaterStart - 18;
  }

  _updatePlayer(dt) {
    const p = this.player;
    const stats = computePlayerStats(p, this.campaign);
    const diff = DIFFICULTIES[this.campaign.difficulty] || DIFFICULTIES.normal;

    if (p.invulnTimer > 0) p.invulnTimer -= dt;
    if (p.hurtTimer > 0) p.hurtTimer -= dt;
    if (p.fireCooldown > 0) p.fireCooldown -= dt;
    if (p.skiffHarpoonCooldown > 0) p.skiffHarpoonCooldown -= dt;
    if (p.shootPoseTimer > 0) p.shootPoseTimer -= dt;

    for (const k of Object.keys(p.skillCooldowns)) {
      if (p.skillCooldowns[k] > 0) p.skillCooldowns[k] = Math.max(0, p.skillCooldowns[k] - dt);
    }

    // Spinach Fury activation (Space)
    if (this.input.consumePress("Space") && p.spinach >= 100 && p.spinachTimer <= 0) {
      this._activateSpinach();
    }

    if (p.spinachTimer > 0) {
      p.spinachTimer -= dt;
      if (p.spinachTimer <= 0) {
        p.spinachTimer = 0;
        p.spinach = 0;
        this.audio.startBgm(this.state === "BOSS_FIGHT" ? "boss" : "stage");
      }
    }

    // Anchor Dash (Shift or Right Click)
    const wantDash =
      this.input.consumePress("ShiftLeft") ||
      this.input.consumePress("ShiftRight") ||
      this.input.mouseFire.rightJustDown;
    if (
      wantDash &&
      this.campaign.unlockedSkills.dash &&
      p.skillCooldowns.dash <= 0 &&
      p.dashTimer <= 0
    ) {
      const mv = this.input.getMoveVector();
      const len = Math.hypot(mv.x, mv.y);
      p.dashDirX = len > 0.1 ? mv.x / len : 0;
      p.dashDirY = len > 0.1 ? mv.y / len : -1;
      p.dashTimer = 0.22;
      p.invulnTimer = Math.max(p.invulnTimer, 0.32);
      p.skillCooldowns.dash = SKILL_UNLOCK_BY_STAGE[1].cooldown;
      this.audio.playSfx("dash");
      this.particles.spawnSplash(p.x, p.y, 10, "#9beeff");
      // Knockback nearby enemy bullets & foes
      for (const eb of this.enemyBullets) {
        if (Math.hypot(eb.x - p.x, eb.y - p.y) < 62) eb.dead = true;
      }
      for (const en of this.enemies) {
        const d = Math.hypot(en.x - p.x, en.y - p.y);
        if (d < 56) {
          en.x += ((en.x - p.x) / Math.max(1, d)) * 28;
          en.y += ((en.y - p.y) / Math.max(1, d)) * 28;
          en.stunTimer = 0.6;
        }
      }
    }

    // Pipe Smoke Bomb (KeyF)
    if (
      this.input.consumePress("KeyF") &&
      this.campaign.unlockedSkills.smoke &&
      p.skillCooldowns.smoke <= 0
    ) {
      p.skillCooldowns.smoke = SKILL_UNLOCK_BY_STAGE[2].cooldown;
      this.particles.spawnSmokeZone(p.x, p.y - 36, 100, 4.8);
      this.audio.playSfx("smokeBomb");
      for (const en of this.enemies) {
        if (Math.hypot(en.x - p.x, en.y - (p.y - 36)) < 110) {
          en.stunTimer = 1.6;
        }
      }
    }

    // Broadside Flare (KeyG)
    if (
      this.input.consumePress("KeyG") &&
      this.campaign.unlockedSkills.broadside &&
      p.skillCooldowns.broadside <= 0
    ) {
      p.skillCooldowns.broadside = SKILL_UNLOCK_BY_STAGE[4].cooldown;
      this.audio.playSfx("broadside");
      const targets = [...this.bosses.filter((b) => !b.dead), ...this.enemies.filter((e) => !e.dead)]
        .filter((e) => e.y >= this.cameraY && e.y <= this.cameraY + CANVAS_HEIGHT)
        .sort((a, b) => b.hp - a.hp);
      for (let i = 0; i < 3; i++) {
        const tgt = targets[i % Math.max(1, targets.length)];
        const sx = tgt ? tgt.x : 110 + i * 130;
        const sy = tgt ? tgt.y : this.cameraY + 180 + (i % 2) * 80;
        this.particles.spawnBroadsideStrike(sx, sy, 0.45 + i * 0.14);
      }
    }

    // Movement
    let dx = 0;
    let dy = 0;
    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      dx = p.dashDirX * 365 * dt;
      dy = p.dashDirY * 365 * dt;
    } else {
      const mv = this.input.getMoveVector();
      dx = mv.x * stats.moveSpeed * dt;
      dy = mv.y * stats.moveSpeed * dt;
      if (Math.hypot(mv.x, mv.y) > 0.1) {
        p.walkTimer += dt;
        p.footprintTimer -= dt;
        if (p.footprintTimer <= 0) {
          p.footprintTimer = p.skiffHp > 0 ? 0.12 : 0.18;
          this.particles.spawnFootprint(p.x, p.y + 6, this._isInWater(p.x, p.y) || p.skiffHp > 0);
        }
      }
    }

    // Axis-separated collision sliding
    const nextX = p.x + dx;
    if (this._isWalkable(nextX, p.y)) {
      p.x = nextX;
    }
    const minWorldY = this.cameraY + 42;
    const maxWorldY = this.cameraY + CANVAS_HEIGHT - 26;
    const nextY = Math.max(minWorldY, Math.min(maxWorldY, p.y + dy));
    if (this._isWalkable(p.x, nextY)) {
      p.y = nextY;
    }
    // Keep inside viewport vertically even if auto-scrolled
    p.y = Math.max(minWorldY, Math.min(maxWorldY, p.y));
    if (!this._isWalkable(p.x, p.y)) {
      const shore = this.stageContent.def.getShore(p.y);
      const centerX = (shore.leftWaterEnd + shore.rightWaterStart) * 0.5;
      p.x += Math.sign(centerX - p.x || 1) * Math.min(4, Math.abs(centerX - p.x));
    }

    // Pipe smoke ambiance
    p.pipeTimer -= dt;
    if (p.pipeTimer <= 0 && p.hurtTimer <= 0) {
      p.pipeTimer = 0.65;
      this.particles.spawnPipeSmoke(p.x + 9, p.y - 18);
    }

    // Firing across 3 Gun.Smoke directions (+ chord firing!)
    const screenY = p.y - this.cameraY;
    const lanes = this.input.getFireLanes(p.x, screenY);
    if (lanes.angles.length > 0) {
      p.lastFireAngle = lanes.angles[0];
      p.shootPoseTimer = 0.16;
      if (p.fireCooldown <= 0) {
        const isSuper = p.spinachTimer > 0;
        const wId = this.campaign.activeWeapon;
        const w = WEAPONS[wId] || WEAPONS.pistol;

        if (!isSuper && !w.infinite && (this.campaign.ammo[wId] || 0) <= 0) {
          this.campaign.activeWeapon = "pistol";
        }
        const activeW = WEAPONS[this.campaign.activeWeapon];
        const cd = (isSuper ? 0.14 : activeW.cooldown) / stats.fireRateMult;
        p.fireCooldown = cd;

        const bounces = this.campaign.unlockedSkills.ricochet ? 1 : 0;
        for (const ang of lanes.angles) {
          const shots = createWeaponProjectiles(
            activeW.id,
            p.x,
            p.y,
            ang,
            stats.rangeMult,
            isSuper,
            this.campaign.unlockedSkills.overload
          );
          for (const s of shots) {
            s.bounces = Math.max(s.bounces, bounces);
            this.playerBullets.push(s);
          }
        }
        if (!isSuper && !activeW.infinite) {
          this.campaign.ammo[activeW.id] = Math.max(0, (this.campaign.ammo[activeW.id] || 0) - 1);
          if (this.campaign.ammo[activeW.id] === 0) {
            this.campaign.activeWeapon = "pistol";
          }
        }
        this.particles.spawnMuzzleFlash(p.x, p.y - 18, isSuper ? "#8df572" : "#ffe178");
        this.audio.playSfx(isSuper ? "shootMagnum" : activeW.sfx);
      }

      // Bonus bow harpoon from S.S. Spinach Tug-Skiff
      if (p.skiffHp > 0 && p.skiffHarpoonCooldown <= 0) {
        p.skiffHarpoonCooldown = 0.45;
        this.playerBullets.push({
          x: p.x,
          y: p.y - 16,
          vx: 0,
          vy: -470,
          damage: 1.5,
          radius: 5,
          sprite: "proj_harpoon",
          pierce: false,
          shieldBreak: false,
          homing: false,
          bounces: 0,
          life: 0.75,
          hitIds: new Set(),
        });
      }
    }

    // Contact check with skull bottle hazard or enemies
    for (const en of this.enemies) {
      if (en.dead) continue;
      if (Math.hypot(en.x - p.x, en.y - p.y) < en.radius + p.radius - 2) {
        if (p.spinachTimer > 0) {
          this._damageEnemy(en, 5 * diff.enemyHpMult, true);
        } else {
          this.damagePlayer(1);
        }
      }
    }
  }

  _activateSpinach() {
    const p = this.player;
    const overload = this.campaign.unlockedSkills.overload;
    p.spinach = 100;
    p.spinachTimer = overload ? 12.0 : 8.0;
    p.invulnTimer = Math.max(p.invulnTimer, 1.0);
    this.audio.playSfx("spinachToot");
    this.audio.startBgm("spinach");
    this.particles.spawnFloater(p.x, p.y - 26, t(this.lang, "callouts.spinachOn"), "#8df572");
    this.particles.spawnSplash(p.x, p.y, 12, "#8df572");
  }

  damagePlayer(amount = 1) {
    const p = this.player;
    if (!p || p.invulnTimer > 0 || p.spinachTimer > 0 || p.dashTimer > 0) return;

    if (p.skiffHp > 0) {
      p.skiffHp -= 1;
      p.invulnTimer = 1.1;
      this.audio.playSfx("skiffHit");
      this.particles.addShake(6);
      this.particles.spawnSplinters(p.x, p.y, "#c98b44", 10);
      return;
    }

    p.hp -= amount;
    p.invulnTimer = 1.45;
    p.hurtTimer = 0.35;
    this.campaign.combo = 1;
    this.audio.playSfx("playerHurt");
    this.particles.addShake(7);
    this.particles.addHitStop(0.045);

    if (p.hp <= 0) {
      this.campaign.lives -= 1;
      if (this.campaign.lives > 0) {
        p.hp = p.maxHp;
        p.invulnTimer = 2.4;
        this.enemyBullets.length = 0;
        this.bombs.length = 0;
        this.particles.spawnExplosion(p.x, p.y, 1.2);
      } else {
        this.reviveState=this.state==="BOSS_FIGHT"?"BOSS_FIGHT":"PLAYING";
        this.state = "GAMEOVER";
        this.audio.stopBgm();
        this._saveScoreEntry(false);
        this.ui.syncAll(this);
      }
    }
  }

  _updateScrollAndSpawns(dt) {
    if (this.state === "PLAYING") {
      const def = this.stageContent.def;
      let spd = def.scrollSpeed;
      // Push-scroll faster if player marches into upper 38% of screen
      const screenY = this.player.y - this.cameraY;
      if (screenY < 245) {
        spd += (245 - screenY) * 0.45;
      }
      this.cameraY = Math.max(0, this.cameraY - spd * dt);

      // Trigger scripted coastal waves
      const diff=stageDifficulty(DIFFICULTIES[this.campaign.difficulty]||DIFFICULTIES.normal,this.campaign.stage);
      for (const w of this.stageContent.waves) {
        if (!w.triggered && this.cameraY <= w.triggerY) {
          w.triggered = true;
          for (const eDef of w.enemies) {
            this.enemies.push(spawnEnemy(eDef.type, eDef.x, eDef.y, diff));
          }
        }
      }

      // Trigger Boss Arena lock when reaching the top of the coast
      if (this.cameraY <= 10) {
        this.cameraY = 0;
        this.state = "BOSS_INTRO";
        this.introTimer = 1.85;
        this.bosses = spawnBossesForStage(def.boss, diff, 210);
        this.audio.playSfx("bossWarn");
        this.ui.syncAll(this);
      }
    }
  }

  _updatePlayerBullets(dt) {
    for (let i = this.playerBullets.length - 1; i >= 0; i--) {
      const b = this.playerBullets[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.playerBullets.splice(i, 1);
        continue;
      }

      // Smart Compass homing curve toward nearest live pirate or boss
      if (b.homing) {
        let best = null;
        let bestD = 260;
        for (const tEnt of [...this.bosses, ...this.enemies]) {
          if (tEnt.dead) continue;
          const d = Math.hypot(tEnt.x - b.x, tEnt.y - b.y);
          if (d < bestD) {
            bestD = d;
            best = tEnt;
          }
        }
        if (best) {
          const spd = Math.hypot(b.vx, b.vy);
          const desiredAng = Math.atan2(best.y - b.y, best.x - b.x);
          const curAng = Math.atan2(b.vy, b.vx);
          let diffAng = desiredAng - curAng;
          while (diffAng > Math.PI) diffAng -= Math.PI * 2;
          while (diffAng < -Math.PI) diffAng += Math.PI * 2;
          const newAng = curAng + Math.max(-4.5 * dt, Math.min(4.5 * dt, diffAng));
          b.vx = Math.cos(newAng) * spd;
          b.vy = Math.sin(newAng) * spd;
        }
      }

      const nextX = b.x + b.vx * dt;
      const nextY = b.y + b.vy * dt;

      // Obstacle hit + optional Brass Ricochet passive
      let blocked = false;
      for (const ob of this.stageContent.obstacles) {
        if (
          nextX > ob.x - ob.w * 0.45 &&
          nextX < ob.x + ob.w * 0.45 &&
          nextY > ob.y - ob.h * 0.38 &&
          nextY < ob.y + ob.h * 0.38
        ) {
          if (b.bounces > 0) {
            b.bounces -= 1;
            b.vx = -b.vx;
            blocked = false;
            this.particles.spawnSplash(nextX, nextY, 3, "#ffe478");
          } else {
            blocked = true;
          }
          break;
        }
      }
      if (nextX < 6 || nextX > CANVAS_WIDTH - 6) {
        if (b.bounces > 0) {
          b.bounces -= 1;
          b.vx = -b.vx;
        } else {
          blocked = true;
        }
      }
      if (blocked || nextY < this.cameraY - 24 || nextY > this.cameraY + CANVAS_HEIGHT + 24) {
        this.playerBullets.splice(i, 1);
        continue;
      }

      b.x = nextX;
      b.y = nextY;

      // Hit destructibles (barrels, crates, chests, Swee'Pea cages)
      let consumed = false;
      for (const d of this.stageContent.destructibles) {
        if (d.broken) continue;
        if (Math.hypot(d.x - b.x, d.y - b.y) < 16 + b.radius) {
          d.hp -= b.damage;
          d.hitFlash = 0.12;
          if (d.hp <= 0) {
            d.broken = true;
            this.audio.playSfx("barrelBreak");
            this.particles.spawnSplinters(d.x, d.y);
            this._spawnDrop(d.drop, d.x, d.y);
            this._addScore(60);
          }
          if (!b.pierce) {
            consumed = true;
            break;
          }
        }
      }
      if (consumed) {
        this.playerBullets.splice(i, 1);
        continue;
      }

      // Shootable Cursed Skull pickup -> turns into Gold!
      for (let pkIdx = this.pickups.length - 1; pkIdx >= 0; pkIdx--) {
        const pk = this.pickups[pkIdx];
        if (pk.kind === "skull" && Math.hypot(pk.x - b.x, pk.y - b.y) < 14 + b.radius) {
          this.pickups.splice(pkIdx, 1);
          this.campaign.gold += 150;
          this._addScore(250);
          this.audio.playSfx("goldPickup");
          this.particles.spawnFloater(pk.x, pk.y - 10, t(this.lang, "callouts.curseGold"), "#ffe156");
          consumed = !b.pierce;
          break;
        }
      }
      if (consumed) {
        this.playerBullets.splice(i, 1);
        continue;
      }

      // Hit enemies
      for (const en of this.enemies) {
        if (en.dead || b.hitIds.has(en)) continue;
        if (Math.hypot(en.x - b.x, en.y - b.y) < en.radius + b.radius) {
          b.hitIds.add(en);
          if (doesShieldBlockShot(en, b)) {
            this.audio.playSfx("enemyHit");
            this.particles.spawnSplash(b.x, b.y, 4, "#dce5f0");
            consumed = true;
            break;
          }
          this._damageEnemy(en, b.damage, b.explosive);
          if (!b.pierce) {
            consumed = true;
            break;
          }
        }
      }
      if (consumed) {
        this.playerBullets.splice(i, 1);
        continue;
      }

      // Hit bosses
      for (const boss of this.bosses) {
        if (boss.dead || b.hitIds.has(boss)) continue;
        if (Math.hypot(boss.x - b.x, boss.y - b.y) < boss.radius + b.radius) {
          b.hitIds.add(boss);
          const mult = this.campaign.wantedActive ? 1.5 : 1.0;
          this._damageBoss(boss, b.damage * mult, b.explosive);
          if (!b.pierce) {
            consumed = true;
            break;
          }
        }
      }
      if (consumed) {
        this.playerBullets.splice(i, 1);
      }
    }
  }

  _spawnDrop(kind, x, y) {
    let resolved = kind;
    if (kind === "ammo") {
      const pool = ["blunderbuss", "gatling", "magnum", "compass"];
      resolved = `ammo_${pool[Math.floor(Math.random() * pool.length)]}`;
    }
    this.pickups.push({
      kind: resolved,
      x,
      y,
      bobTimer: Math.random() * 4,
      life: 18,
    });
  }

  _damageEnemy(en, dmg, explosive = false) {
    en.hp -= dmg;
    en.hurtTimer = 0.14;
    this.audio.playSfx("enemyHit");
    if (explosive) {
      this.particles.spawnExplosion(en.x, en.y, 0.9);
    }
    if (en.hp <= 0 && !en.dead) {
      en.dead = true;
      this.audio.playSfx("enemyDie");
      this.particles.spawnExplosion(en.x, en.y, 0.85);
      this._addScore(en.score);
      this.campaign.combo = Math.min(5, this.campaign.combo + 0.25);
      this.campaign.comboTimer = 4.2;

      const spinGain = this.campaign.unlockedSkills.overload ? 11 : 7.5;
      if (this.player.spinachTimer <= 0) {
        this.player.spinach = Math.min(100, this.player.spinach + spinGain);
      }

      const goldBonus = Math.round(en.gold * (this.campaign.wantedActive ? 2 : 1));
      this.pickups.push({ kind: "gold", value: goldBonus, x: en.x, y: en.y, bobTimer: 0, life: 16 });
    }
  }

  _damageBoss(boss, dmg, explosive = false) {
    boss.hp -= dmg;
    boss.hurtTimer = 0.11;
    this.audio.playSfx("enemyHit");
    if (explosive) {
      this.particles.spawnExplosion(boss.x, boss.y, 0.95);
    }

    if (boss.bossId === 6 && boss.phase === 1 && boss.hp <= boss.maxHp * 0.5 && boss.hp > 0) {
      boss.phase = 2;
      this.particles.addShake(10);
      this.particles.spawnFloater(boss.x, boss.y - 38, t(this.lang, "callouts.phase2"), "#ff5940");
      this.audio.playSfx("bossWarn");
    }

    if (boss.hp <= 0 && !boss.dead) {
      boss.dead = true;
      boss.hp = 0;
      this.audio.playSfx("explosion");
      this.particles.spawnExplosion(boss.x, boss.y, 1.8);
      this.particles.addShake(12);
      this.particles.addHitStop(0.08);

      const allDead = this.bosses.every((b) => b.dead);
      if (allDead) {
        const stInfo = t(this.lang, `stages.${stageSlot(this.campaign.stage)-1}`);
        const bounty = Math.round(
          (stInfo?.bossBounty || 2000) * (this.campaign.wantedActive ? 2 : 1)
        );
        this._addScore(bounty);
        this.campaign.gold += Math.round(bounty * 0.08);
        this.enemyBullets = [];
        this.bombs = [];
        this.enemies.forEach((e) => {
          e.dead = true;
        });
        if (stageSlot(this.campaign.stage)===6) {
          this.oliveRescued = true;
        }
        this.stageClearTimer = 2.0;
        this.particles.spawnFloater(240, 260, t(this.lang, "callouts.stageClear"), "#8df572");
      }
    }
  }

  _finishStageProgression() {
    if(this.stageSettled)return;this.stageSettled=true;
    this.campaign.carryOverSkiff=this.player.skiffHp>0;
    this.campaign.carryOverSpinach=this.player.spinach;
    this.campaign.wantedActive=false;
    this.stageCoinAward=stageAward(this.campaign.stage);
    this.stageDoubled=false;gain(this.profile,this.stageCoinAward);
    this.profile.best=Math.max(this.profile.best,this.campaign.stage);
    // Every sixth stage is a milestone celebration, not a finite campaign end.
    if(stageSlot(this.campaign.stage)===6){
      this._saveScoreEntry(true);this.state="VICTORY";this.audio.startBgm("victory");
      this.checkpoint('victory');this.ui.syncAll(this);return;
    }
    const unlock=SKILL_UNLOCK_BY_STAGE[this.campaign.stage];
    if(unlock&&!this.campaign.unlockedSkills[unlock.id]){
      this.campaign.unlockedSkills[unlock.id]=true;this.state="SKILL_UNLOCK";
      this.checkpoint('shop');this.audio.playSfx("unlockSkill");this.ui.showSkillUnlock(this,unlock);
    }else this.openShop();
  }
  openShop(){
    this.state="SHOP";this.audio.startBgm("shop");this.checkpoint('shop');this.ui.syncAll(this);
  }
  async advanceFromShop(){
    if(this.state!=="SHOP"||this.ads.busy)return false;
    if(this.campaign.stage>=3)await this.ads.maybeInterstitial();
    if(this.state!=='SHOP')return false;
    this.prepareStage(Math.min(Number.MAX_SAFE_INTEGER,this.campaign.stage+1),true);return true;
  }

  _addScore(pts) {
    const diff = DIFFICULTIES[this.campaign.difficulty] || DIFFICULTIES.normal;
    this.campaign.score += Math.round(pts * this.campaign.combo * diff.scoreMult);
  }

  _updateEnemies(dt) {
    const p = this.player;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const en = this.enemies[i];
      if (en.dead) {
        this.enemies.splice(i, 1);
        continue;
      }
      if (en.y > this.cameraY + CANVAS_HEIGHT + 90) {
        this.enemies.splice(i, 1);
        continue;
      }

      en.animTimer += dt;
      if (en.hurtTimer > 0) en.hurtTimer -= dt;
      if (en.stunTimer > 0) {
        en.stunTimer -= dt;
        continue;
      }

      const dx = p.x - en.x;
      const dy = p.y - en.y;
      const dist = Math.max(1, Math.hypot(dx, dy));

      if (en.type === "gunner") {
        if (dist > 150) {
          en.x += (dx / dist) * en.speed * dt;
          en.y += (dy / dist) * en.speed * 0.85 * dt;
        } else {
          en.x += Math.sin(en.animTimer * 3) * en.speed * 0.55 * dt;
        }
        en.fireTimer -= dt;
        if (en.fireTimer <= 0 && en.y > this.cameraY + 12) {
          en.fireTimer = en.baseFireCd;
          this._spawnEnemyShot(en.x, en.y, dx / dist, dy / dist, 185);
        }
      } else if (en.type === "cutlass") {
        const zig = Math.sin(en.animTimer * 6) * 0.55;
        en.x += ((dx / dist) + zig) * en.speed * dt;
        en.y += (dy / dist) * en.speed * dt;
      } else if (en.type === "bomber") {
        if (dist > 200) {
          en.y += en.speed * dt;
        } else if (dist < 130) {
          en.y -= en.speed * 0.6 * dt;
        }
        en.x += Math.cos(en.animTimer * 2) * en.speed * 0.5 * dt;
        en.fireTimer -= dt;
        if (en.fireTimer <= 0 && en.y > this.cameraY + 20) {
          en.fireTimer = en.baseFireCd;
          this.bombs.push({
            startX: en.x,
            startY: en.y,
            targetX: p.x + (Math.random() - 0.5) * 32,
            targetY: p.y + (Math.random() - 0.5) * 24,
            timer: 0,
            duration: 1.05,
            radius: 34,
          });
        }
      } else if (en.type === "sniper") {
        en.fireTimer -= dt;
        if (en.fireTimer <= 0.65 && en.fireTimer > 0) {
          en.glintTimer = 0.2;
        } else {
          en.glintTimer = 0;
        }
        if (en.fireTimer <= 0 && en.y > this.cameraY + 10) {
          en.fireTimer = en.baseFireCd;
          this._spawnEnemyShot(en.x, en.y, dx / dist, dy / dist, 275);
        }
      } else if (en.type === "shield") {
        en.y += (dy / dist) * en.speed * dt;
        en.x += (dx / dist) * en.speed * 0.7 * dt;
        en.fireTimer -= dt;
        en.shieldOpen = en.fireTimer < 0.45;
        if (en.fireTimer <= 0 && en.y > this.cameraY + 12) {
          en.fireTimer = en.baseFireCd;
          en.shieldOpen = false;
          this._spawnEnemyShot(en.x, en.y, dx / dist, dy / dist, 175);
        }
      } else if (en.type === "rowboat") {
        en.y = Math.max(this.cameraY + 60, Math.min(this.cameraY + 340, en.y + 22 * dt));
        en.x = en.anchorX + Math.sin(en.animTimer * 1.8) * 26;
        en.fireTimer -= dt;
        if (en.fireTimer <= 0) {
          en.fireTimer = en.baseFireCd;
          this._spawnEnemyShot(en.x + 8, en.y, dx / dist, dy / dist, 175);
          this._spawnEnemyShot(en.x + 8, en.y + 8, (dx + 24) / dist, dy / dist, 175);
        }
      } else if (en.type === "cannon") {
        en.fireTimer -= dt;
        if (en.fireTimer <= 0 && en.y > this.cameraY + 10) {
          en.fireTimer = en.baseFireCd;
          this._spawnEnemyShot(en.x, en.y + 10, dx / dist, dy / dist, 165, "proj_cannonball", 8);
        }
      } else if (en.type === "crab") {
        en.x += en.dir * en.speed * dt;
        if (en.x < 95 || en.x > 430) en.dir *= -1;
        en.y += Math.max(0, dy / dist) * 26 * dt;
      }

      en.x = Math.max(24, Math.min(CANVAS_WIDTH - 24, en.x));
    }
  }

  _updateBosses(dt) {
    if (this.state !== "BOSS_FIGHT") return;
    const p = this.player;
    const diff=stageDifficulty(DIFFICULTIES[this.campaign.difficulty]||DIFFICULTIES.normal,this.campaign.stage);

    for (const boss of this.bosses) {
      if (boss.dead) continue;
      boss.animTimer += dt;
      if (boss.hurtTimer > 0) boss.hurtTimer -= dt;
      if (boss.attackAnimTimer > 0) boss.attackAnimTimer -= dt;

      // Move smoothly toward targetX & bob vertically in upper arena
      const dx = p.x - boss.x;
      const dy = p.y - boss.y;
      const dist = Math.max(1, Math.hypot(dx, dy));

      if (boss.chargeTimer > 0) {
        boss.chargeTimer -= dt;
        boss.y = Math.min(430, boss.y + 210 * dt);
        if (Math.hypot(p.x - boss.x, p.y - boss.y) < boss.radius + p.radius) {
          this.damagePlayer(1);
        }
      } else {
        const homeY = 125 + Math.sin(boss.animTimer * 1.4 + boss.twinIndex) * 26;
        boss.y += (homeY - boss.y) * Math.min(1, dt * 2.5);
        const moveDx = boss.targetX - boss.x;
        if (Math.abs(moveDx) > 6) {
          boss.x += Math.sign(moveDx) * boss.speed * dt;
        }
      }

      boss.patternTimer -= dt;
      if (boss.patternTimer <= 0) {
        boss.attackAnimTimer = 0.45;
        boss.patternIndex = (boss.patternIndex + 1) % 3;
        boss.targetX = 96 + Math.random() * 288;
        const cdScale = (boss.phase === 2 ? 0.72 : 1.0) / (diff.enemyFireMult || 1);
        boss.patternTimer = 1.55 * cdScale;

        const baseAng = Math.atan2(dy, dx);
        if (boss.bossId === 1) {
          // Barnacle Bill: 3-way flintlock fan
          for (const off of [-0.32, 0, 0.32]) {
            this._spawnEnemyShot(boss.x, boss.y + 12, Math.cos(baseAng + off), Math.sin(baseAng + off), 205);
          }
        } else if (boss.bossId === 2) {
          // Gunpowder Pete: double arcing powder bombs + spread shots
          for (const bxOff of [-34, 34]) {
            this.bombs.push({
              startX: boss.x,
              startY: boss.y,
              targetX: Math.max(70, Math.min(410, p.x + bxOff)),
              targetY: p.y,
              timer: 0,
              duration: 0.95,
              radius: 38,
            });
          }
          for (const off of [-0.25, 0.25]) {
            this._spawnEnemyShot(boss.x, boss.y + 10, Math.cos(baseAng + off), Math.sin(baseAng + off), 195);
          }
        } else if (boss.bossId === 3) {
          // Harpoon Twins: fast boomerang harpoons
          for (const off of [-0.2, 0, 0.2]) {
            this._spawnEnemyShot(boss.x, boss.y + 10, Math.cos(baseAng + off), Math.sin(baseAng + off), 225, "proj_harpoon", 6);
          }
        } else if (boss.bossId === 4) {
          // Captain Inkbeard: 5-shot swivel arc + occasional rowboat backup
          for (let k = -2; k <= 2; k++) {
            this._spawnEnemyShot(boss.x, boss.y + 14, Math.cos(baseAng + k * 0.22), Math.sin(baseAng + k * 0.22), 200, "proj_cannonball", 7);
          }
          if (boss.patternIndex === 0 && this.enemies.length < 2) {
            this.enemies.push(spawnEnemy("rowboat", 42, 220, diff));
          }
        } else if (boss.bossId === 5) {
          // Iron-Arm Vance: armored lunge or chained triple cannonballs
          if (boss.patternIndex === 2) {
            boss.chargeTimer = 0.65;
          } else {
            for (const off of [-0.35, 0, 0.35]) {
              this._spawnEnemyShot(boss.x, boss.y + 16, Math.cos(baseAng + off), Math.sin(baseAng + off), 230, "proj_cannonball", 8);
            }
          }
        } else if (boss.bossId === 6) {
          // Admiral Brutus: 2-phase grand finale!
          if (boss.phase === 2 && boss.patternIndex === 0) {
            // Radial 10-cannonball storm ring
            for (let k = 0; k < 10; k++) {
              const ang = (Math.PI * 2 * k) / 10 + boss.animTimer;
              this._spawnEnemyShot(boss.x, boss.y + 12, Math.cos(ang), Math.sin(ang), 190, "proj_cannonball", 7);
            }
          } else if (boss.patternIndex === 1) {
            // Twin hand-cannon burst + bomb
            for (let k = -2; k <= 2; k++) {
              this._spawnEnemyShot(boss.x, boss.y + 18, Math.cos(baseAng + k * 0.18), Math.sin(baseAng + k * 0.18), 235, "proj_cannonball", 7);
            }
            this.bombs.push({
              startX: boss.x,
              startY: boss.y,
              targetX: p.x,
              targetY: p.y,
              timer: 0,
              duration: 0.9,
              radius: 40,
            });
          } else {
            boss.chargeTimer = boss.phase === 2 ? 0.72 : 0.52;
          }
        }
      }
    }
  }

  _spawnEnemyShot(x, y, vxNorm, vyNorm, speed, sprite = "proj_enemy_shot", radius = 5) {
    this.enemyBullets.push({
      x,
      y,
      vx: vxNorm * speed,
      vy: vyNorm * speed,
      sprite,
      radius,
      life: 4.5,
      dead: false,
    });
  }

  _updateEnemyProjectiles(dt) {
    const p = this.player;

    // Bullets
    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const eb = this.enemyBullets[i];
      if (!eb) continue;
      if (eb.dead) {
        this.enemyBullets.splice(i, 1);
        continue;
      }
      eb.life -= dt;
      if (eb.life <= 0) {
        this.enemyBullets.splice(i, 1);
        continue;
      }

      // Check Pipe Smoke Bomb slow zone!
      let slowMult = 1;
      for (const sz of this.particles.smokeZones) {
        if (Math.hypot(eb.x - sz.x, eb.y - sz.y) <= sz.radius) {
          slowMult = 0.35;
          break;
        }
      }

      eb.x += eb.vx * slowMult * dt;
      eb.y += eb.vy * slowMult * dt;

      if (eb.x < -20 || eb.x > CANVAS_WIDTH + 20 || eb.y < this.cameraY - 40 || eb.y > this.cameraY + CANVAS_HEIGHT + 40) {
        this.enemyBullets.splice(i, 1);
        continue;
      }

      const d = Math.hypot(eb.x - p.x, eb.y - p.y);
      if (d < eb.radius + p.radius - 2) {
        this.enemyBullets.splice(i, 1);
        if (p.spinachTimer > 0) {
          this.particles.spawnSplash(eb.x, eb.y, 4, "#8df572");
        } else {
          this.damagePlayer(1);
          if (
            this.enemyBullets.length === 0 ||
            (this.state !== "PLAYING" && this.state !== "BOSS_FIGHT")
          ) {
            break;
          }
        }
      }
    }

    // Arcing Powder Bombs
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const bm = this.bombs[i];
      if (!bm) continue;
      bm.timer += dt;
      if (bm.timer >= bm.duration) {
        this.audio.playSfx("explosion");
        this.particles.spawnExplosion(bm.targetX, bm.targetY, 1.25);
        this.bombs.splice(i, 1);
        if (Math.hypot(p.x - bm.targetX, p.y - bm.targetY) <= bm.radius) {
          this.damagePlayer(1);
          if (
            this.bombs.length === 0 ||
            (this.state !== "PLAYING" && this.state !== "BOSS_FIGHT")
          ) {
            break;
          }
        }
      }
    }
  }

  _updatePickups(dt) {
    const p = this.player;
    const stats = computePlayerStats(p, this.campaign);
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.bobTimer += dt;
      pk.life -= dt;
      if (pk.life <= 0) {
        this.pickups.splice(i, 1);
        continue;
      }

      const dx = p.x - pk.x;
      const dy = p.y - pk.y;
      const dist = Math.hypot(dx, dy);

      // Treasure Sense gold magnet (never pulls cursed skulls!)
      if (pk.kind !== "skull" && dist < stats.magnetRadius && dist > 1) {
        const pull = 165 * dt;
        pk.x += (dx / dist) * pull;
        pk.y += (dy / dist) * pull;
      }

      if (dist < 18 + p.radius) {
        this._collectPickup(pk);
        this.pickups.splice(i, 1);
      }
    }
  }

  _collectPickup(pk) {
    const p = this.player;
    if (pk.kind === "gold") {
      const val = pk.value || 35;
      this.campaign.gold += val;
      this._addScore(val * 2);
      this.audio.playSfx("goldPickup");
      this.particles.spawnFloater(pk.x, pk.y - 8, `+${val}G`, "#ffe056");
    } else if (pk.kind === "boots") {
      p.stageBoots = Math.min(3, p.stageBoots + 1);
      this.audio.playSfx("powerup");
      this.particles.spawnFloater(pk.x, pk.y - 10, t(this.lang, "callouts.boots"), "#9ceeff");
    } else if (pk.kind === "spyglass") {
      p.stageSpyglass = Math.min(3, p.stageSpyglass + 1);
      this.audio.playSfx("powerup");
      this.particles.spawnFloater(pk.x, pk.y - 10, t(this.lang, "callouts.spyglass"), "#ffe178");
    } else if (pk.kind === "spinach") {
      p.spinach = 100;
      this._activateSpinach();
    } else if (pk.kind === "skiff") {
      p.skiffHp = 3;
      this.audio.playSfx("powerup");
      this.particles.spawnFloater(pk.x, pk.y - 12, t(this.lang, "callouts.skiff"), "#9ceeff");
    } else if (pk.kind === "burger") {
      p.hp = p.maxHp;
      this.audio.playSfx("powerup");
      this.particles.spawnFloater(pk.x, pk.y - 10, t(this.lang, "callouts.burger"), "#8df572");
    } else if (pk.kind === "wanted") {
      this.campaign.wantedActive = true;
      this.audio.playSfx("powerup");
      this.particles.spawnFloater(pk.x, pk.y - 10, t(this.lang, "callouts.wanted"), "#ff8e53");
    } else if (pk.kind === "sweepea") {
      this._addScore(1000);
      p.spinach = Math.min(100, p.spinach + 45);
      this.audio.playSfx("unlockSkill");
      this.particles.spawnFloater(pk.x, pk.y - 12, t(this.lang, "callouts.sweepea"), "#ffffff");
    } else if (pk.kind === "1up") {
      this.campaign.lives += 1;
      this.audio.playSfx("unlockSkill");
      this.particles.spawnFloater(pk.x, pk.y - 10, t(this.lang, "callouts.oneUp"), "#8df572");
    } else if (pk.kind === "skull") {
      if (p.stageBoots > 0) p.stageBoots -= 1;
      else if (p.stageSpyglass > 0) p.stageSpyglass -= 1;
      else this.damagePlayer(1);
      this.audio.playSfx("playerHurt");
      this.particles.spawnFloater(pk.x, pk.y - 10, t(this.lang, "callouts.curse"), "#d96bff");
    } else if (pk.kind.startsWith("ammo_")) {
      const wId = pk.kind.replace("ammo_", "");
      const pack = WEAPONS[wId]?.ammoPack || 30;
      this.campaign.ammo[wId] = (this.campaign.ammo[wId] || 0) + Math.round(pack * 0.55);
      this.selectWeapon(wId);
      this.audio.playSfx("powerup");
      this.particles.spawnFloater(pk.x, pk.y - 10, `+${t(this.lang, `weapons.${wId}.short`)}`, "#ffe056");
    }
  }

  _updateBroadsideStrikes(dt) {
    for (let i = this.particles.broadsideStrikes.length - 1; i >= 0; i--) {
      const bs = this.particles.broadsideStrikes[i];
      bs.timer -= dt;
      if (bs.timer <= 0) {
        this.audio.playSfx("explosion");
        this.particles.spawnExplosion(bs.x, bs.y, 1.55);
        for (const en of this.enemies) {
          if (!en.dead && Math.hypot(en.x - bs.x, en.y - bs.y) < 74) {
            this._damageEnemy(en, 8, false);
          }
        }
        for (const boss of this.bosses) {
          if (!boss.dead && Math.hypot(boss.x - bs.x, boss.y - bs.y) < 82) {
            this._damageBoss(boss, 7, false);
          }
        }
        this.particles.broadsideStrikes.splice(i, 1);
      }
    }
  }

  render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    if (!this.atlas.ready || !this.stageContent) {
      // Fallback coastal shimmer during initial title frame
      const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
      grad.addColorStop(0, "#197f96");
      grad.addColorStop(1, "#e8c67a");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      return;
    }

    ctx.save();
    if (this.particles.shake > 0.2) {
      const sx = (Math.random() - 0.5) * this.particles.shake;
      const sy = (Math.random() - 0.5) * this.particles.shake;
      ctx.translate(sx, sy);
    }

    this._renderCoastalTerrain(ctx);
    this._renderEntities(ctx);
    this.particles.renderWorld(ctx, this.cameraY, this.atlas);
    this._renderAtmosphereOverlays(ctx);

    ctx.restore();
  }

  _renderCoastalTerrain(ctx) {
    const def = this.stageContent.def;
    const theme = def.theme;
    const tile = 32;
    const startRow = Math.floor(this.cameraY / tile) - 1;
    const endRow = Math.ceil((this.cameraY + CANVAS_HEIGHT) / tile) + 1;

    // 1. Base turquoise ocean background
    ctx.fillStyle = theme.water;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Animated wave stripes across the ocean
    const waterFrame = `tile_water_${Math.floor(this.globalTime * 3.5) % 3}`;
    const foamFrame = `tile_foam_${Math.floor(this.globalTime * 4.5) % 3}`;

    for (let r = startRow; r <= endRow; r++) {
      const wy = r * tile;
      const sy = Math.round(wy - this.cameraY);
      const shore = def.getShore(wy + 16);

      // Left water tiles
      for (let x = 0; x < shore.leftWaterEnd + 16; x += tile) {
        this.atlas.drawFrame(ctx, waterFrame, x + 16, sy + 16, { anchorX: 0.5, anchorY: 0.5 });
      }

      // Main beach sand strip
      const sandStart = shore.leftWaterEnd;
      const sandEnd = shore.rightWaterStart;
      if (sandEnd > sandStart) {
        ctx.fillStyle = theme.sand;
        ctx.fillRect(sandStart, sy, sandEnd - sandStart, tile + 1);

        // Wet shoreline strip
        ctx.fillStyle = theme.wetSand;
        ctx.fillRect(sandStart, sy, 14, tile + 1);

        // Subtle seeded sand shells/texture every few tiles
        for (let sx = sandStart + 16; sx < sandEnd - 12; sx += 48) {
          const hash = Math.abs(Math.sin(r * 13.7 + sx * 0.37));
          if (hash > 0.72) {
            this.atlas.drawFrame(ctx, "tile_sand_shell", sx, sy + 16, { anchorX: 0.5, anchorY: 0.5 });
          } else if (hash < 0.25) {
            ctx.fillStyle = theme.sandHi;
            ctx.fillRect(sx - 4, sy + 12, 8, 3);
          }
        }
      }

      // Right water if harbor or sandbar stage
      if (shore.rightWaterStart < CANVAS_WIDTH) {
        for (let x = shore.rightWaterStart; x < CANVAS_WIDTH; x += tile) {
          this.atlas.drawFrame(ctx, waterFrame, x + 16, sy + 16, { anchorX: 0.5, anchorY: 0.5 });
        }
      }

      // Animated foaming surf edge
      const surfWobble = Math.sin(this.globalTime * 3.4 + r * 0.6) * 4;
      this.atlas.drawFrame(ctx, foamFrame, shore.leftWaterEnd - 8 + surfWobble, sy + 16, { anchorX: 0.5, anchorY: 0.5 });

      // Shallow wadeable crossings (Stage 3)
      if (shore.shallowCrossings) {
        for (const sc of shore.shallowCrossings) {
          if (wy >= sc.y0 && wy <= sc.y1) {
            ctx.fillStyle = "rgba(94, 214, 224, 0.45)";
            ctx.fillRect(shore.leftWaterEnd, sy, shore.rightWaterStart - shore.leftWaterEnd, tile + 1);
          }
        }
      }

      // Timber Piers & Admiral Flagship Deck
      if (shore.pierZones) {
        for (const pz of shore.pierZones) {
          if (wy + tile >= pz.y0 && wy <= pz.y1) {
            for (let px = pz.x; px < pz.x + pz.w; px += tile) {
              const drawW = Math.min(tile, pz.x + pz.w - px);
              const f = this.atlas.getFrame("tile_pier_plank");
              if (f) {
                ctx.drawImage(this.atlas.image, f.x, f.y, drawW, f.h, px, sy, drawW, tile);
              }
            }
            // Pier edge rails
            ctx.fillStyle = "#5c3818";
            ctx.fillRect(pz.x, sy, 4, tile + 1);
            ctx.fillRect(pz.x + pz.w - 4, sy, 4, tile + 1);
          }
        }
      }
    }
  }

  _renderEntities(ctx) {
    const drawList = [];

    // Static coastal obstacles
    for (const ob of this.stageContent.obstacles) {
      const sy = ob.y - this.cameraY;
      if (sy < -60 || sy > CANVAS_HEIGHT + 60) continue;
      drawList.push({
        sortY: ob.y,
        draw: () => {
          ctx.fillStyle = "rgba(23, 19, 36, 0.2)";
          ctx.beginPath();
          ctx.ellipse(ob.x, sy + ob.h * 0.35, ob.w * 0.46, ob.h * 0.2, 0, 0, Math.PI * 2);
          ctx.fill();
          if (ob.kind === "shack") {
            this.atlas.drawFrame(ctx, "prop_shack_wall", ob.x, sy + 6, { scale: 1.45, anchorY: 0.5 });
            this.atlas.drawFrame(ctx, "prop_shack_roof", ob.x, sy - 14, { scale: 1.5, anchorY: 0.5 });
          } else {
            this.atlas.drawFrame(ctx, ob.sprite, ob.x, sy, { scale: ob.kind === "fort" ? 1.4 : 1.25, anchorY: 0.55 });
          }
        },
      });
    }

    // Destructibles
    for (const d of this.stageContent.destructibles) {
      const sy = d.y - this.cameraY;
      if (sy < -40 || sy > CANVAS_HEIGHT + 40) continue;
      drawList.push({
        sortY: d.y,
        draw: () => {
          let frame = "barrel_intact";
          if (d.kind === "barrel") {
            frame = d.broken ? "barrel_broken" : (d.hp < d.maxHp ? "barrel_cracked" : "barrel_intact");
          } else if (d.kind === "crate") {
            frame = d.broken ? "crate_open" : "crate_intact";
          } else if (d.kind === "chest") {
            frame = d.broken ? "chest_open" : "chest_closed";
          } else if (d.kind === "cage") {
            frame = d.broken ? "crate_open" : "cage_sweepea";
          }
          if (d.hitFlash > 0) d.hitFlash -= 0.016;
          this.atlas.drawFrame(ctx, frame, d.x, sy, { scale: 1.08, flash: d.hitFlash > 0, anchorY: 0.72 });
        },
      });
    }

    // Pickups
    for (const pk of this.pickups) {
      const sy = pk.y - this.cameraY;
      if (sy < -30 || sy > CANVAS_HEIGHT + 30) continue;
      drawList.push({
        sortY: pk.y - 2,
        draw: () => {
          const bob = Math.sin(pk.bobTimer * 5) * 3;
          let frame = "item_gold_0";
          if (pk.kind === "gold") frame = Math.floor(pk.bobTimer * 6) % 2 ? "item_gold_1" : "item_gold_0";
          else if (pk.kind === "boots") frame = "item_boots";
          else if (pk.kind === "spyglass") frame = "item_spyglass";
          else if (pk.kind === "spinach") frame = "item_spinach";
          else if (pk.kind === "skiff") frame = "item_skiff_bell";
          else if (pk.kind === "burger") frame = "item_burger";
          else if (pk.kind === "wanted") frame = "item_wanted";
          else if (pk.kind === "sweepea") frame = Math.floor(pk.bobTimer * 4) % 2 ? "sweepea_1" : "sweepea_0";
          else if (pk.kind === "1up") frame = "item_1up";
          else if (pk.kind === "skull") frame = "item_skull";
          else if (pk.kind.startsWith("ammo_")) frame = `icon_${pk.kind.replace("ammo_", "")}`;
          this.atlas.drawFrame(ctx, frame, pk.x, sy + bob, { scale: 0.95, anchorY: 0.65 });
        },
      });
    }

    // Olive Oyl at end of Stage 6 flagship!
    if (stageSlot(this.campaign.stage)===6) {
      const oy = 66 - this.cameraY;
      if (oy > -40 && oy < CANVAS_HEIGHT + 40) {
        drawList.push({
          sortY: 66,
          draw: () => {
            const anim = this.oliveRescued ? "olive_happy" : "olive_trapped";
            const frame = this.atlas.getAnimationFrame(anim, this.globalTime);
            this.atlas.drawFrame(ctx, frame, 240, oy, { scale: 1.25 });
          },
        });
      }
    }

    // Enemies
    for (const en of this.enemies) {
      const sy = en.y - this.cameraY;
      if (sy < -50 || sy > CANVAS_HEIGHT + 50) continue;
      drawList.push({
        sortY: en.y,
        draw: () => {
          ctx.fillStyle = "rgba(23, 19, 36, 0.25)";
          ctx.beginPath();
          ctx.ellipse(en.x, sy + 2, 11, 5, 0, 0, Math.PI * 2);
          ctx.fill();

          let frame = "pirate_gunner_walk_0";
          if (en.type === "gunner") {
            frame = en.hurtTimer > 0 ? "pirate_gunner_hurt" : (en.fireTimer < 0.22 ? "pirate_gunner_shoot" : this.atlas.getAnimationFrame("pirate_gunner_walk", en.animTimer));
          } else if (en.type === "cutlass") {
            frame = en.hurtTimer > 0 ? "pirate_cutlass_hurt" : (Math.hypot(this.player.x - en.x, this.player.y - en.y) < 38 ? "pirate_cutlass_slash" : this.atlas.getAnimationFrame("pirate_cutlass_run", en.animTimer));
          } else if (en.type === "bomber") {
            frame = en.hurtTimer > 0 ? "pirate_bomber_hurt" : (en.fireTimer < 0.25 ? "pirate_bomber_throw" : this.atlas.getAnimationFrame("pirate_bomber_walk", en.animTimer));
          } else if (en.type === "sniper") {
            frame = en.hurtTimer > 0 ? "pirate_sniper_hurt" : (en.fireTimer < 0.18 ? "pirate_sniper_shoot" : (en.glintTimer > 0 ? "pirate_sniper_aim" : "pirate_sniper_hide"));
          } else if (en.type === "shield") {
            frame = en.hurtTimer > 0 ? "pirate_shield_hurt" : (en.shieldOpen ? "pirate_shield_open" : this.atlas.getAnimationFrame("pirate_shield_walk", en.animTimer));
          } else if (en.type === "rowboat") {
            frame = en.fireTimer < 0.25 ? "pirate_boat_fire" : this.atlas.getAnimationFrame("pirate_boat_row", en.animTimer);
          } else if (en.type === "cannon") {
            frame = en.fireTimer < 0.22 ? "cannon_fire" : "cannon_idle";
          } else if (en.type === "crab") {
            frame = this.atlas.getAnimationFrame("crab_walk", en.animTimer);
          }

          this.atlas.drawFrame(ctx, frame, en.x, sy, { scale: 1.15, flash: en.hurtTimer > 0 });
          if (en.glintTimer > 0) {
            ctx.fillStyle = "#ffe96b";
            ctx.beginPath();
            ctx.arc(en.x + 6, sy - 16, 4, 0, Math.PI * 2);
            ctx.fill();
          }
          if (en.stunTimer > 0) {
            ctx.fillStyle = "#a8d8f8";
            ctx.fillText("💫", en.x - 6, sy - 28);
          }
        },
      });
    }

    // Bosses
    for (const boss of this.bosses) {
      if (boss.dead && boss.bossId !== 6) continue;
      const sy = boss.y - this.cameraY;
      drawList.push({
        sortY: boss.y,
        draw: () => {
          ctx.fillStyle = "rgba(23, 19, 36, 0.32)";
          ctx.beginPath();
          ctx.ellipse(boss.x, sy + 4, boss.radius * 0.9, 8, 0, 0, Math.PI * 2);
          ctx.fill();

          let frame = `${boss.key}_walk_0`;
          if (boss.dead && boss.bossId === 6) {
            frame = "boss6_defeat";
          } else if (boss.hurtTimer > 0) {
            frame = `${boss.key}_hurt`;
          } else if (boss.chargeTimer > 0 && boss.bossId === 6) {
            frame = "boss6_charge";
          } else if (boss.attackAnimTimer > 0) {
            frame = boss.bossId === 6 ? "boss6_cannon" : `${boss.key}_attack`;
          } else {
            frame = this.atlas.getAnimationFrame(`${boss.key}_walk`, boss.animTimer);
          }
          this.atlas.drawFrame(ctx, frame, boss.x, sy, {
            scale: boss.bossId === 6 ? 1.25 : 1.3,
            flash: boss.hurtTimer > 0,
          });
        },
      });
    }

    // Player Popeye (or S.S. Spinach Tug-Skiff)
    if (this.player) {
      const p = this.player;
      const sy = p.y - this.cameraY;
      drawList.push({
        sortY: p.y,
        draw: () => {
          if (p.invulnTimer > 0 && p.spinachTimer <= 0 && Math.floor(this.globalTime * 18) % 2 === 0) {
            ctx.globalAlpha = 0.45;
          }
          ctx.fillStyle = "rgba(23, 19, 36, 0.28)";
          ctx.beginPath();
          ctx.ellipse(p.x, sy + 2, 13, 6, 0, 0, Math.PI * 2);
          ctx.fill();

          if (p.skiffHp > 0) {
            const skiffFrame = p.shootPoseTimer > 0
              ? "skiff_shoot"
              : (p.skiffHp === 1 ? this.atlas.getAnimationFrame("skiff_ride", p.walkTimer).replace("ride", "dmg") : this.atlas.getAnimationFrame("skiff_ride", p.walkTimer));
            this.atlas.drawFrame(ctx, skiffFrame, p.x, sy + 4, { scale: 1.15 });
          } else {
            const superPrefix = p.spinachTimer > 0 ? "super" : "popeye";
            let frame;
            if (p.hurtTimer > 0 && p.spinachTimer <= 0) {
              frame = "popeye_hurt";
            } else if (p.dashTimer > 0) {
              frame = this.atlas.getAnimationFrame("popeye_dash", this.globalTime);
            } else if (this.stageClearTimer > 0) {
              frame = this.atlas.getAnimationFrame("popeye_victory", this.globalTime);
            } else if (p.shootPoseTimer > 0) {
              if (p.lastFireAngle < -10) frame = `${superPrefix}_shoot_left`;
              else if (p.lastFireAngle > 10) frame = `${superPrefix}_shoot_right`;
              else frame = `${superPrefix}_shoot_up`;
            } else {
              frame = this.atlas.getAnimationFrame(`${superPrefix}_walk`, p.walkTimer);
            }
            this.atlas.drawFrame(ctx,frame,p.x,sy,{scale:1.2,outfit:this.profile.outfit,colors:SUITS[this.profile.outfit]?.colors});
          }
          ctx.globalAlpha = 1;
        },
      });
    }

    drawList.sort((a, b) => a.sortY - b.sortY);
    for (const item of drawList) item.draw();

    // Projectiles & bombs above actors
    for (const b of this.playerBullets) {
      this.atlas.drawFrame(ctx, b.sprite, b.x, b.y - this.cameraY, { scale: 0.9, anchorY: 0.5 });
    }
    for (const eb of this.enemyBullets) {
      this.atlas.drawFrame(ctx, eb.sprite, eb.x, eb.y - this.cameraY, { scale: 0.95, anchorY: 0.5 });
    }
    for (const bm of this.bombs) {
      const tNorm = Math.min(1, bm.timer / bm.duration);
      const bx = bm.startX + (bm.targetX - bm.startX) * tNorm;
      const arc = Math.sin(tNorm * Math.PI) * 44;
      const by = bm.startY + (bm.targetY - bm.startY) * tNorm - arc;
      // Target danger shadow on beach
      ctx.save();
      ctx.strokeStyle = tNorm > 0.7 ? "#ff3b28" : "rgba(255, 196, 64, 0.8)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bm.targetX, bm.targetY - this.cameraY, bm.radius * (0.35 + tNorm * 0.65), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      const bFrame = Math.floor(bm.timer * 10) % 2 ? "proj_bomb_1" : "proj_bomb_0";
      this.atlas.drawFrame(ctx, bFrame, bx, by - this.cameraY, { scale: 1.0, anchorY: 0.5 });
    }
  }

  _renderAtmosphereOverlays(ctx) {
    const theme = this.stageContent.def.theme;
    if (theme.tint) {
      ctx.fillStyle = theme.tint;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    }
    // Sweeping lighthouse cone in Stage 4!
    if (theme.lighthouse) {
      const sweep = Math.sin(this.globalTime * 0.9) * 0.65;
      ctx.save();
      ctx.translate(450, 120);
      ctx.rotate(Math.PI + sweep);
      const grad = ctx.createRadialGradient(0, 0, 10, 0, 0, 420);
      grad.addColorStop(0, "rgba(255, 244, 175, 0.25)");
      grad.addColorStop(1, "rgba(255, 244, 175, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 420, -0.24, 0.24);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // Stage boss health bar overlay on canvas top
    if (this.state === "BOSS_FIGHT" && this.bosses.length > 0) {
      const totalHp = this.bosses.reduce((s, b) => s + Math.max(0, b.hp), 0);
      const totalMax = this.bosses.reduce((s, b) => s + b.maxHp, 0);
      const ratio = Math.max(0, Math.min(1, totalHp / Math.max(1, totalMax)));
      const stInfo = t(this.lang, `stages.${stageSlot(this.campaign.stage)-1}`);
      ctx.save();
      ctx.fillStyle = "rgba(14, 24, 34, 0.84)";
      ctx.fillRect(50, 14, 380, 26);
      ctx.strokeStyle = "#d9a441";
      ctx.lineWidth = 2;
      ctx.strokeRect(50, 14, 380, 26);
      ctx.fillStyle = "#c9382b";
      ctx.fillRect(54, 29, 372 * ratio, 7);
      ctx.fillStyle = "#f9ecd2";
      ctx.font = "bold 11px 'Cinzel', serif";
      ctx.textAlign = "center";
      ctx.fillText(stInfo?.bossName || "BOSS", 240, 25);
      ctx.restore();
    }
  }
}
