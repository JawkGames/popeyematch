// Deterministically certify a real solution for each new match-3 board.
// Only ordinary swaps are considered: no ads, paid boosters or upgrades are needed.
import {Board,rng} from './board.js';
const remaining=b=>b.goals.reduce((s,g)=>s+(g.t==='score'?Math.max(0,g.n-b.score)/300:Math.max(0,g.left)),0);
export function witness(level,seed,maxMoves=55){
 const start={...level,moves:maxMoves};
 const b=new Board(start,seed), r=rng(seed^0x51ec3f2a);
 if(b.goalsDone()||!b.findMoves(1).length)return null;
 const actions=[];
 for(let i=0;i<maxMoves&&!b.goalsDone();i++){
  const mm=b.findMoves();
  if(!mm.length)return null;
  // Greedy look-ahead over legal swaps using the exact game's deterministic RNG.
  let best=null,bv=-Infinity;
  const l0=remaining(b);
  for(const m of mm){
   const k=b.clone(),score=k.score;
   k.play(m[0],m[1]);
   const value=(l0-remaining(k))*14+(k.score-score)/170+r()*.2;
   if(value>bv){bv=value;best=m}
  }
  if(!best)return null;
  b.play(best[0],best[1]); actions.push(best);
 }
 return b.goalsDone()?{actions,score:b.score,seed}:null;
}
export function validateWitness(level){
 if(!level.witness||!Number.isInteger(level.seed))return false;
 const b=new Board(level,level.seed);
 for(const m of level.witness){
  if(!b.validSwap(m[0],m[1])||b.moves<=0)return false;
  b.play(m[0],m[1]);
 }
 return b.goalsDone();
}
