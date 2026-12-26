// Match-specific permanent upgrades. Every unlock has a coin route; ads are optional.
// Pure economy model: reward actions are applied only by the caller on confirmed SDK reward.
import {read,save} from './save.js';
export const SUITS=[
 {id:'sailor',key:'sailor',cost:0,ads:0},
 {id:'captain',key:'captain',cost:360,ads:2},
 {id:'fisher',key:'fisher',cost:700,ads:3},
 {id:'spinach',key:'spinach',cost:1200,ads:5},
];
export const SKILLS=[
 {id:'moves',key:'skillMoves',icon:'powerMoves',costs:[240,540,1000]},
 {id:'guide',key:'skillGuide',icon:'powerShuffle',costs:[160,380,750]},
 {id:'starter',key:'skillStarter',icon:'powerPunch',costs:[450,900]},
 {id:'cargo',key:'skillCargo',icon:'mapChest',costs:[200,460,850]},
];
export const AD_WATCHES_PER_SKILL=3;
export const CHEST_LIMIT=4;
export const CHEST_COINS=90;
export const FREE_GIFT_COINS=60;
const safe=(v,f=0)=>Number.isSafeInteger(v)&&v>=0?v:f;
const plain=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const cleanRanks=(v)=>Object.fromEntries(SKILLS.map(s=>[s.id,Math.min(s.costs.length,safe(plain(v)[s.id]))]));
export const localDay=(date=new Date())=>[date.getFullYear(),date.getMonth()+1,date.getDate()].join('-');
export function makeEconomy(raw={}){
 const e=plain(raw),owned=new Set(['sailor',...(Array.isArray(e.owned)?e.owned.filter(x=>SUITS.some(s=>s.id===x)):[])]);
 const suit=owned.has(e.suit)?e.suit:'sailor';
 return {coins:safe(e.coins),suit,owned:[...owned],watches:plain(e.watches),skills:cleanRanks(e.skills),skillAds:plain(e.skillAds),chest:{day:typeof e.chest?.day==='string'?e.chest.day:'',ads:Math.min(CHEST_LIMIT,safe(e.chest?.ads))}};
}
function readWallet(){try{return makeEconomy(JSON.parse(read('economy','{}')))}catch{return makeEconomy()}}
export const wallet=readWallet();
export function persist(){save('economy',JSON.stringify(wallet))}
export function credit(n){wallet.coins=Math.min(Number.MAX_SAFE_INTEGER,wallet.coins+safe(n));persist();return n}
export function own(id){return wallet.owned.includes(id)}
export function rank(id){return wallet.skills[id]||0}
export function suitWatch(id){return Math.min(SUITS.find(s=>s.id===id)?.ads||0,safe(wallet.watches[id]))}
export function equip(id){if(!own(id))return false;wallet.suit=id;persist();return true}
function unlockSuit(id){if(!own(id))wallet.owned.push(id);wallet.suit=id;persist()}
export function buySuit(id){const s=SUITS.find(x=>x.id===id);if(!s||own(id)||wallet.coins<s.cost)return false;wallet.coins-=s.cost;unlockSuit(id);return true}
export function watchSuit(id){const s=SUITS.find(x=>x.id===id);if(!s||own(id)||!s.ads)return false;wallet.watches[id]=suitWatch(id)+1;if(wallet.watches[id]>=s.ads)unlockSuit(id);else persist();return true}
export function skillPrice(id){const s=SKILLS.find(x=>x.id===id);return s?.costs[rank(id)]}
export function skillWatch(id){return Math.min(AD_WATCHES_PER_SKILL,safe(wallet.skillAds[id]))}
function upgrade(id,spentAds){wallet.skills[id]=rank(id)+1;if(spentAds||skillPrice(id)===undefined)wallet.skillAds[id]=0;persist()}
export function buySkill(id){const cost=skillPrice(id);if(cost===undefined||wallet.coins<cost)return false;wallet.coins-=cost;upgrade(id,false);return true}
export function watchSkill(id){if(skillPrice(id)===undefined)return false;wallet.skillAds[id]=skillWatch(id)+1;if(wallet.skillAds[id]>=AD_WATCHES_PER_SKILL)upgrade(id,true);else persist();return true}
export function chestToday(day=localDay()){if(wallet.chest.day!==day){wallet.chest={day,ads:0};persist()}return wallet.chest}
export function claimAdChest(day=localDay()){const c=chestToday(day);if(c.ads>=CHEST_LIMIT)return false;c.ads++;credit(CHEST_COINS);return true}
export function winCoins(stars,firstClear){return Math.round((firstClear?70+safe(stars)*25:15+safe(stars)*10)*(1+.15*rank('cargo')))}
export function startingMoves(){return rank('moves')}
export function hintDelay(){return Math.max(2.75,5-.75*rank('guide'))}
export function freeStartBoosts(){const r=rank('starter');return r===0?{}:r===1?{punch:1}:{punch:1,row:1}}
