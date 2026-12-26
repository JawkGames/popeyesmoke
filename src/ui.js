import {
  SHOP_SUPPLIES,
  SHOP_UPGRADES,
  SKILL_UNLOCK_BY_STAGE,
  WEAPON_ORDER,
  WEAPONS,
} from "./config.js";
import { t } from "./i18n.js";
import { ex } from './extra-i18n.js';
import { stageSlot,circuitOf } from './stages.js';
import { SUITS,PERKS,adCost,buySuit,buyPerk,daily,claimChest } from './profile.js';
const activeState=s=>['PLAYING','BOSS_FIGHT','BOSS_INTRO'].includes(s);
const xWanted=(lang,n,name)=>ex(lang,'resumeStage')+' '+n+' · '+name;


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
    this.profileTab="wardrobe";this.toastTimer=null;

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
    document.getElementById("btn-lang").addEventListener("click",()=>this.openLanguage());
    document.querySelectorAll("[data-lang]").forEach(btn=>btn.addEventListener("click",()=>{if(engine.ads.busy)return;engine.setLanguage(btn.dataset.lang);document.getElementById("modal-language").classList.add("hidden")}));
    document.getElementById("btn-privacy").addEventListener("click",()=>engine.ads.privacy());
    document.getElementById("btn-fullscreen").addEventListener("click",()=>this.fullscreen());
    document.getElementById("btn-continue-campaign").addEventListener("click",()=>engine.resumeCampaign());
    for(const [id,tab] of [["btn-open-wardrobe","wardrobe"],["btn-open-perks","perks"],["btn-open-daily","daily"]])
      document.getElementById(id).addEventListener("click",()=>this.openProfile(tab));
    document.querySelectorAll("[data-profile]").forEach(btn=>btn.addEventListener("click",()=>this.openProfile(btn.dataset.profile)));
    document.getElementById("btn-reward-revive").addEventListener("click",()=>this.checkReward(()=>engine.rewardRevive()));
    document.getElementById("btn-pause-spinach").addEventListener("click",()=>this.checkReward(()=>engine.rewardSpinach()));
    document.getElementById("btn-victory-continue").addEventListener("click",()=>engine.continueVoyage());
    document.getElementById("btn-victory-double").addEventListener("click",()=>this.checkReward(()=>engine.rewardDouble()));
    document.getElementById("btn-shop-double").addEventListener("click",()=>this.checkReward(()=>engine.rewardDouble()));
    document.getElementById("btn-shop-gold").addEventListener("click",()=>this.checkReward(()=>engine.rewardShopGold()));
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

    // Multi-touch controls: pointer capture and independent per-lane ownership.
    const touchBar=document.getElementById("touch-bar"),moves=new Map(),fires=new Map();
    const syncMove=()=>{let x=0,y=0;for(const d of moves.values()){x+=d.x;y+=d.y;}const n=Math.max(1,Math.hypot(x,y));engine.input.setVirtualMove(x/n,y/n)};
    const syncFire=()=>{for(const lane of ['left','up','right'])engine.input.setVirtualFire(lane,[...fires.values()].some(q=>q.lane===lane))};
    const release=(map,e,sync)=>{const q=map.get(e.pointerId);map.delete(e.pointerId);if(q&&!Array.from(map.values()).some(v=>v.el===q.el))q.el.classList.remove('active');sync()};
    const accept=()=>activeState(engine.state)&&!engine.ads.busy;
    for(const btn of touchBar.querySelectorAll("[data-move]")){
      const [x,y]=btn.dataset.move.split(',').map(Number);
      btn.setAttribute('aria-label',x<0?'Move left':x>0?'Move right':y<0?'Move up':'Move down');
      btn.addEventListener('pointerdown',e=>{e.preventDefault();if(!accept())return;btn.setPointerCapture?.(e.pointerId);moves.set(e.pointerId,{x,y,el:btn});btn.classList.add('active');syncMove()});
      for(const name of ['pointerup','pointercancel','lostpointercapture'])btn.addEventListener(name,e=>release(moves,e,syncMove));
    }
    for(const btn of touchBar.querySelectorAll("[data-fire]")){
      const lane=btn.dataset.fire;
      btn.addEventListener('pointerdown',e=>{e.preventDefault();if(!accept())return;btn.setPointerCapture?.(e.pointerId);fires.set(e.pointerId,{lane,el:btn});btn.classList.add('active');syncFire()});
      for(const name of ['pointerup','pointercancel','lostpointercapture'])btn.addEventListener(name,e=>release(fires,e,syncFire));
    }
    touchBar.querySelectorAll('[data-key]').forEach(btn=>btn.addEventListener('pointerdown',e=>{e.preventDefault();if(accept())engine.input.triggerAction(btn.dataset.key)}));
    this.resetTouch=()=>{moves.clear();fires.clear();touchBar.querySelectorAll('.active').forEach(e=>e.classList.remove('active'));engine.input.clear?.();syncMove();syncFire()};
    window.addEventListener('blur',()=>this.resetTouch());
    // Periodic mini-sprite preview animator (portraits, title, shop, atlas inspector)
    setInterval(() => this._animateMiniPreviews(), 150);
  }

  message(text){const el=document.getElementById('reward-toast');el.textContent=text;el.classList.remove('hidden');clearTimeout(this.toastTimer);this.toastTimer=setTimeout(()=>el.classList.add('hidden'),2500);}
  async checkReward(fn){
    if(this.engine.ads.busy)return false;
    let success=false;
    try{success=await fn()}catch{success=false}
    if(!success)this.message(ex(this.engine.lang,'adError'));
    else this.audio.playSfx('powerup');
    return success;
  }
  adLabel(){return (this.engine.ads.webTest?'TEST · ':'▶ ')+ex(this.engine.lang,'ad');}
  async fullscreen(){
    if(window.Capacitor?.isNativePlatform?.())return;
    try{
      if(document.fullscreenElement){screen.orientation?.unlock?.();await document.exitFullscreen?.()}
      else {await document.documentElement.requestFullscreen?.();await screen.orientation?.lock?.('portrait')}
    }catch{}
  }
  pauseForModal(){
    if(activeState(this.engine.state)&&!this.engine.ads.busy)this.engine.togglePause();
    this.resetTouch?.();
  }
  openLanguage(){
    if(this.engine.ads.busy)return;
    this.pauseForModal();
    document.getElementById('language-title').textContent=ex(this.engine.lang,'language');
    document.querySelectorAll('[data-lang]').forEach(btn=>btn.classList.toggle('active',btn.dataset.lang===this.engine.lang));
    const privacy=document.getElementById('btn-privacy');privacy.textContent=ex(this.engine.lang,'privacy');privacy.classList.toggle('hidden',!this.engine.ads.privacyRequired);
    document.getElementById('modal-language').classList.remove('hidden');
  }
  openProfile(tab){
    if(this.engine.ads.busy)return;
    this.pauseForModal();
    this.profileTab=tab;this.renderProfile();
    document.getElementById('modal-profile').classList.remove('hidden');
  }
  renderProfile(){
    const e=this.engine,p=e.profile,lang=e.lang,x=k=>ex(lang,k),tab=this.profileTab,wrap=document.getElementById('profile-content');
    document.getElementById('profile-title').textContent=x(tab);
    document.getElementById('profile-wallet').textContent='◉ '+p.coins+'  ·  '+x('bank');
    document.querySelectorAll('[data-profile]').forEach(btn=>{btn.textContent=x(btn.dataset.profile);btn.classList.toggle('active',btn.dataset.profile===tab)});
    document.getElementById('profile-error').textContent=x('adInfo');
    wrap.replaceChildren();
    const addBtn=(card,label,fn,reward=false,off=false)=>{const b=document.createElement('button');b.type='button';b.className=reward?'btn-reward':'btn-parchment';b.textContent=label;b.disabled=off;b.onclick=()=>{if(!e.ads.busy)fn()};card.append(b);return b};
    const card=(title,src,symbol)=>{const el=document.createElement('div');el.className='profile-card';if(src){const im=document.createElement('img');im.src=src;im.alt=title;el.append(im)}else if(symbol){const span=document.createElement('span');span.className='perk-symbol';span.textContent=symbol;el.append(span)}const h=document.createElement('strong');h.textContent=title;el.append(h);return el};
    const note=(el,msg)=>{const p=document.createElement('p');p.textContent=msg;el.append(p)};
    const finish=()=>{e.persistProfile();this.renderProfile();this.syncAll(e)};
    const buy=(fn)=>{if(fn())finish();else this.message(x('notEnough'))};
    const earn=async(fn)=>{if(await this.checkReward(()=>e.ads.showRewarded())){if(fn())finish()}};
    if(tab==='wardrobe'){
      const grid=document.createElement('div');grid.className='profile-grid';
      SUITS.forEach((s,i)=>{const c=card(s.name,'assets/ui/suit'+i+'.webp');const own=p.owned.includes(i);
        if(own)addBtn(c,p.outfit===i?x('equipped'):x('equip'),()=>buy(()=>buySuit(p,i)),false,p.outfit===i);
        else{addBtn(c,'◉ '+s.cost,()=>buy(()=>buySuit(p,i)),false,p.coins<s.cost);
          addBtn(c,this.adLabel()+' '+(p.watches[i]||0)+'/'+adCost(s.cost),()=>earn(()=>buySuit(p,i,true)),true);}
        grid.append(c);
      });wrap.append(grid);
    }else if(tab==='perks'){
      const grid=document.createElement('div');grid.className='profile-grid';
      PERKS.forEach(q=>{const c=card(x(q.id),null,q.symbol),lv=p.perks[q.id]||0,cost=q.cost[lv];note(c,x('level')+' '+lv+' / '+q.cost.length);
        if(cost){addBtn(c,'◉ '+cost,()=>buy(()=>buyPerk(p,q.id)),false,p.coins<cost);addBtn(c,this.adLabel()+' '+(p.perkWatches[q.id]||0)+'/3',()=>earn(()=>buyPerk(p,q.id,true)),true)}
        else addBtn(c,x('max'),()=>{},false,true);
        grid.append(c);
      });wrap.append(grid);
    }else{
      const d=daily(p),c=card(x('daily'),'assets/ui/chest.webp');c.classList.add('daily-card');note(c,x('dailyDesc'));
      addBtn(c,d.free?x('claimed'):'◉ 100 · '+x('claim'),()=>buy(()=>claimChest(p)),false,d.free);
      addBtn(c,d.ads>=3?x('claimed'):this.adLabel()+' · ◉ 150 ('+d.ads+'/3)',()=>earn(()=>claimChest(p,true)),true,d.ads>=3);wrap.append(c);
    }
  }

  _drawSpriteBox(canvas, frameName, scale = 2, outfit = 0) {
    if (!canvas || !this.atlas.ready) return;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    this.atlas.drawFrame(ctx, frameName, canvas.width / 2, canvas.height / 2, {
      scale,
      anchorX: 0.5,
      anchorY: 0.5, outfit, colors:SUITS[outfit]?.colors,
    });
  }

  _animateMiniPreviews() {
    if (!this.atlas.ready || !this.engine) return;
    this._previewTimer += 0.15;
    const tSec = this._previewTimer;

    // HUD portrait
    const isSuper = this.engine.player?.spinachTimer > 0;
    const portraitFrame = this.atlas.getAnimationFrame(isSuper ? "super_walk" : "popeye_walk", tSec);
    this._drawSpriteBox(this.el.portraitCanvas,portraitFrame,1.7,this.engine.profile.outfit);

    // Title hero preview
    if (!this.el.modalTitle.classList.contains("hidden")) {
      const tf = this.atlas.getAnimationFrame("popeye_victory", tSec);
      this._drawSpriteBox(document.getElementById("title-hero-preview"),tf,2.2,this.engine.profile.outfit);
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
    document.getElementById("btn-lang").textContent = "🌐 "+lang.toUpperCase();

    // Title screen labels
    document.getElementById("title-tagline").textContent = t(lang, "title.tagline");
    document.getElementById("title-desc").textContent = t(lang, "title.desc");
    document.getElementById("lbl-difficulty").textContent = t(lang, "title.difficultyLabel");
    const x=k=>ex(lang,k);
    document.getElementById("btn-start-game").textContent=x('newCampaign');
    const resume=document.getElementById("btn-continue-campaign");
    resume.textContent=x('continueCampaign')+(engine.profile.checkpoint?' · '+x('resumeStage')+' '+engine.profile.checkpoint.campaign.stage:'');
    resume.classList.toggle('hidden',!engine.profile.checkpoint);
    document.getElementById("btn-open-wardrobe").textContent='⚓ '+x('wardrobe');
    document.getElementById("btn-open-perks").textContent='✦ '+x('perks');
    document.getElementById("btn-open-daily").textContent='🎁 '+x('daily');
    document.getElementById("title-wallet").textContent='◉ '+engine.profile.coins+' · '+x('bank');
    document.getElementById("title-outfit").src='assets/ui/suit'+engine.profile.outfit+'.webp';
    document.getElementById("title-tagline").textContent=x('endless');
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
    document.body.dataset.gameState=st;
    const touch=document.getElementById('touch-bar');touch.inert=!activeState(st);
    if(!activeState(st))this.resetTouch?.();
    if (st === "TITLE") {
      this.el.modalTitle.classList.remove("hidden");
    } else if (st === "WANTED") {
      this._renderWantedModal(engine);
      this.el.modalWanted.classList.remove("hidden");
    } else if (st === "BOSS_INTRO") {
      const stInfo=t(lang,`stages.${stageSlot(engine.campaign.stage)-1}`);
      document.getElementById("boss-intro-sub").textContent = t(lang, "hud.bossIncoming");
      document.getElementById("boss-intro-name").textContent = stInfo.bossName;
      document.getElementById("boss-intro-taunt").textContent = stInfo.bossTaunt;
      document.getElementById("boss-intro-reply").textContent = stInfo.popeyeReply;
      this.el.bossIntroBanner.classList.remove("hidden");
    } else if (st === "SHOP") {
      this._renderShopModal(engine);
      this.el.modalShop.classList.remove("hidden");
    } else if (st === "PAUSED") {
      const spin=document.getElementById('btn-pause-spinach');spin.querySelector('span').textContent=x('spinach');
      spin.disabled=engine.pauseSpinUsed||!engine.player||engine.player.spinach>=100;
      document.getElementById("pause-title").textContent = t(lang, "pause.title");
      document.getElementById("btn-resume").textContent = t(lang, "pause.resumeBtn");
      document.getElementById("btn-pause-atlas").textContent = t(lang, "pause.atlasBtn");
      document.getElementById("btn-pause-restart").textContent = t(lang, "pause.restartBtn");
      document.getElementById("btn-pause-quit").textContent = t(lang, "pause.quitBtn");
      this.el.modalPause.classList.remove("hidden");
    } else if (st === "GAMEOVER") {
      const rev=document.getElementById('btn-reward-revive');rev.querySelector('span').textContent=x('revive');rev.disabled=engine.reviveUsed;
      document.getElementById("gameover-title").textContent = t(lang, "gameover.title");
      document.getElementById("gameover-sub").textContent = t(lang, "gameover.subtitle");
      document.getElementById("gameover-summary").textContent = `${t(lang, "hud.score")}: ${Math.round(engine.campaign.score)} • ${t(lang, "hud.stage")} ${engine.campaign.stage}`;
      document.getElementById("btn-retry-stage").textContent = t(lang, "gameover.retryStageBtn");
      document.getElementById("btn-restart-all").textContent = t(lang, "gameover.restartBtn");
      document.getElementById("btn-gameover-menu").textContent = t(lang, "gameover.menuBtn");
      this.el.modalGameover.classList.remove("hidden");
    } else if (st === "VICTORY") {
      document.getElementById("victory-title").textContent=circuitOf(engine.campaign.stage)===0?t(lang,"victory.title"):x("milestone");
      document.getElementById("btn-victory-continue").textContent=x("voyage");
      const db=document.getElementById("btn-victory-double");db.querySelector("span").textContent=engine.stageDoubled?x("claimed"):x("double")+" · ◉ "+engine.stageCoinAward;db.disabled=engine.stageDoubled||!engine.stageCoinAward;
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
    const stIdx=stageSlot(engine.campaign.stage)-1;
    const stInfo = t(lang, `stages.${stIdx}`);
    document.getElementById("wanted-header").textContent = t(lang, "wanted.header");
    document.getElementById("wanted-stage-name").textContent=xWanted(lang,engine.campaign.stage,stInfo.name);
    document.getElementById("wanted-boss-name").textContent = stInfo.bossName;
    document.getElementById("lbl-wanted-bounty").textContent = t(lang, "wanted.bountyLabel");
    document.getElementById("wanted-bounty-val").textContent = `${stInfo.bossBounty} PTS`;
    document.getElementById("lbl-wanted-terrain").textContent = t(lang, "wanted.terrainLabel");
    document.getElementById("wanted-terrain-val").textContent = stInfo.terrain;
    document.getElementById("wanted-boss-taunt").textContent = stInfo.bossTaunt;
    document.getElementById("wanted-tip").textContent = t(lang, "wanted.bonusTip");
    document.getElementById("btn-launch-stage").textContent = t(lang, "wanted.launchBtn");
    const bossFrame=`boss${stageSlot(engine.campaign.stage)}_walk_0`;
    this._drawSpriteBox(document.getElementById("wanted-boss-preview"), bossFrame, stageSlot(engine.campaign.stage)===6 ? 1.3 : 1.7);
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
    const db=document.getElementById('btn-shop-double');db.querySelector('span').textContent=engine.stageDoubled?ex(lang,'claimed'):ex(lang,'double')+' · ◉ '+engine.stageCoinAward;db.disabled=engine.stageDoubled||!engine.stageCoinAward;
    const gb=document.getElementById('btn-shop-gold');gb.querySelector('span').textContent=ex(lang,'extraGold')+' ('+(c.adSupplies?.gold||0)+'/2)';gb.disabled=(c.adSupplies?.gold||0)>=2;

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
      const buy=row.querySelector("button");
      const actions=document.createElement("div");actions.className="shop-action-col";
      row.append(actions);actions.append(buy);
      buy.addEventListener("click",()=>{if(engine.buyShopUpgrade(u.id,false)){this.audio.playSfx("powerup");this._renderShopModal(engine);this.syncHud(engine)}else this.message(ex(lang,'notEnough'))});
      if(!isMax){const ad=document.createElement('button');ad.type='button';ad.className='btn-reward';ad.textContent=this.adLabel()+' '+(c.adUpgrades?.[u.id]||0)+'/3';ad.onclick=async()=>{if(await this.checkReward(()=>engine.rewardShopUpgrade(u.id))){this._renderShopModal(engine);this.syncHud(engine)}};actions.append(ad);}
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
        c.ammo[wId]=Math.min(999,(c.ammo[wId]||0)+w.ammoPack);
        c.activeWeapon = wId;
        engine.checkpoint("shop");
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
        (sup.id === "wantedScroll" && c.wantedActive)||(sup.id==="extraLife"&&c.lives>=20);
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
        if (sup.id === "extraLife") c.lives=Math.min(20,c.lives+1);
        engine.checkpoint("shop");
        this.audio.playSfx("powerup");
        this._renderShopModal(engine);
        this.syncHud(engine);
      });
      arsWrap.appendChild(row);
    }
  }

  openStory() {
    if(this.engine.ads.busy)return;this.pauseForModal();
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
    if(this.engine.ads.busy)return;this.pauseForModal();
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
    if(this.engine.ads.busy)return;this.pauseForModal();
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
                <td>${r.stage}</td>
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
    if(this.engine.ads.busy)return;this.pauseForModal();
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
      engine.audio.mode,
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
      p ? [p.hp, p.maxHp, p.skiffHp, Math.round(p.spinach), p.stageBoots, p.stageSpyglass, Math.round(engine.cameraY/12)] : null,
      p ? [Math.ceil(p.skillCooldowns.dash), Math.ceil(p.skillCooldowns.smoke), Math.ceil(p.skillCooldowns.broadside)] : null,
    ]);
    if (hash === this._lastHudHash) return;
    this._lastHudHash = hash;

    const mute=document.getElementById("btn-mute"),mode=engine.audio.mode||0;
    mute.textContent=['🔊','♪̸','🔇'][mode];mute.title=ex(lang,['soundAll','soundFx','soundOff'][mode]);mute.setAttribute('aria-label',mute.title);
    this.el.stage.textContent=String(c.stage);
    this.el.score.textContent = Math.round(c.score).toLocaleString();
    this.el.highScore.textContent = engine.getBestScore().toLocaleString();
    this.el.gold.textContent = `${c.gold} G`;
    this.el.lives.textContent = `×${c.lives}`;
    this.el.combo.textContent = `x${c.combo.toFixed(1)}`;
    this.el.wantedBadge.classList.toggle("hidden", !c.wantedActive);

    // Hearts
    const hp=p?p.hp:3+(c.upgrades.maxHp||0)+(c.permanent?.maxHp||0);
    const maxHp=p?p.maxHp:3+(c.upgrades.maxHp||0)+(c.permanent?.maxHp||0);
    let heartsHtml = "";
    for (let i = 0; i < maxHp; i++) {
      heartsHtml += `<span class="${i < hp ? "heart-full" : "heart-empty"}">♥</span>`;
    }
    this.el.hearts.innerHTML=heartsHtml;
    document.getElementById("mobile-health").textContent="♥ "+Math.ceil(hp)+"/"+maxHp+" ×"+c.lives;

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
    document.getElementById("mobile-spinach").textContent="🥬 "+spinVal+"%";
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
    document.getElementById("mobile-voyage").textContent="⚓ "+prog+"%";
    const w=WEAPONS[c.activeWeapon],weaponLabel=document.getElementById("mobile-weapon");
    weaponLabel.textContent="◆"+w.slot+" "+(w.infinite?"∞":(c.ammo[w.id]||0));weaponLabel.title=t(lang,`weapons.${w.id}.name`);
    const keyMap={Space:'spinach',ShiftLeft:'dash',KeyF:'smoke',KeyG:'broadside'};
    for(const [code,k] of Object.entries(keyMap)){
      const btn=document.querySelector(`#touch-bar [data-key="${code}"]`);if(!btn)continue;
      const unlocked=c.unlockedSkills[k],cd=p?.skillCooldowns?.[k]||0;
      const ready=unlocked&&p&&(k==='spinach'?p.spinach>=100&&p.spinachTimer<=0:cd<=0);
      btn.disabled=!unlocked;btn.classList.toggle('skill-ready',Boolean(ready));
      btn.title=t(lang,`skills.${k}.name`)+(cd>0?' '+Math.ceil(cd)+'s':'');btn.setAttribute('aria-label',btn.title);
    }

    // Rebuild the controls only when their own state changes; camera movement alone does not churn DOM.
    const weaponHash=JSON.stringify([lang,c.activeWeapon,c.ammo]);
    if(weaponHash!==this._lastWeaponHash){
    this._lastWeaponHash=weaponHash;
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
    }

    // Skills list
    const skillHash=JSON.stringify([lang,c.unlockedSkills,p?[Math.ceil(p.skillCooldowns.dash),Math.ceil(p.skillCooldowns.smoke),Math.ceil(p.skillCooldowns.broadside)]:null]);
    if(skillHash!==this._lastSkillHash){this._lastSkillHash=skillHash;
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
