import {
  SHOP_SUPPLIES,
  SHOP_UPGRADES,
  SKILL_UNLOCK_BY_STAGE,
  WEAPON_ORDER,
  WEAPONS,
} from "./config.js";
import { t } from "./i18n.js";

export class GameUI {
  constructor({ atlas, audio }) {
    this.atlas = atlas;
    this.audio = audio;
    this.engine = null;
    this.selectedDiff = "normal";
    this.atlasGroup = "all";
    this.atlasSelectedId = "popeye";
    this.atlasZoom = 1;
    this.atlasShowGrid = true;
    this._previewTimer = 0;
    this._lastHudHash = "";

    this.el = {
      gameTitle: document.getElementById("ui-game-title"),
      gameSub: document.getElementById("ui-game-sub"),
      stage: document.getElementById("hud-stage"),
      score: document.getElementById("hud-score"),
      highScore: document.getElementById("hud-highscore"),
      gold: document.getElementById("hud-gold"),
      lives: document.getElementById("hud-lives"),
      hearts: document.getElementById("hud-hearts"),
      skiffWrap: document.getElementById("hud-skiff-wrap"),
      skiffPips: document.getElementById("hud-skiff-pips"),
      spinachPct: document.getElementById("hud-spinach-pct"),
      spinachBar: document.getElementById("hud-spinach-bar"),
      pipsSpeed: document.getElementById("pips-speed"),
      pipsFireRate: document.getElementById("pips-firerate"),
      pipsRange: document.getElementById("pips-range"),
      laneLeft: document.getElementById("lane-left"),
      laneUp: document.getElementById("lane-up"),
      laneRight: document.getElementById("lane-right"),
      voyagePct: document.getElementById("hud-voyage-pct"),
      voyageBar: document.getElementById("hud-voyage-bar"),
      combo: document.getElementById("hud-combo"),
      wantedBadge: document.getElementById("hud-wanted-badge"),
      weaponList: document.getElementById("hud-weapon-list"),
      skillList: document.getElementById("hud-skill-list"),
      portraitCanvas: document.getElementById("hud-portrait"),

      bossIntroBanner: document.getElementById("boss-intro-banner"),
      modalTitle: document.getElementById("modal-title"),
      modalWanted: document.getElementById("modal-wanted"),
      modalSkill: document.getElementById("modal-skill"),
      modalPause: document.getElementById("modal-pause"),
      modalGameover: document.getElementById("modal-gameover"),
      modalVictory: document.getElementById("modal-victory"),
      modalStory: document.getElementById("modal-story"),
      modalShop: document.getElementById("modal-shop"),
      modalAtlas: document.getElementById("modal-atlas"),
      modalGuide: document.getElementById("modal-guide"),
      modalScores: document.getElementById("modal-scores"),
    };
  }

