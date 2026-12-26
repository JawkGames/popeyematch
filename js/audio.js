// Existing Jawk audio assets. Saved 3-stage volume and lifecycle/ad silence.
import {read,save} from './save.js';
const CLIPS=['pop','leaf','swap','nope','wave','boom','shimmer','make','crack','chain','click','star','win','lose','popper','applause','riser','warn'];
const MUSIC=.16;
const initial=Number(read('sound',0));
export const audio={
 mode:[0,1,2].includes(initial)?initial:0, clips:{},
 hidden:typeof document!=='undefined'&&!!document.hidden, blurred:false, nativeInactive:false, away:false, adPaused:false,
 voices:new Set(),
 blocked(){return this.hidden||this.blurred||this.nativeInactive||this.away||this.adPaused},
 sync(){
  if(!this.ctx)return;
  const mute=this.blocked()||this.mode===2;
  this.fx.gain.value=mute?0:1;
  this.music.gain.value=mute||this.mode!==0?0:MUSIC;
  if(mute){for(const a of this.voices){try{a.stop()}catch{}}this.voices.clear()}
  if(this.blocked()){try{Promise.resolve(this.ctx.suspend()).catch(()=>{})}catch{}}
  else {try{Promise.resolve(this.ctx.resume()).catch(()=>{})}catch{}}
 },
 setAdPaused(v){this.adPaused=!!v;this.sync()},
 init(){
  if(this.blocked())return;
  if(this.ctx){this.sync();return}
  try{
   const c=this.ctx=new(window.AudioContext||window.webkitAudioContext)();
   this.fx=c.createGain();this.fx.connect(c.destination);
   this.music=c.createGain();this.music.connect(c.destination);
   this.sync();
   const load=id=>fetch('assets/sounds/'+id+'.ogg').then(r=>r.arrayBuffer()).then(b=>c.decodeAudioData(b));
   for(const id of CLIPS)load(id).then(b=>this.clips[id]=b).catch(()=>{});
   load('tide').then(buffer=>{const loop=c.createBufferSource();loop.buffer=buffer;loop.loop=true;loop.connect(this.music);loop.start();this.sync()}).catch(()=>{});
  }catch{}
 },
 cycle(){this.mode=(this.mode+1)%3;save('sound',this.mode);this.sync()},
 play(k,vol=1,rate=1){
  if(this.blocked()||this.mode===2||!this.ctx||!this.clips[k])return;
  const a=this.ctx.createBufferSource(),g=this.ctx.createGain();
  a.buffer=this.clips[k];a.playbackRate.value=rate;g.gain.value=vol;a.connect(g);g.connect(this.fx);
  this.voices.add(a);a.onended=()=>this.voices.delete(a);a.start();
 }
};
if(typeof window!=='undefined'){
 const set=(key,value)=>{audio[key]=value;audio.sync()};
 document.addEventListener('visibilitychange',()=>set('hidden',!!document.hidden));
 window.addEventListener('blur',()=>set('blurred',true));
 window.addEventListener('focus',()=>set('blurred',false));
 window.addEventListener('pagehide',()=>set('away',true));
 window.addEventListener('pageshow',()=>{audio.hidden=!!document.hidden;set('away',false)});
 document.addEventListener('pause',()=>set('nativeInactive',true));
 document.addEventListener('resume',()=>{audio.blurred=false;audio.hidden=!!document.hidden;set('nativeInactive',false)});
 window.addEventListener('jawk-app-inactive',()=>set('nativeInactive',true));
 window.addEventListener('jawk-app-active',()=>{audio.blurred=false;audio.hidden=!!document.hidden;set('nativeInactive',false)});
}
