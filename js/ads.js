// AdMob reklam modülü (@capacitor-community/admob).
// - Uygulamada (Capacitor): gerçek geçiş / ödüllü / ödüllü geçiş reklamları + alt banner.
// Tüm kimlikler config.js -> AD_CONFIG içinde tek merkezde.

import { AD_CONFIG } from './config.js';
import { platform } from './platform.js';

const simulated = !platform.isNativeApp();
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
    this.retry={};
    this.retryTimers={};
    this.privacyRequired=false;
    this.ready = {
      interstitial: false,
      rewarded: false,
      rewardedInterstitial: false,
    };
    this.busy = false;
    this.lastInterstitialAt = 0;
    this.lastRewardAt = 0;
    this.audio = null;
    this.allowed = false;
    this._initP = null;
    // alt banner: 5. bölümde açılır, sonra hep açık kalır. dp = yüksekliği (Android dp = CSS px)
    this.banner = { on: false, dp: 0 };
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

  init(audio) {
    return (this._initP ??= this._init(audio));
  }
  async _init(audio) {
    this.initialized = true;
    this.audio = audio || null;
    this.lastInterstitialAt = performance.now(); // açılışta hemen geçiş reklamı çıkmasın
    if (simulated) return;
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
      this.privacyRequired = info?.privacyOptionsRequirementStatus === "REQUIRED";
      this.allowed = info?.canRequestAds === true;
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
    if (!AdMob || !AD_CONFIG.appId || !this.allowed) return;
    const k = KINDS[kind];
    if(this.retryTimers[kind]){clearTimeout(this.retryTimers[kind]);delete this.retryTimers[kind]}
    try {
      await AdMob[k.prepare]({
        adId: AD_CONFIG[k.idKey],
        isTesting: AD_CONFIG.isTestMode,
      });
      this.ready[kind] = true;this.retry[kind]=0;
    } catch (_) {
      this.ready[kind] = false;
      this.retry[kind]=Math.min(300000,this.retry[kind]?this.retry[kind]*2:30000);
      this.retryTimers[kind]=setTimeout(()=>this._prepare(kind),this.retry[kind]);
    }
  }

  _muteGame(on) { this.audio?.setAdPaused?.(on); }
  async privacy(){
    if(simulated||this.busy)return false;
    const ad=this._plugin();if(!ad?.showPrivacyOptionsForm)return false;
    this.busy=true;this._muteGame(true);
    try{await ad.showPrivacyOptionsForm();const info=await ad.requestConsentInfo();this.allowed=info?.canRequestAds===true;this.privacyRequired=info?.privacyOptionsRequirementStatus==='REQUIRED';if(this.allowed){Object.keys(KINDS).forEach(k=>this._prepare(k));if(this.banner.on)this._banner()}else{this.banner.dp=0;try{await ad.hideBanner()}catch{}}return true}
    catch{return false}
    finally{this.busy=false;this._muteGame(false)}
  }
  async _show(kind) {
    if (this.busy || (!simulated && !this.allowed)) return false;
    this.busy = true;
    this._muteGame(true);
    const k = KINDS[kind];
    let ok = false;
    try {
      if (simulated) {
        ok = k.rewarded;
      } else {
        const AdMob = this._plugin();
        if (AdMob) {
          if (!this.ready[kind]) await this._prepare(kind);
          if (this.ready[kind]) {
            // Dismissal can arrive without a reward if the user closes early.
            let close, watchdog,
              earned = false;
            const closed = new Promise((resolve) => (close = resolve));
            const listeners = [];
            try {
              listeners.push(
                await AdMob.addListener(k.dismissed, () => close(true)),
              );
              listeners.push(
                await AdMob.addListener(
                  k.dismissed.replace('Dismissed', 'FailedToShow'),
                  () => close(false),
                ),
              );
              if (k.rewarded)
                listeners.push(
                  await AdMob.addListener(
                    k.dismissed.replace('Dismissed', 'Reward'),
                    () => {
                      earned = true;
                    },
                  ),
                );
              watchdog=setTimeout(()=>close(false),150000);
              const result = Promise.resolve().then(()=>AdMob[k.show]()).catch(()=>close(false));
              if (await closed) {
                if (k.rewarded)
                  await Promise.race([
                    result,
                    new Promise((r) => setTimeout(r, 600)),
                  ]);
                ok = !k.rewarded || earned;
              }
            } finally {
              clearTimeout(watchdog);
              for (const handle of listeners) try{await handle.remove()}catch{}
            }
          }
        }
      }
    } catch (_) {
      ok = false; // kapatıldı / gösterilemedi -> ödül yok
    } finally {
      this.ready[kind] = false;
      if (!simulated) this._prepare(kind);
      this._muteGame(false);
      this.busy = false;
    }
    if (ok && k.rewarded) this.lastRewardAt = performance.now();
    return ok;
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

  /** Alt banner'ı açar (bir kez açılır, kapanmaz). Tarayıcıda yalnız yer tutucu yüksekliği verir. */
  async showBanner() {
    if (this.banner.on) return;
    this.banner.on = true;
    if (simulated) {
      this.banner.dp = 56;
      return;
    }
    await this.init();
    const AdMob = this._plugin();
    if (!AdMob || !AD_CONFIG.bannerId || !this.allowed) return;
    try {
      // yer önceden ayrılır, oyun alanı banner gelince zıplamaz
      this.banner.dp = AdMob.getAdaptiveBannerSize ? (await AdMob.getAdaptiveBannerSize()).height || 56 : 56;
    } catch (_) {
      this.banner.dp = 56;
    }
    try {
      await AdMob.addListener('bannerAdSizeChanged', (s) => {
        if (s && s.height > 0) this.banner.dp = s.height;
      });
      // yüklenemezse 60 sn sonra yeniden dene (yer ayrılı kalır, düzen oynamaz)
      await AdMob.addListener('bannerAdFailedToLoad', () => setTimeout(() => this._banner(), 60000));
    } catch (_) {}
    this._banner();
  }
  async _banner() {
    const AdMob = this._plugin();
    if(!this.allowed||!AdMob||!AD_CONFIG.bannerId)return;
    try {
      await AdMob.showBanner({
        adId: AD_CONFIG.bannerId,
        adSize: 'ADAPTIVE_BANNER',
        position: 'BOTTOM_CENTER',
        margin: 0,
        isTesting: AD_CONFIG.isTestMode,
      });
    } catch (_) {}
  }

  /** Uzun ödüllü reklam. Ödül kazanıldıysa true. */
  showRewarded() {
    return this._show('rewarded');
  }

  /** Kısa ödüllü geçiş reklamı. Ödül kazanıldıysa true. */
  async showRewardedInterstitial() {
    if(!simulated&&!this.ready.rewardedInterstitial){await this._prepare('rewardedInterstitial');if(!this.ready.rewardedInterstitial)return this._show('rewarded')}
    return this._show('rewardedInterstitial');
  }
}

export const ads = new AdsManager();
