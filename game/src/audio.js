// Harbor League — all sound is WebAudio synthesis, no audio files.
// Whistle, kick thump, crowd cheer and a short goal jingle, all
// generated from oscillators and filtered noise at run time.
export function createAudio() {
  let ctx = null;
  let crowdGain = null;
  let crowdNodes = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      crowdGain = ctx.createGain();
      crowdGain.gain.value = 0.0;
      crowdGain.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function noiseBuffer(seconds) {
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = null) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noiseBurst(dur, vol, filterFreq, when = 0) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime + when;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(dur + 0.1);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    kick(power = 0.5) {
      tone(150 + power * 60, 0.09, 'sine', 0.35 + power * 0.3, 0, 55);
      noiseBurst(0.06, 0.12, 900);
    },
    pass() {
      tone(210, 0.07, 'triangle', 0.18, 0, 120);
    },
    whistle(kind = 'short') {
      // A pea-whistle wobble: two quick trills for full time.
      const blasts = kind === 'fulltime' ? [0, 0.35, 0.7] : [0];
      blasts.forEach((at, i) => {
        const last = i === blasts.length - 1;
        tone(2350, last && kind === 'fulltime' ? 0.7 : 0.28, 'square', 0.10, at);
        tone(2480, last && kind === 'fulltime' ? 0.7 : 0.28, 'square', 0.06, at);
      });
    },
    goalCheer() {
      noiseBurst(2.2, 0.5, 700);
      noiseBurst(1.6, 0.3, 1400, 0.15);
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, 'triangle', 0.12, 0.1 + i * 0.09));
    },
    startCrowd() {
      if (!ensure() || crowdNodes) return;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer(2);
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 500;
      filter.Q.value = 0.5;
      src.connect(filter).connect(crowdGain);
      src.start();
      crowdGain.gain.linearRampToValueAtTime(0.045, ctx.currentTime + 1.5);
      crowdNodes = src;
    },
    crowdSwell(level) {
      if (crowdGain && ctx) {
        crowdGain.gain.linearRampToValueAtTime(0.04 + level * 0.12, ctx.currentTime + 0.4);
      }
    },
  };
}
