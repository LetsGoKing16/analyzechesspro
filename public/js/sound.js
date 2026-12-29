// Synthesized Web Audio chess sound effects (zero external audio downloads).
import { store } from './util.js';

let ctx = null;
let enabled = store.get('soundOn', true);

function getCtx() {
  if (!enabled) return null;
  if (!ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

export function isSoundOn() { return enabled; }
export function setSoundOn(v) { enabled = !!v; store.set('soundOn', enabled); }

function tone({ freq = 200, endFreq, type = 'triangle', dur = 0.08, gain = 0.14, delay = 0 }) {
  const c = getCtx();
  if (!c) return;
  const now = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, now);
  if (endFreq) o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(gain, now + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  o.connect(g);
  g.connect(c.destination);
  o.start(now);
  o.stop(now + dur + 0.01);
}

function noise({ dur = 0.04, gain = 0.08, freq = 900, delay = 0 }) {
  const c = getCtx();
  if (!c) return;
  const now = c.currentTime + delay;
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = c.createBufferSource();
  src.buffer = buf;
  const filter = c.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = 1.4;
  const g = c.createGain();
  g.gain.setValueAtTime(gain, now);
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  src.connect(filter);
  filter.connect(g);
  g.connect(c.destination);
  src.start(now);
}

export const sfx = {
  move() {
    noise({ dur: 0.032, gain: 0.09, freq: 1100 });
    tone({ freq: 210, endFreq: 95, type: 'triangle', dur: 0.065, gain: 0.14 });
  },
  capture() {
    noise({ dur: 0.055, gain: 0.15, freq: 650 });
    tone({ freq: 160, endFreq: 55, type: 'sine', dur: 0.09, gain: 0.2 });
    tone({ freq: 340, endFreq: 140, type: 'triangle', dur: 0.05, gain: 0.09 });
  },
  castle() {
    this.move();
    setTimeout(() => this.move(), 85);
  },
  check() {
    this.move();
    tone({ freq: 880, endFreq: 660, type: 'sine', dur: 0.12, gain: 0.09, delay: 0.03 });
  },
  promote() {
    tone({ freq: 440, type: 'triangle', dur: 0.09, gain: 0.12 });
    tone({ freq: 587, type: 'triangle', dur: 0.11, gain: 0.12, delay: 0.06 });
    tone({ freq: 784, type: 'sine', dur: 0.18, gain: 0.11, delay: 0.12 });
  },
  gameOver() {
    tone({ freq: 392, type: 'triangle', dur: 0.16, gain: 0.11 });
    tone({ freq: 523.25, type: 'triangle', dur: 0.18, gain: 0.11, delay: 0.1 });
    tone({ freq: 659.25, type: 'sine', dur: 0.35, gain: 0.1, delay: 0.2 });
  },
  error() {
    tone({ freq: 170, endFreq: 110, type: 'sawtooth', dur: 0.12, gain: 0.06 });
  },
  correct() {
    tone({ freq: 523.25, type: 'sine', dur: 0.09, gain: 0.1 });
    tone({ freq: 659.25, type: 'sine', dur: 0.14, gain: 0.1, delay: 0.07 });
  },
  forMove(moveObj) {
    if (!moveObj) return;
    if (moveObj.flags && (moveObj.flags.includes('k') || moveObj.flags.includes('q'))) return this.castle();
    if (moveObj.san && moveObj.san.includes('+')) return this.check();
    if (moveObj.promotion) return this.promote();
    if (moveObj.captured || (moveObj.san && moveObj.san.includes('x'))) return this.capture();
    this.move();
  },
};
