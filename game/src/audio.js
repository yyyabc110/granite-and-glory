// Generated sound only: granite rumble, stone clicks, broom swish, a chime
// for the score. No audio files, so the game stays fully offline.
let ctx = null;
let muted = false;
let rumble = null;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function audio() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function noiseBuffer(ac, seconds) {
  const buffer = ac.createBuffer(1, ac.sampleRate * seconds, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

export function startRumble() {
  if (muted || rumble) return;
  const ac = audio();
  const source = ac.createBufferSource();
  source.buffer = noiseBuffer(ac, 2);
  source.loop = true;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 240;
  const gain = ac.createGain(); gain.gain.value = 0.05;
  source.connect(filter).connect(gain).connect(ac.destination);
  source.start();
  rumble = { source, gain };
}

export function setRumbleLevel(level) {
  if (rumble) rumble.gain.gain.value = 0.012 + Math.min(1, level) * 0.07;
}

export function stopRumble() {
  if (!rumble) return;
  rumble.gain.gain.linearRampToValueAtTime(0, audio().currentTime + 0.18);
  const old = rumble; rumble = null;
  setTimeout(() => old.source.stop(), 260);
}

export function click(strength) {
  if (muted) return;
  const ac = audio();
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = 'triangle';
  osc.frequency.value = 1180 + strength * 700;
  gain.gain.setValueAtTime(0.12 + strength * 0.22, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.09);
  osc.connect(gain).connect(ac.destination);
  osc.start(); osc.stop(ac.currentTime + 0.1);
}

export function swish() {
  if (muted) return;
  const ac = audio();
  const source = ac.createBufferSource();
  source.buffer = noiseBuffer(ac, 0.32);
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = 2600; filter.Q.value = 0.7;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.07, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.3);
  source.connect(filter).connect(gain).connect(ac.destination);
  source.start();
}

export function chime(good) {
  if (muted) return;
  const ac = audio();
  [good ? 659 : 392, good ? 880 : 330].forEach((freq, i) => {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'sine'; osc.frequency.value = freq;
    const at = ac.currentTime + i * 0.16;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.14, at + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.55);
    osc.connect(gain).connect(ac.destination);
    osc.start(at); osc.stop(at + 0.6);
  });
}