  bind(engine) {
    this.engine = engine;

    // Header actions
    document.getElementById("btn-lang").addEventListener("click", () => {
      engine.setLanguage(engine.lang === "tr" ? "en" : "tr");
    });
    document.getElementById("btn-mute").addEventListener("click", () => {
      this.audio.unlock();
      this.audio.toggleMute();
      this.syncHud(engine);
    });
    document.getElementById("btn-pause").addEventListener("click", () => engine.togglePause());
    document.getElementById("btn-atlas-top").addEventListener("click", () => this.openAtlas());

    // Title buttons
    document.getElementById("diff-pills").addEventListener("click", (e) => {
      const btn = e.target.closest(".diff-btn");
      if (!btn || btn.disabled) return;
      this.selectedDiff = btn.dataset.diff;
      this.syncDiffButtons();
    });
    document.getElementById("btn-start-game").addEventListener("click", () => {
      engine.startNewCampaign(this.selectedDiff);
    });
    document.getElementById("btn-open-story").addEventListener("click", () => this.openStory());
    document.getElementById("btn-open-atlas").addEventListener("click", () => this.openAtlas());
    document.getElementById("btn-open-guide").addEventListener("click", () => this.openGuide());
    document.getElementById("btn-open-scores").addEventListener("click", () => this.openScores());

    // Story modal
    document.getElementById("btn-story-start").addEventListener("click", () => {
      this.el.modalStory.classList.add("hidden");
      engine.startNewCampaign(this.selectedDiff);
    });

    // Wanted launch
    document.getElementById("btn-launch-stage").addEventListener("click", () => {
      engine.launchStage();
    });

    // Skill unlock continue -> Shop
    document.getElementById("btn-skill-continue").addEventListener("click", () => {
      engine.openShop();
    });

    // Shop next stage
    document.getElementById("btn-shop-next").addEventListener("click", () => {
      engine.advanceFromShop();
    });

    // Pause actions
    document.getElementById("btn-resume").addEventListener("click", () => engine.togglePause());
    document.getElementById("btn-pause-atlas").addEventListener("click", () => this.openAtlas());
    document.getElementById("btn-pause-restart").addEventListener("click", () => {
      engine.startNewCampaign(engine.campaign.difficulty);
    });
    document.getElementById("btn-pause-quit").addEventListener("click", () => engine.returnToTitle());

    // Game Over actions
    document.getElementById("btn-retry-stage").addEventListener("click", () => engine.retryCurrentStage());
    document.getElementById("btn-restart-all").addEventListener("click", () => {
      engine.startNewCampaign(engine.campaign.difficulty);
    });
    document.getElementById("btn-gameover-menu").addEventListener("click", () => engine.returnToTitle());

    // Victory actions
    document.getElementById("btn-victory-again").addEventListener("click", () => {
      engine.startNewCampaign(engine.campaign.difficulty);
    });
    document.getElementById("btn-victory-menu").addEventListener("click", () => engine.returnToTitle());

    // Close X buttons
    document.querySelectorAll("[data-close]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.getElementById(btn.dataset.close)?.classList.add("hidden");
      });
    });

    // Atlas controls
    document.getElementById("atlas-grid-toggle").addEventListener("change", (e) => {
      this.atlasShowGrid = e.target.checked;
      this.renderAtlasSheet();
    });
    document.querySelectorAll(".atlas-zoom-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.atlasZoom = parseFloat(btn.dataset.zoom || "1");
        document.querySelectorAll(".atlas-zoom-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        this.renderAtlasSheet();
      });
    });

    // Touch controls
    const touchBar = document.getElementById("touch-bar");
    touchBar.querySelectorAll("[data-move]").forEach((btn) => {
      const [mx, my] = btn.dataset.move.split(",").map(Number);
      const on = (e) => {
        e.preventDefault();
        engine.input.setVirtualMove(mx, my);
      };
      const off = (e) => {
        e.preventDefault();
        engine.input.setVirtualMove(0, 0);
      };
      btn.addEventListener("pointerdown", on);
      btn.addEventListener("pointerup", off);
      btn.addEventListener("pointercancel", off);
      btn.addEventListener("pointerleave", off);
    });
    touchBar.querySelectorAll("[data-fire]").forEach((btn) => {
      const lane = btn.dataset.fire;
      btn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        engine.input.setVirtualFire(lane, true);
      });
      const off = (e) => {
        e.preventDefault();
        engine.input.setVirtualFire(lane, false);
      };
      btn.addEventListener("pointerup", off);
      btn.addEventListener("pointercancel", off);
      btn.addEventListener("pointerleave", off);
    });
    touchBar.querySelectorAll("[data-key]").forEach((btn) => {
      btn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        engine.input.triggerAction(btn.dataset.key);
      });
    });

    // Periodic mini-sprite preview animator (portraits, title, shop, atlas inspector)
    setInterval(() => this._animateMiniPreviews(), 150);
  }

  _drawSpriteBox(canvas, frameName, scale = 2) {
    if (!canvas || !this.atlas.ready) return;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    this.atlas.drawFrame(ctx, frameName, canvas.width / 2, canvas.height / 2, {
      scale,
      anchorX: 0.5,
      anchorY: 0.5,
    });
  }

  _animateMiniPreviews() {
    if (!this.atlas.ready || !this.engine) return;
    this._previewTimer += 0.15;
    const tSec = this._previewTimer;

    // HUD portrait
    const isSuper = this.engine.player?.spinachTimer > 0;
    const portraitFrame = this.atlas.getAnimationFrame(isSuper ? "super_walk" : "popeye_walk", tSec);
    this._drawSpriteBox(this.el.portraitCanvas, portraitFrame, 1.7);

    // Title hero preview
    if (!this.el.modalTitle.classList.contains("hidden")) {
      const tf = this.atlas.getAnimationFrame("popeye_victory", tSec);
      this._drawSpriteBox(document.getElementById("title-hero-preview"), tf, 2.2);
    }

    // Shop Wimpy
    if (!this.el.modalShop.classList.contains("hidden")) {
      const wf = this.atlas.getAnimationFrame("wimpy_wave", tSec);
      this._drawSpriteBox(document.getElementById("shop-wimpy-canvas"), wf, 1.7);
    }

    // Victory Popeye + Olive
    if (!this.el.modalVictory.classList.contains("hidden")) {
      this._drawSpriteBox(
        document.getElementById("victory-popeye-canvas"),
        this.atlas.getAnimationFrame("popeye_victory", tSec),
        2.0
      );
      this._drawSpriteBox(
        document.getElementById("victory-olive-canvas"),
        this.atlas.getAnimationFrame("olive_happy", tSec),
        2.0
      );
    }

    // Atlas inspector animated frame loop
    if (!this.el.modalAtlas.classList.contains("hidden")) {
      const entry = this.atlas.data?.catalog?.find((c) => c.id === this.atlasSelectedId);
      if (entry?.previewFrames?.length) {
        const frameName = entry.previewFrames[Math.floor(tSec * 3.5) % entry.previewFrames.length];
        const f = this.atlas.getFrame(frameName);
        const scale = f && f.w >= 64 ? 1.3 : (f && f.w >= 48 ? 1.7 : 2.4);
        this._drawSpriteBox(document.getElementById("atlas-preview-canvas"), frameName, scale);
      }
    }
  }

  syncDiffButtons() {
    const lang = this.engine?.lang || "tr";
    const ng = this.engine?.ngPlusUnlocked;
    const bNorm = document.getElementById("btn-diff-normal");
    const bHard = document.getElementById("btn-diff-hard");
    const bNm = document.getElementById("btn-diff-nightmare");
    bNorm.textContent = t(lang, "title.diffNormal");
    bHard.textContent = t(lang, "title.diffHard");
    bNm.textContent = ng ? t(lang, "title.diffNightmare") : t(lang, "title.diffNightmareLocked");
    bNm.disabled = !ng;
    if (!ng && this.selectedDiff === "nightmare") this.selectedDiff = "normal";

    document.querySelectorAll(".diff-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.diff === this.selectedDiff);
    });
  }

  syncAll(engine) {
    const lang = engine.lang;

    // Static text labels
    this.el.gameTitle.textContent = t(lang, "gameTitle");
    this.el.gameSub.textContent = t(lang, "subtitle");
    document.getElementById("lbl-stage").textContent = t(lang, "hud.stage");
    document.getElementById("lbl-score").textContent = t(lang, "hud.score");
    document.getElementById("lbl-highscore").textContent = t(lang, "hud.highScore");
    document.getElementById("lbl-gold").textContent = t(lang, "hud.gold");
    document.getElementById("lbl-lives").textContent = t(lang, "hud.lives");
    document.getElementById("lbl-skiff").textContent = t(lang, "hud.skiff");
    document.getElementById("lbl-spinach").textContent = t(lang, "hud.spinach");
    document.getElementById("lbl-speed").textContent = t(lang, "hud.speed");
    document.getElementById("lbl-firerate").textContent = t(lang, "hud.fireRate");
    document.getElementById("lbl-range").textContent = t(lang, "hud.range");
    document.getElementById("lbl-firelanes").textContent = t(lang, "hud.fireLanes");
    document.getElementById("txt-lane-left").textContent = t(lang, "hud.laneLeft");
    document.getElementById("txt-lane-up").textContent = t(lang, "hud.laneUp");
    document.getElementById("txt-lane-right").textContent = t(lang, "hud.laneRight");
    document.getElementById("lbl-voyage").textContent = t(lang, "hud.voyage");
    document.getElementById("lbl-weapons-head").textContent = t(lang, "hud.weapons");
    document.getElementById("lbl-skills-head").textContent = t(lang, "hud.skills");
    document.getElementById("hud-wanted-badge").textContent = t(lang, "hud.wantedActive");
    document.getElementById("btn-atlas-top").textContent = t(lang, "hud.atlasBtn");
    document.getElementById("btn-lang").textContent = lang.toUpperCase();

    // Title screen labels
    document.getElementById("title-tagline").textContent = t(lang, "title.tagline");
    document.getElementById("title-desc").textContent = t(lang, "title.desc");
    document.getElementById("lbl-difficulty").textContent = t(lang, "title.difficultyLabel");
    document.getElementById("btn-start-game").textContent = t(lang, "title.startBtn");
    document.getElementById("btn-open-story").textContent = t(lang, "title.storyBtn");
    document.getElementById("btn-open-atlas").textContent = t(lang, "title.atlasBtn");
    document.getElementById("btn-open-guide").textContent = t(lang, "title.guideBtn");
    document.getElementById("btn-open-scores").textContent = t(lang, "title.scoresBtn");
    this.syncDiffButtons();

    // Hide all viewport overlays first
    this.el.modalTitle.classList.add("hidden");
    this.el.modalWanted.classList.add("hidden");
    this.el.modalSkill.classList.add("hidden");
    this.el.modalPause.classList.add("hidden");
    this.el.modalGameover.classList.add("hidden");
    this.el.modalVictory.classList.add("hidden");
    this.el.bossIntroBanner.classList.add("hidden");
    this.el.modalShop.classList.add("hidden");

    const st = engine.state;
    if (st === "TITLE") {
      this.el.modalTitle.classList.remove("hidden");
    } else if (st === "WANTED") {
      this._renderWantedModal(engine);
      this.el.modalWanted.classList.remove("hidden");
    } else if (st === "BOSS_INTRO") {
      const stInfo = t(lang, `stages.${engine.campaign.stage - 1}`);
      document.getElementById("boss-intro-sub").textContent = t(lang, "hud.bossIncoming");
      document.getElementById("boss-intro-name").textContent = stInfo.bossName;
      document.getElementById("boss-intro-taunt").textContent = stInfo.bossTaunt;
      document.getElementById("boss-intro-reply").textContent = stInfo.popeyeReply;
      this.el.bossIntroBanner.classList.remove("hidden");
    } else if (st === "SHOP") {
      this._renderShopModal(engine);
      this.el.modalShop.classList.remove("hidden");
    } else if (st === "PAUSED") {
      document.getElementById("pause-title").textContent = t(lang, "pause.title");
      document.getElementById("btn-resume").textContent = t(lang, "pause.resumeBtn");
      document.getElementById("btn-pause-atlas").textContent = t(lang, "pause.atlasBtn");
      document.getElementById("btn-pause-restart").textContent = t(lang, "pause.restartBtn");
      document.getElementById("btn-pause-quit").textContent = t(lang, "pause.quitBtn");
      this.el.modalPause.classList.remove("hidden");
    } else if (st === "GAMEOVER") {
      document.getElementById("gameover-title").textContent = t(lang, "gameover.title");
      document.getElementById("gameover-sub").textContent = t(lang, "gameover.subtitle");
      document.getElementById("gameover-summary").textContent = `${t(lang, "hud.score")}: ${Math.round(engine.campaign.score)} • ${t(lang, "hud.stage")} ${engine.campaign.stage}/6`;
      document.getElementById("btn-retry-stage").textContent = t(lang, "gameover.retryStageBtn");
      document.getElementById("btn-restart-all").textContent = t(lang, "gameover.restartBtn");
      document.getElementById("btn-gameover-menu").textContent = t(lang, "gameover.menuBtn");
      this.el.modalGameover.classList.remove("hidden");
    } else if (st === "VICTORY") {
      document.getElementById("victory-title").textContent = t(lang, "victory.title");
      document.getElementById("victory-sub").textContent = t(lang, "victory.subtitle");
      const ngEl = document.getElementById("victory-ngplus");
      ngEl.textContent = t(lang, "victory.unlockNgPlus");
      ngEl.classList.toggle("hidden", !engine.ngPlusUnlocked);
      document.getElementById("victory-summary").textContent = `${t(lang, "hud.score")}: ${Math.round(engine.campaign.score)} • ${t(lang, "hud.gold")}: ${engine.campaign.gold}`;
      document.getElementById("btn-victory-again").textContent = t(lang, "victory.playAgainBtn");
      document.getElementById("btn-victory-menu").textContent = t(lang, "victory.menuBtn");
      this.el.modalVictory.classList.remove("hidden");
    }

    this._lastHudHash = "";
    this.syncHud(engine);
  }

  _renderWantedModal(engine) {
    const lang = engine.lang;
    const stIdx = engine.campaign.stage - 1;
    const stInfo = t(lang, `stages.${stIdx}`);
    document.getElementById("wanted-header").textContent = t(lang, "wanted.header");
    document.getElementById("wanted-stage-name").textContent = stInfo.name;
    document.getElementById("wanted-boss-name").textContent = stInfo.bossName;
    document.getElementById("lbl-wanted-bounty").textContent = t(lang, "wanted.bountyLabel");
    document.getElementById("wanted-bounty-val").textContent = `${stInfo.bossBounty} PTS`;
    document.getElementById("lbl-wanted-terrain").textContent = t(lang, "wanted.terrainLabel");
    document.getElementById("wanted-terrain-val").textContent = stInfo.terrain;
    document.getElementById("wanted-boss-taunt").textContent = stInfo.bossTaunt;
    document.getElementById("wanted-tip").textContent = t(lang, "wanted.bonusTip");
    document.getElementById("btn-launch-stage").textContent = t(lang, "wanted.launchBtn");
    const bossFrame = `boss${engine.campaign.stage}_walk_0`;
    this._drawSpriteBox(document.getElementById("wanted-boss-preview"), bossFrame, engine.campaign.stage === 6 ? 1.3 : 1.7);
  }

  showSkillUnlock(engine, unlock) {
    const lang = engine.lang;
    this.syncAll(engine);
    document.getElementById("skill-unlock-badge").textContent = t(lang, "skillUnlock.badge");
    document.getElementById("skill-unlock-name").textContent = t(lang, `skills.${unlock.id}.name`);
    document.getElementById("skill-unlock-key").textContent = t(lang, `skills.${unlock.id}.key`);
    document.getElementById("skill-unlock-desc").textContent = t(lang, `skills.${unlock.id}.desc`);
    document.getElementById("btn-skill-continue").textContent = t(lang, "skillUnlock.continueBtn");
    this._drawSpriteBox(document.getElementById("skill-unlock-icon"), unlock.icon, 1.8);
    this.el.modalSkill.classList.remove("hidden");
  }

  _renderShopModal(engine) {
    const lang = engine.lang;
    const c = engine.campaign;
    document.getElementById("shop-title").textContent = t(lang, "shop.title");
    document.getElementById("shop-quote").textContent = t(lang, "shop.quote");
    document.getElementById("lbl-shop-gold").textContent = t(lang, "shop.goldLabel");
    document.getElementById("shop-gold-val").textContent = `${c.gold} G`;
    document.getElementById("shop-upgrades-tab").textContent = t(lang, "shop.upgradesTab");
    document.getElementById("shop-arsenal-tab").textContent = t(lang, "shop.arsenalTab");
    document.getElementById("btn-shop-next").textContent = t(lang, "shop.nextStageBtn");

    const upgWrap = document.getElementById("shop-upgrades-list");
    upgWrap.innerHTML = "";
    for (const u of SHOP_UPGRADES) {
      const lv = c.upgrades[u.id] || 0;
      const isMax = lv >= u.maxLevel;
      const cost = u.baseCost + lv * u.stepCost;
      const canBuy = !isMax && c.gold >= cost;

      const row = document.createElement("div");
      row.className = "shop-item";
      row.innerHTML = `
        <canvas width="36" height="36" class="pixel-canvas"></canvas>
        <div class="shop-item-info">
          <div class="shop-item-name">${t(lang, `shop.items.${u.id}.name`)} (${lv}/${u.maxLevel})</div>
          <div class="shop-item-desc">${t(lang, `shop.items.${u.id}.desc`)}</div>
        </div>
        <button type="button" class="shop-buy-btn" ${canBuy ? "" : "disabled"}>
          ${isMax ? t(lang, "shop.ownedMax") : `${cost} G`}
        </button>
      `;
      this._drawSpriteBox(row.querySelector("canvas"), u.icon, 1);
      row.querySelector("button").addEventListener("click", () => {
        if (c.gold < cost || lv >= u.maxLevel) return;
        c.gold -= cost;
        c.upgrades[u.id] = lv + 1;
        this.audio.playSfx("powerup");
        this._renderShopModal(engine);
        this.syncHud(engine);
      });
      upgWrap.appendChild(row);
    }

    const arsWrap = document.getElementById("shop-arsenal-list");
    arsWrap.innerHTML = "";
    // Weapons ammo packs
    for (const wId of WEAPON_ORDER) {
      const w = WEAPONS[wId];
      if (w.infinite) continue;
      const cost = w.shopCost;
      const canBuy = c.gold >= cost;
      const row = document.createElement("div");
      row.className = "shop-item";
      row.innerHTML = `
        <canvas width="36" height="36" class="pixel-canvas"></canvas>
        <div class="shop-item-info">
          <div class="shop-item-name">${t(lang, `shop.items.${wId}.name`)} (${c.ammo[wId] || 0})</div>
          <div class="shop-item-desc">${t(lang, `shop.items.${wId}.desc`)}</div>
        </div>
        <button type="button" class="shop-buy-btn" ${canBuy ? "" : "disabled"}>${cost} G</button>
      `;
      this._drawSpriteBox(row.querySelector("canvas"), w.icon, 1);
      row.querySelector("button").addEventListener("click", () => {
        if (c.gold < cost) return;
        c.gold -= cost;
        c.ammo[wId] = (c.ammo[wId] || 0) + w.ammoPack;
        c.activeWeapon = wId;
        this.audio.playSfx("powerup");
        this._renderShopModal(engine);
        this.syncHud(engine);
      });
      arsWrap.appendChild(row);
    }

    // Supplies (Skiff, Spinach Can, Wanted Scroll, Extra Life)
    for (const sup of SHOP_SUPPLIES) {
      if (sup.id === "burger") continue; // Full HP is restored between stages automatically!
      const alreadyOwned =
        (sup.id === "skiff" && c.carryOverSkiff) ||
        (sup.id === "spinachCan" && c.carryOverSpinach >= 100) ||
        (sup.id === "wantedScroll" && c.wantedActive);
      const canBuy = !alreadyOwned && c.gold >= sup.cost;

      const row = document.createElement("div");
      row.className = "shop-item";
      row.innerHTML = `
        <canvas width="36" height="36" class="pixel-canvas"></canvas>
        <div class="shop-item-info">
          <div class="shop-item-name">${t(lang, `shop.items.${sup.id}.name`)}</div>
          <div class="shop-item-desc">${t(lang, `shop.items.${sup.id}.desc`)}</div>
        </div>
        <button type="button" class="shop-buy-btn" ${canBuy ? "" : "disabled"}>
          ${alreadyOwned ? t(lang, "hud.ready") : `${sup.cost} G`}
        </button>
      `;
      this._drawSpriteBox(row.querySelector("canvas"), sup.icon, 1);
      row.querySelector("button").addEventListener("click", () => {
        if (!canBuy) return;
        c.gold -= sup.cost;
        if (sup.id === "skiff") c.carryOverSkiff = true;
        if (sup.id === "spinachCan") c.carryOverSpinach = 100;
        if (sup.id === "wantedScroll") c.wantedActive = true;
        if (sup.id === "extraLife") c.lives += 1;
        this.audio.playSfx("powerup");
        this._renderShopModal(engine);
        this.syncHud(engine);
      });
      arsWrap.appendChild(row);
    }
  }

  openStory() {
    const lang = this.engine.lang;
    document.getElementById("story-heading").textContent = t(lang, "story.heading");
    document.getElementById("btn-story-close").textContent = t(lang, "story.closeBtn");
    document.getElementById("btn-story-start").textContent = t(lang, "story.startFromStory");

    const wrap = document.getElementById("story-chapters");
    wrap.innerHTML = "";
    for (const ch of t(lang, "story.chapters")) {
      const card = document.createElement("div");
      card.className = "story-chapter-box";
      card.innerHTML = `
        <div class="story-chapter-head">
          <canvas width="44" height="44" class="pixel-canvas"></canvas>
          <h3>${ch.title}</h3>
        </div>
        <p>${ch.text}</p>
      `;
      this._drawSpriteBox(card.querySelector("canvas"), ch.sprite, 1.25);
      wrap.appendChild(card);
    }
    this.el.modalStory.classList.remove("hidden");
  }

  openGuide() {
    const lang = this.engine.lang;
    document.getElementById("guide-title").textContent = t(lang, "guide.title");
    document.getElementById("guide-tips-title").textContent = t(lang, "guide.tipsTitle");
    document.getElementById("btn-guide-close").textContent = t(lang, "guide.closeBtn");

    const tbl = document.getElementById("guide-table");
    tbl.innerHTML = "";
    for (const [label, val] of t(lang, "guide.rows")) {
      const r = document.createElement("div");
      r.className = "guide-row";
      r.innerHTML = `<strong>${label}</strong><span>${val}</span>`;
      tbl.appendChild(r);
    }

    const tips = document.getElementById("guide-tips-list");
    tips.innerHTML = "";
    for (const tip of t(lang, "guide.tips")) {
      const li = document.createElement("li");
      li.textContent = tip;
      tips.appendChild(li);
    }
    this.el.modalGuide.classList.remove("hidden");
  }

  openScores() {
    const lang = this.engine.lang;
    document.getElementById("scores-title").textContent = t(lang, "scores.title");
    document.getElementById("btn-scores-close").textContent = t(lang, "scores.closeBtn");
    const wrap = document.getElementById("scores-content");
    const list = this.engine.highScores;
    if (!list.length) {
      wrap.innerHTML = `<p class="parchment-desc">${t(lang, "scores.empty")}</p>`;
    } else {
      const cols = t(lang, "scores.cols");
      wrap.innerHTML = `
        <table class="scores-table">
          <thead><tr>${cols.map((c) => `<th>${c}</th>`).join("")}</tr></thead>
          <tbody>
            ${list
              .map(
                (r, idx) => `
              <tr>
                <td>${idx + 1}</td>
                <td>${r.name} ${r.won ? "👑" : ""}</td>
                <td>${r.score}</td>
                <td>${r.stage}/6</td>
                <td>${r.diff}</td>
              </tr>`
              )
              .join("")}
          </tbody>
        </table>
      `;
    }
    this.el.modalScores.classList.remove("hidden");
  }

  openAtlas() {
    const lang = this.engine.lang;
    document.getElementById("atlas-title").textContent = t(lang, "atlas.title");
    document.getElementById("atlas-subtitle").textContent = t(lang, "atlas.subtitle");
    document.getElementById("lbl-atlas-grid").textContent = t(lang, "atlas.gridToggle");
    document.getElementById("lbl-atlas-zoom").textContent = t(lang, "atlas.zoomLabel");

    const tabsWrap = document.getElementById("atlas-tabs");
    tabsWrap.innerHTML = "";
    const tabs = [
      ["all", t(lang, "atlas.tabAll")],
      ["heroes", t(lang, "atlas.tabHeroes")],
      ["pirates", t(lang, "atlas.tabPirates")],
      ["bosses", t(lang, "atlas.tabBosses")],
      ["items", t(lang, "atlas.tabItems")],
    ];
    for (const [id, label] of tabs) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `atlas-tab-btn ${this.atlasGroup === id ? "active" : ""}`;
      b.textContent = label;
      b.addEventListener("click", () => {
        this.atlasGroup = id;
        this.openAtlas();
      });
      tabsWrap.appendChild(b);
    }

    this.renderAtlasRoster();
    this.renderAtlasSheet();
    this.el.modalAtlas.classList.remove("hidden");
  }

  renderAtlasRoster() {
    const lang = this.engine.lang;
    const catalog = (this.atlas.data?.catalog || []).filter(
      (c) => this.atlasGroup === "all" || c.group === this.atlasGroup
    );
    if (!catalog.some((c) => c.id === this.atlasSelectedId) && catalog[0]) {
      this.atlasSelectedId = catalog[0].id;
    }

    const listWrap = document.getElementById("atlas-roster-list");
    listWrap.innerHTML = "";
    for (const item of catalog) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `atlas-entry ${item.id === this.atlasSelectedId ? "active" : ""}`;
      btn.innerHTML = `
        <canvas width="36" height="36" class="pixel-canvas"></canvas>
        <div>
          <div class="atlas-entry-title">${lang === "tr" ? item.nameTr : item.nameEn}</div>
          <div class="atlas-entry-sub">${lang === "tr" ? item.roleTr : item.roleEn}</div>
        </div>
      `;
      const f0 = item.previewFrames[0];
      const fMeta = this.atlas.getFrame(f0);
      this._drawSpriteBox(btn.querySelector("canvas"), f0, fMeta && fMeta.w >= 48 ? 0.65 : 1);
      btn.addEventListener("click", () => {
        this.atlasSelectedId = item.id;
        this.renderAtlasRoster();
        this.renderAtlasSheet();
      });
      listWrap.appendChild(btn);
    }

    const sel = (this.atlas.data?.catalog || []).find((c) => c.id === this.atlasSelectedId);
    if (sel) {
      document.getElementById("atlas-sel-name").textContent = lang === "tr" ? sel.nameTr : sel.nameEn;
      document.getElementById("atlas-sel-role").textContent = lang === "tr" ? sel.roleTr : sel.roleEn;
      document.getElementById("atlas-sel-hp").textContent = `HP / Stat: ${sel.hp}`;
      document.getElementById("atlas-sel-lore").textContent = lang === "tr" ? sel.loreTr : sel.loreEn;
    }
  }

  renderAtlasSheet() {
    if (!this.atlas.ready) return;
    const canvas = document.getElementById("atlas-sheet-canvas");
    const w = this.atlas.image.width;
    const h = this.atlas.image.height;
    canvas.width = Math.round(w * this.atlasZoom);
    canvas.height = Math.round(h * this.atlasZoom);
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(this.atlas.image, 0, 0, canvas.width, canvas.height);

    if (this.atlasShowGrid) {
      ctx.save();
      ctx.strokeStyle = "rgba(23, 19, 36, 0.22)";
      ctx.lineWidth = 1;
      for (const f of Object.values(this.atlas.data.frames)) {
        ctx.strokeRect(
          f.x * this.atlasZoom + 0.5,
          f.y * this.atlasZoom + 0.5,
          f.w * this.atlasZoom,
          f.h * this.atlasZoom
        );
      }
      ctx.restore();
    }

    // Highlight selected character's frames
    const sel = this.atlas.data.catalog.find((c) => c.id === this.atlasSelectedId);
    if (sel) {
      ctx.save();
      ctx.strokeStyle = "#d6463c";
      ctx.lineWidth = 2;
      for (const fname of sel.previewFrames) {
        const f = this.atlas.getFrame(fname);
        if (!f) continue;
        ctx.strokeRect(
          f.x * this.atlasZoom,
          f.y * this.atlasZoom,
          f.w * this.atlasZoom,
          f.h * this.atlasZoom
        );
      }
      ctx.restore();
    }
  }

  syncHud(engine) {
    const lang = engine.lang;
    const c = engine.campaign;
    const p = engine.player;

    // Reactive 3-way lane glow on every frame
    if (p) {
      const lanes = engine.input.getFireLanes(p.x, p.y - engine.cameraY);
      this.el.laneLeft.classList.toggle("active", lanes.left);
      this.el.laneUp.classList.toggle("active", lanes.up);
      this.el.laneRight.classList.toggle("active", lanes.right);
    } else {
      this.el.laneLeft.classList.remove("active");
      this.el.laneUp.classList.remove("active");
      this.el.laneRight.classList.remove("active");
    }

    const hash = JSON.stringify([
      lang,
      engine.audio.muted,
      c.stage,
      Math.round(c.score),
      engine.getBestScore(),
      c.gold,
      c.lives,
      c.activeWeapon,
      c.ammo,
      c.combo.toFixed(1),
      c.wantedActive,
      c.upgrades,
      c.unlockedSkills,
      p ? [p.hp, p.maxHp, p.skiffHp, Math.round(p.spinach), p.stageBoots, p.stageSpyglass, Math.round(engine.cameraY)] : null,
      p ? [Math.ceil(p.skillCooldowns.dash), Math.ceil(p.skillCooldowns.smoke), Math.ceil(p.skillCooldowns.broadside)] : null,
    ]);
    if (hash === this._lastHudHash) return;
    this._lastHudHash = hash;

    document.getElementById("btn-mute").textContent = engine.audio.muted ? "♪ OFF" : "♪ ON";
    this.el.stage.textContent = `${c.stage} / 6`;
    this.el.score.textContent = Math.round(c.score).toLocaleString();
    this.el.highScore.textContent = engine.getBestScore().toLocaleString();
    this.el.gold.textContent = `${c.gold} G`;
    this.el.lives.textContent = `×${c.lives}`;
    this.el.combo.textContent = `x${c.combo.toFixed(1)}`;
    this.el.wantedBadge.classList.toggle("hidden", !c.wantedActive);

    // Hearts
    const hp = p ? p.hp : 3 + (c.upgrades.maxHp || 0);
    const maxHp = p ? p.maxHp : 3 + (c.upgrades.maxHp || 0);
    let heartsHtml = "";
    for (let i = 0; i < maxHp; i++) {
      heartsHtml += `<span class="${i < hp ? "heart-full" : "heart-empty"}">♥</span>`;
    }
    this.el.hearts.innerHTML = heartsHtml;

    // Skiff Armor
    const skiffHp = p ? p.skiffHp : (c.carryOverSkiff ? 3 : 0);
    this.el.skiffWrap.classList.toggle("hidden", skiffHp <= 0);
    this.el.skiffPips.innerHTML = [0, 1, 2]
      .map((i) => `<span class="skiff-pip ${i < skiffHp ? "active" : ""}"></span>`)
      .join("");

    // Spinach meter
    const spinVal = p ? (p.spinachTimer > 0 ? 100 : Math.round(p.spinach)) : Math.round(c.carryOverSpinach || 0);
    this.el.spinachPct.textContent = p?.spinachTimer > 0 ? `${p.spinachTimer.toFixed(1)}s` : `${spinVal}%`;
    this.el.spinachBar.style.width = `${spinVal}%`;
    this.el.spinachBar.classList.toggle("full", spinVal >= 100);

    // Pips (Speed, FireRate, Range)
    this._renderPips(this.el.pipsSpeed, 6, c.upgrades.speed, p?.stageBoots || 0);
    this._renderPips(this.el.pipsFireRate, 5, c.upgrades.fireRate, 0);
    this._renderPips(this.el.pipsRange, 6, c.upgrades.range, p?.stageSpyglass || 0);

    // Voyage progress
    const totalLen = Math.max(1, (engine.stageContent?.def?.length || 3400) - 640);
    const prog = Math.max(0, Math.min(100, Math.round((1 - engine.cameraY / totalLen) * 100)));
    this.el.voyagePct.textContent = `${prog}%`;
    this.el.voyageBar.style.width = `${prog}%`;

    // Weapons list
    this.el.weaponList.innerHTML = "";
    for (const wId of WEAPON_ORDER) {
      const w = WEAPONS[wId];
      const ammo = w.infinite ? t(lang, "hud.infinite") : (c.ammo[wId] || 0);
      const isEmpty = !w.infinite && (c.ammo[wId] || 0) <= 0;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `weapon-btn ${c.activeWeapon === wId ? "active" : ""} ${isEmpty ? "empty" : ""}`;
      btn.innerHTML = `
        <span class="weapon-slot-num">${w.slot}</span>
        <span>${t(lang, `weapons.${wId}.short`)}</span>
        <span class="weapon-ammo">${ammo}</span>
      `;
      btn.addEventListener("click", () => engine.selectWeapon(wId));
      this.el.weaponList.appendChild(btn);
    }

    // Skills list
    const skillIds = ["spinach", "dash", "smoke", "ricochet", "broadside", "overload"];
    this.el.skillList.innerHTML = "";
    for (const sid of skillIds) {
      const unlocked = Boolean(c.unlockedSkills[sid]);
      const cd = p?.skillCooldowns?.[sid] || 0;
      const item = document.createElement("div");
      item.className = `skill-item ${unlocked ? "" : "locked"} ${cd > 0 ? "cooling" : ""}`;
      let statusTxt = t(lang, "hud.locked");
      if (unlocked) {
        if (sid === "ricochet" || sid === "overload") statusTxt = t(lang, "hud.passive");
        else if (cd > 0) statusTxt = `${Math.ceil(cd)}s`;
        else statusTxt = t(lang, "hud.ready");
      }
      item.innerHTML = `
        <span><strong>[${t(lang, `skills.${sid}.key`)}]</strong> ${t(lang, `skills.${sid}.name`)}</span>
        <span class="skill-status">${statusTxt}</span>
      `;
      this.el.skillList.appendChild(item);
    }
  }

  _renderPips(container, total, baseLv, stageBonus) {
    let html = "";
    for (let i = 0; i < total; i++) {
      let cls = "pip";
      if (i < baseLv) cls += " filled";
      else if (i < baseLv + stageBonus) cls += " stage-bonus";
      html += `<span class="${cls}"></span>`;
    }
    container.innerHTML = html;
  }
}
