// Original synthesized sound: stone rumble, granite clacks, brush swishes and
// soft chimes, all from WebAudio oscillators and filtered noise. No samples.

let ctx = null;
let master = null;
let muted = false;
let rumble = null;

export function initAudio() {
  if (ctx) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.55;
  master.connect(ctx.destination);
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.55;
}

export function isMuted() {
  return muted;
}

function noiseBuffer(seconds) {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/** Granite on granite. strength 0..1. */
export function playClack(strength) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(1900 + strength * 900, t);
  osc.frequency.exponentialRampToValueAtTime(720, t + 0.07);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.05 + strength * 0.3, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
  osc.connect(gain).connect(master);
  osc.start(t);
  osc.stop(t + 0.12);
}

/** The low rumble of a sliding stone; call setRumble(speed) each frame. */
export function setRumble(speed) {
  if (!ctx || muted) return;
  if (speed > 12 && !rumble) {
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer(2);
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 240;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(master);
    source.start();
    rumble = { source, gain, filter };
  }
  if (rumble) {
    const level = Math.min(0.16, speed / 2600);
    rumble.gain.gain.setTargetAtTime(level, ctx.currentTime, 0.08);
    rumble.filter.frequency.setTargetAtTime(160 + speed * 0.55, ctx.currentTime, 0.1);
    if (speed <= 12) {
      const dying = rumble;
      rumble = null;
      setTimeout(() => { try { dying.source.stop(); } catch { /* already stopped */ } }, 350);
    }
  }
}

/** A short brush swish while sweeping. */
export function playSwish() {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(0.22);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(900, t);
  filter.frequency.linearRampToValueAtTime(1500, t + 0.18);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.07, t + 0.05);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
  source.connect(filter).connect(gain).connect(master);
  source.start(t);
}

/** Two soft notes when points are scored; a low one when they go against you. */
export function playScore(good) {
  if (!ctx || muted) return;
  const notes = good ? [659.25, 987.77] : [392, 311.13];
  notes.forEach((freq, i) => {
    const t = ctx.currentTime + i * 0.16;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.14, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    osc.connect(gain).connect(master);
    osc.start(t);
    osc.stop(t + 0.6);
  });
}

export function playClick() {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = 880;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.06, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
  osc.connect(gain).connect(master);
  osc.start(t);
  osc.stop(t + 0.09);
}
