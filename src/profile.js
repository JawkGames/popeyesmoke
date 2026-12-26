import { DIFFICULTIES, WEAPONS, SHOP_UPGRADES } from './config.js';
const KEY='popeyesmoke_profile_v2';
export const SUITS=[
 {id:'classic',name:'Classic',cost:0,colors:null},
 {id:'captain',name:'Captain',cost:320,colors:[[247,233,196],[255,250,226],[196,181,142],[38,99,142],[25,51,80]]},
 {id:'deckhand',name:'Deckhand',cost:480,colors:[[23,128,122],[74,192,170],[18,82,83],[52,93,115],[31,61,81]]},
 {id:'fisher',name:'Fisher',cost:660,colors:[[169,45,39],[239,100,72],[111,31,28],[71,94,126],[39,60,91]]},
 {id:'spinach',name:'Spinach',cost:840,colors:[[42,151,66],[101,217,105],[27,94,42],[55,106,71],[30,72,44]]},
 {id:'night',name:'Night',cost:1200,colors:[[91,51,126],[156,91,196],[51,33,79],[40,83,126],[26,40,78]]}
];
export const PERKS=[{id:'speed',cost:[240,460,780],symbol:'»'},{id:'maxHp',cost:[360,750],symbol:'♥'},{id:'magnet',cost:[180,420,680],symbol:'◎'}];
export const bounded=(n,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=0?Math.min(n,max):0;
function base(){return {coins:0,best:0,owned:[0],outfit:0,watches:{},perks:{speed:0,maxHp:0,magnet:0},perkWatches:{},daily:{day:'',free:false,ads:0},checkpoint:null};}
export function normalize(raw){
 const p=base();try{const x=typeof raw==='string'?JSON.parse(raw):raw;if(!x||typeof x!=='object')return p;
 p.coins=bounded(x.coins);p.best=bounded(x.best);
 p.owned=[...new Set([0,...(Array.isArray(x.owned)?x.owned.filter(i=>Number.isInteger(i)&&i>=0&&i<SUITS.length):[])])];p.outfit=p.owned.includes(x.outfit)?x.outfit:0;
 for(let i=1;i<SUITS.length;i++)p.watches[i]=bounded(x.watches?.[i],adCost(SUITS[i].cost));
 for(const q of PERKS){p.perks[q.id]=bounded(x.perks?.[q.id],q.cost.length);p.perkWatches[q.id]=bounded(x.perkWatches?.[q.id],2);}
 p.daily={day:typeof x.daily?.day==='string'?x.daily.day:'',free:x.daily?.free===true,ads:bounded(x.daily?.ads,3)};
 p.checkpoint=validCheckpoint(x.checkpoint);
 }catch{}return p;
}
export function loadProfile(){let s;try{s=localStorage.getItem(KEY)}catch{}return normalize(s);}
export function saveProfile(profile){try{localStorage.setItem(KEY,JSON.stringify(profile))}catch{}}
export function validCheckpoint(data){
 if(!data||!['stage','shop','victory'].includes(data.phase)||!data.campaign||typeof data.campaign!=='object')return null;
 const x=data.campaign,stage=bounded(x.stage);if(stage<1||!DIFFICULTIES[x.difficulty])return null;
 const c={...x,stage,difficulty:x.difficulty,score:bounded(x.score),gold:bounded(x.gold),lives:Math.max(1,bounded(x.lives,20)),
  upgrades:{},ammo:{pistol:Infinity},unlockedSkills:{spinach:true},adUpgrades:{},adSupplies:{},carryOverSpinach:Math.min(100,Math.max(0,Number(x.carryOverSpinach)||0)),
  activeWeapon:WEAPONS[x.activeWeapon]?x.activeWeapon:'pistol',carryOverSkiff:x.carryOverSkiff===true,
  combo:1,comboTimer:0,wantedActive:x.wantedActive===true};
 for(const u of SHOP_UPGRADES){c.upgrades[u.id]=bounded(x.upgrades?.[u.id],u.maxLevel);c.adUpgrades[u.id]=bounded(x.adUpgrades?.[u.id],2);}
 c.adSupplies.gold=bounded(x.adSupplies?.gold,2);
 for(const id of Object.keys(WEAPONS)){if(id!=='pistol')c.ammo[id]=bounded(x.ammo?.[id],999);}
 if(!WEAPONS[c.activeWeapon].infinite&&!c.ammo[c.activeWeapon])c.activeWeapon='pistol';
 for(const k of ['dash','smoke','ricochet','broadside','overload'])c.unlockedSkills[k]=x.unlockedSkills?.[k]===true;
 const reward=bounded(data.award,500);
 return {phase:data.phase,campaign:c,award:reward,doubled:data.doubled===true};
}
export const adCost=cost=>Math.max(2,Math.min(5,Math.ceil(cost/350)));
export function gain(p,n){p.coins=Math.min(Number.MAX_SAFE_INTEGER,p.coins+bounded(n));}
export function buySuit(p,i,ad=false){
 if(!Number.isInteger(i)||!SUITS[i])return false;
 if(p.owned.includes(i)){if(ad)return false;p.outfit=i;return true;}
 if(ad){p.watches[i]=bounded(p.watches[i])+1;if(p.watches[i]<adCost(SUITS[i].cost))return true;}
 else{if(p.coins<SUITS[i].cost)return false;p.coins-=SUITS[i].cost;}
 p.owned.push(i);p.outfit=i;return true;
}
export function buyPerk(p,id,ad=false){
 const q=PERKS.find(q=>q.id===id),lv=bounded(p.perks[id]),cost=q?.cost[lv];
 if(!cost)return false;
 if(ad){p.perkWatches[id]=bounded(p.perkWatches[id])+1;if(p.perkWatches[id]<3)return true;}
 else{if(p.coins<cost)return false;p.coins-=cost;}
 p.perks[id]=lv+1;p.perkWatches[id]=0;return true;
}
export function dayKey(d=new Date()){return [d.getFullYear(),d.getMonth()+1,d.getDate()].join('-');}
export function daily(p,day=dayKey()){if(p.daily.day!==day)p.daily={day,free:false,ads:0};return p.daily;}
export function claimChest(p,ad=false,day=dayKey()){
 const d=daily(p,day);if(ad){if(d.ads>=3)return false;d.ads++;gain(p,150);}
 else{if(d.free)return false;d.free=true;gain(p,100);}return true;
}
export function stageAward(n){return 90+Math.min(220,bounded(n)*7);}
