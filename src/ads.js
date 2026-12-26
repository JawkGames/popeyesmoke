// AdMob reklam modülü (@capacitor-community/admob).
// - Uygulamada (Capacitor): gerçek geçiş / ödüllü / ödüllü geçiş reklamları.
// Tüm kimlikler config.js -> AD_CONFIG içinde tek merkezde.

import { AD_CONFIG } from './config.js';
const platform={isNativeApp:()=>Boolean(globalThis.window?.Capacitor?.isNativePlatform?.())};

const native=platform.isNativeApp()&&globalThis.window?.Capacitor?.getPlatform?.()==='android';
const webTest=!platform.isNativeApp()&&new URLSearchParams(globalThis.location?.search||'').get('testads')==='1';
const simulated=webTest;
const KINDS = {
  interstitial: {
    prepare: 'prepareInterstitial',
    dismissed: 'interstitialAdDismissed',
    show: 'showInterstitial',
    idKey: 'interstitialId',
    rewarded: false,
  },
  rewarded: {
    prepare: 'prepareRewardVideoAd',
    dismissed: 'onRewardedVideoAdDismissed',
    show: 'showRewardVideoAd',
    idKey: 'rewardedId',
    rewarded: true,
  },
  rewardedInterstitial: {
    prepare: 'prepareRewardInterstitialAd',
    dismissed: 'onRewardedInterstitialAdDismissed',
    show: 'showRewardInterstitialAd',
    idKey: 'rewardedInterstitialId',
    rewarded: true,
  },
};

class AdsManager {
  constructor() {
    this.initialized = false;
    this.loading = {};
    this.ready = {
      interstitial: false,
      rewarded: false,
      rewardedInterstitial: false,
    };
    this.busy = false;
    this.lastInterstitialAt = 0;
    this.lastRewardAt = 0;
    this.audio = null;
    this.webTest=webTest;
  }

  _plugin() {
    return (
      (window.Capacitor &&
        window.Capacitor.Plugins &&
        window.Capacitor.Plugins.AdMob) ||
      (window.capacitorAdMob && window.capacitorAdMob.AdMob) ||
      (window.capacitorStripe && window.capacitorStripe.AdMob) || // eklentinin IIFE paketi bu adı kullanıyor
      null
    );
  }

  async init(audio) {
    if (this.initialized) return;
    this.initialized = true;
    this.audio = audio || null;
    this.lastInterstitialAt = performance.now(); // açılışta hemen geçiş reklamı çıkmasın
    if (!native) return;
    const AdMob = this._plugin();
    if (!AdMob || !AD_CONFIG.appId) return;
    try {
      await AdMob.initialize({
        maxAdContentRating: AD_CONFIG.maxAdContentRating,
        initializeForTesting: AD_CONFIG.isTestMode,
      });
      let info = await AdMob.requestConsentInfo();
      if (info.isConsentFormAvailable && info.status === 'REQUIRED')
        info = await AdMob.showConsentForm();
      this.allowed = info?.canRequestAds===true;
      this.privacyRequired=info?.privacyOptionsRequirementStatus==='REQUIRED';
      if (!this.allowed) return;
      Object.keys(KINDS).forEach((k) => this._prepare(k));
    } catch (err) {
      console.warn('[ads] AdMob başlatılamadı:', err);
    }
  }

  _prepare(kind) {
    return (this.loading[kind] ??= this._load(kind).finally(
      () => delete this.loading[kind],
    ));
  }
  async _load(kind) {
    const AdMob = this._plugin();
    if (!native||!this.allowed||!AdMob || !AD_CONFIG.appId) return;
    const k = KINDS[kind];
    try {
      await AdMob[k.prepare]({
        adId: AD_CONFIG[k.idKey],
        isTesting: AD_CONFIG.isTestMode,
        npa:true,
      });
      this.ready[kind] = true;
    } catch (_) {
      this.ready[kind] = false;
    }
  }

