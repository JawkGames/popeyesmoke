import assert from 'node:assert/strict';
const listeners=new Map();let granted=true,behavior='early',shown=0,block=false,platform='android';
const plugin={
 async initialize(){},async requestConsentInfo(){return {canRequestAds:granted}},
 async prepareInterstitial(){},async prepareRewardVideoAd(){},async prepareRewardInterstitialAd(){},
 async addListener(name,fn){listeners.set(name,fn);return {remove:()=>listeners.delete(name)}},
 async showRewardVideoAd(){shown++;if(behavior==='earned')listeners.get('onRewardedVideoAdReward')?.({amount:1});listeners.get('onRewardedVideoAdDismissed')?.()}
};
globalThis.window={Capacitor:{isNativePlatform:()=>true,getPlatform:()=>platform,Plugins:{AdMob:plugin}}};
globalThis.location={search:''};
const {ads}=await import('../src/ads.js');await ads.init({block:(r,on)=>block=on});
assert.equal(await ads.showRewarded(),false);assert.equal(block,false);
behavior='earned';assert.equal(await ads.showRewarded(),true);assert.equal(shown,2);assert.equal(block,false);
granted=false;const denied=await import('../src/ads.js?denied');await denied.ads.init(null);assert.equal(await denied.ads.showRewarded(),false);assert.equal(shown,2);
platform='ios';const ios=await import('../src/ads.js?ios');await ios.ads.init(null);assert.equal(await ios.ads.showRewarded(),false);assert.equal(shown,2);
console.log('Android consent and earned SDK event required; early-dismiss and iOS without registered units deny rewards.');
