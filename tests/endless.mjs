import assert from 'node:assert/strict';
import { stageSlot,stageTier,stageDefinition,stageDifficulty,buildStageContent } from '../src/stages.js';
import { DIFFICULTIES } from '../src/config.js';
import { GameEngine } from '../src/engine.js';
import { createPlayer,computePlayerStats } from '../src/entities.js';
import { normalize,buySuit,buyPerk,claimChest,adCost,SUITS,validCheckpoint,gain } from '../src/profile.js';

for(let n=1;n<=1200;n++){
 const c=buildStageContent(n),c2=buildStageContent(n);
 assert.equal(c.def.id,stageSlot(n));assert.equal(c.def.length,c2.def.length);
 assert.deepEqual(c.waves,c2.waves);assert.deepEqual(c.obstacles,c2.obstacles);
 assert(c.waves.length>=10&&c.waves.length<40);
 assert(c.waves.every(w=>w.enemies.length>=2&&w.enemies.length<=8));
 assert(c.obstacles.every(ob=>ob.x>0&&ob.x<480&&ob.y>0&&ob.y<c.def.length));
 for(let y=0;y<=c.def.length;y+=40){const s=c.def.getShore(y);assert(s.rightWaterStart-s.leftWaterEnd>180,'passable shoreline at '+n)}
 const d=stageDifficulty(DIFFICULTIES.normal,n);assert(d.enemyHpMult<=1.24&&d.enemySpeedMult<=1.19);
}
assert.equal(stageSlot(6),6);assert.equal(stageSlot(7),1);
assert(stageTier(1000000)<1.001);assert.notDeepEqual(buildStageContent(1).waves,buildStageContent(7).waves);
assert.equal(stageDefinition(6).boss.hp,145);

const profile=normalize(null);gain(profile,320);
assert(buySuit(profile,1));assert.equal(profile.outfit,1);assert.equal(profile.coins,0);
for(let i=0;i<adCost(SUITS[2].cost)-1;i++)assert(buySuit(profile,2,true));
assert(!profile.owned.includes(2));assert(buySuit(profile,2,true));assert(profile.owned.includes(2));
for(let i=0;i<2;i++)assert(buyPerk(profile,'speed',true));
assert.equal(profile.perks.speed,0);assert(buyPerk(profile,'speed',true));assert.equal(profile.perks.speed,1);
assert(claimChest(profile,false,'day1'));assert(!claimChest(profile,false,'day1'));
for(let i=0;i<3;i++)assert(claimChest(profile,true,'day1'));assert(!claimChest(profile,true,'day1'));assert(claimChest(profile,false,'day2'));

const store=new Map();globalThis.localStorage={getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)};
const noop=()=>{};
const input={consumePress:()=>false,endFrame:noop,clear:noop,getMoveVector:()=>({x:0,y:0}),getFireLanes:()=>({left:false,up:false,right:false,angles:[]}),mouseFire:{rightJustDown:false}};
const audio={unlock:noop,startBgm:noop,stopBgm:noop,playSfx:noop,toggleMute:noop};
const ui={syncAll:noop,syncHud:noop,showSkillUnlock:noop};
const canvas={getContext:()=>({imageSmoothingEnabled:false})};
let ok=false,calls=0;const ads={busy:false,showRewarded:async()=>{calls++;return ok},showRewardedInterstitial:async()=>{calls++;return ok},maybeInterstitial:async()=>false};
const engine=new GameEngine({canvas,atlas:{ready:false},input,audio,ui,adService:ads});
engine.prepareStage(6,false);
engine.player.spinach=20;engine._finishStageProgression();
assert.equal(engine.state,'VICTORY');assert(engine.ngPlusUnlocked);assert.equal(engine.profile.best,6);
const first=engine.profile.coins;engine._finishStageProgression();assert.equal(engine.profile.coins,first,'no duplicate stage award');
assert.equal(await engine.rewardDouble(),false,'no reward without SDK confirmation');assert.equal(engine.profile.coins,first);
ok=true;assert(await engine.rewardDouble());assert.equal(engine.profile.coins,first*2);assert(!await engine.rewardDouble());
assert(engine.continueVoyage());assert.equal(engine.state,'SHOP');
const before=engine.campaign.upgrades.speed;for(let i=0;i<3;i++)assert(await engine.rewardShopUpgrade('speed'));assert.equal(engine.campaign.upgrades.speed,before+1);
assert(await engine.rewardShopGold());assert(await engine.rewardShopGold());assert(!await engine.rewardShopGold());
const cp=validCheckpoint(engine.profile.checkpoint);assert.equal(cp.campaign.adSupplies.gold,2);
const restored=new GameEngine({canvas,atlas:{ready:false},input,audio,ui,adService:ads});
assert(restored.resumeCampaign());assert.equal(restored.state,'SHOP');assert(!await restored.rewardShopGold(),'daily cap persisted across restore');
assert(await restored.advanceFromShop());assert.equal(restored.campaign.stage,7);assert.equal(restored.state,'WANTED');
restored.launchStage();restored.player.hp=1;restored.player.invulnTimer=0;restored.campaign.lives=1;restored.damagePlayer(1);
assert.equal(restored.state,'GAMEOVER');ok=false;assert(!await restored.rewardRevive());assert.equal(restored.state,'GAMEOVER');
ok=true;assert(await restored.rewardRevive());assert.equal(restored.state,'PLAYING');assert.equal(restored.campaign.lives,1);assert(!await restored.rewardRevive());
const player=createPlayer({...restored.campaign,permanent:{speed:3,maxHp:2,magnet:3}},3400);assert(player.maxHp>3);
const stats=computePlayerStats(player,{...restored.campaign,permanent:{speed:3,maxHp:2,magnet:3}});assert(stats.moveSpeed>160&&stats.magnetRadius>60);
console.log('1,200 deterministic endless coastal voyages, bounded enemy density, milestone continuity, persistent profile, cap/reward/revive/upgrade regression OK');
