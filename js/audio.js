// Sesler (Web Audio). Ses düğmesi 3 dokunuş: 0 hepsi açık → 1 müzik kapalı → 2 hepsi kapalı → 0.
import { read, save } from './save.js';
const CLIPS = ['pop', 'leaf', 'swap', 'nope', 'wave', 'boom', 'shimmer', 'make', 'crack', 'chain', 'click', 'star', 'win', 'lose', 'popper', 'applause', 'riser', 'warn'];
const MUSIC = 0.16;
export const audio = {
  mode: +read('sound', 0),
  clips: {},
  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const c = (this.ctx = new AudioContext());
    this.fx = c.createGain();
    this.fx.connect(c.destination);
    const load = (id) =>
      fetch('assets/sounds/' + id + '.ogg')
        .then((r) => r.arrayBuffer())
        .then((b) => c.decodeAudioData(b));
    for (const id of CLIPS)
      load(id)
        .then((b) => (this.clips[id] = b))
        .catch(() => {});
    this.music = c.createGain();
    this.music.connect(c.destination);
    this.music.gain.value = this.mode ? 0 : MUSIC;
    load('tide')
      .then((buffer) => {
        const loop = c.createBufferSource();
        loop.buffer = buffer;
        loop.loop = true;
        loop.connect(this.music);
        loop.start();
      })
      .catch(() => {});
  },
  cycle() {
    this.mode = (this.mode + 1) % 3;
    save('sound', this.mode);
    if (this.music) this.music.gain.value = this.mode ? 0 : MUSIC;
  },
  play(k, vol = 1, rate = 1) {
    if (this.mode === 2 || !this.ctx || !this.clips[k]) return;
    const a = this.ctx.createBufferSource();
    a.buffer = this.clips[k];
    a.playbackRate.value = rate;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    a.connect(g);
    g.connect(this.fx);
    a.start();
  },
};
