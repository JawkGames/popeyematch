import test from 'node:test';import assert from 'node:assert/strict';
const events=new Map();let reward=false,shows=0,prepared=0,allowed=true;
const emit=(name,e)=>{for(const f of [...(events.get(name)||[])])f(e)};
const plugin={
 async initialize(){},async requestConsentInfo(){return {canRequestAds:allowed,status:'OBTAINED'}},
 async addListener(name,cb){if(!events.has(name))events.set(name,new Set);events.get(name).add(cb);return{async remove(){events.get(name).delete(cb)}}},
 async prepareRewardVideoAd(){prepared++},async prepareRewardInterstitialAd(){prepared++},async prepareInterstitial(){prepared++},
 async showRewardVideoAd(){shows++;queueMicrotask(()=>{if(reward)emit('onRewardedVideoAdReward',{amount:1});emit('onRewardedVideoAdDismissed')});return {amount:1}},
 async showRewardInterstitialAd(){shows++;queueMicrotask(()=>{if(reward)emit('onRewardedInterstitialAdReward',{amount:1});emit('onRewardedInterstitialAdDismissed')});return {amount:1}},
 async showInterstitial(){shows++;queueMicrotask(()=>emit('interstitialAdDismissed'))}
};
globalThis.window={Capacitor:{isNativePlatform:()=>true,Plugins:{AdMob:plugin}}};
const {ads}=await import('../js/ads.js');
const silence=[];
test('native rewards only on SDK earned event and close; restore sound',async()=>{
 await ads.init({setAdPaused:v=>silence.push(v)});
 reward=false;assert.equal(await ads.showRewarded(),false,'SDK return amount alone cannot grant');
 reward=true;assert.equal(await ads.showRewarded(),true);
 assert.equal(await ads.showRewardedInterstitial(),true);
 assert.equal(shows,3);assert.equal(silence.at(-1),false);
 assert.ok([...events.values()].every(s=>s.size===0),'listeners disposed');
});
test('consent denial blocks requests and rewards',async()=>{
 allowed=false;const old=prepared,other=(await import('../js/ads.js?denied')).ads;
 await other.init({setAdPaused(){}});
 assert.equal(await other.showRewarded(),false);assert.equal(prepared,old);
});