  _muteGame(on){this.audio?.block('ad',on);}
  async _show(kind) {
    if(this.busy||(!webTest&&(!native||!this.allowed)))return false;
    this.busy=true;this._muteGame(true);
    const k=KINDS[kind];let ok=false,shown=false;
    try{
      if(webTest){
        // Explicit web QA only: visible label and cancelable fake ad; never a real advertisement.
        const box=document.createElement('div');
        box.setAttribute('role','dialog');box.style.cssText='position:fixed;inset:0;z-index:99;display:grid;place-items:center;background:#071f33ee;color:#fff;font:bold 20px system-ui';
        box.innerHTML='<div style="text-align:center;padding:24px"><p>WEB TEST · NO REAL AD</p><p>Reward simulation</p><button id="smoke-test-cancel" style="font:inherit;padding:12px 24px">Cancel</button></div>';
        document.body.append(box);
        ok=await new Promise(resolve=>{let finished=false;const finish=value=>{if(finished)return;finished=true;clearTimeout(timer);box.remove();resolve(value)};const timer=setTimeout(()=>finish(true),900);box.querySelector('button').onclick=()=>finish(false)});
        shown=ok;
      }else{
        const plugin=this._plugin();
        if(plugin){
          if(!this.ready[kind])await this._prepare(kind);
          if(this.ready[kind]){
            this.ready[kind]=false;
            let close,earned=false,timer;
            const closed=new Promise(resolve=>{close=resolve;timer=setTimeout(()=>close(false),180000)});
            const listeners=[];
            try{
              listeners.push(await plugin.addListener(k.dismissed,()=>{shown=true;close(true)}));
              listeners.push(await plugin.addListener(k.dismissed.replace('Dismissed','FailedToShow'),()=>close(false)));
              if(k.rewarded)listeners.push(await plugin.addListener(k.dismissed.replace('Dismissed','Reward'),()=>{earned=true}));
              // A resolved positive native reward is also a verified SDK reward. Dismissal by itself never grants.
              const result=plugin[k.show]().then(reward=>{if(k.rewarded&&Number(reward?.amount)>0)earned=true;}).catch(()=>close(false));
              if(await closed){if(k.rewarded)await Promise.race([result,new Promise(r=>setTimeout(r,600))]);ok=!k.rewarded||earned;}
            }finally{clearTimeout(timer);for(const h of listeners)try{await h.remove()}catch{}}
          }
        }
      }
    }catch{ok=false}
    finally{
      if(native)this._prepare(kind);
      this._muteGame(false);this.busy=false;
    }
    if(shown&&k.rewarded)this.lastRewardAt=performance.now();
    return ok;
  }

  async privacy(){
    if(!native||this.busy)return false;
    try{const p=this._plugin();if(!p)return false;await p.showPrivacyOptionsForm();const info=await p.requestConsentInfo();this.allowed=info?.canRequestAds===true;this.privacyRequired=info?.privacyOptionsRequirementStatus==='REQUIRED';if(this.allowed)Object.keys(KINDS).forEach(k=>this._prepare(k));else for(const k of Object.keys(KINDS))this.ready[k]=false;return true}catch{return false}
  }

  /** Bölüm sonu geçiş reklamı (bekleme süresine uyar). Gösterildiyse true. */
  async maybeInterstitial() {
    const now = performance.now();
    if (now - this.lastInterstitialAt < AD_CONFIG.interstitialCooldown * 1000)
      return false;
    if (
      this.lastRewardAt &&
      now - this.lastRewardAt < AD_CONFIG.afterRewardQuiet * 1000
    )
      return false;
    const shown = await this._show('interstitial');
    if (shown) this.lastInterstitialAt = performance.now();
    return shown;
  }

  /** Uzun ödüllü reklam. Ödül kazanıldıysa true. */
  showRewarded() {
    return this._show('rewarded');
  }

  /** Kısa ödüllü geçiş reklamı. Ödül kazanıldıysa true. */
  showRewardedInterstitial() {
    return this._show('rewardedInterstitial');
  }
}

export const ads = new AdsManager();
