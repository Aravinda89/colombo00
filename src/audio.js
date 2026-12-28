// All sound is synthesised, so there are no audio files to load.
let A, master, eng, engG, seaG, cityG, muted = false;
export function start() {
  if (A) return; try { A = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; } master = A.createGain(); master.gain.value = .5; master.connect(A.destination);
  const buf = A.createBuffer(1, A.sampleRate * 3, A.sampleRate), d = buf.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * .97 + (Math.random() * 2 - 1) * .03; d[i] = l * 6; }
  const noise = (f, q) => { const s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = buf; s.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(master); s.start(); return g; };
  seaG = noise(480, .5); cityG = noise(170, .6); const lfo = A.createOscillator(), lg = A.createGain(); lfo.frequency.value = .14; lg.gain.value = .06; lfo.connect(lg).connect(seaG.gain); lfo.start();
  eng = A.createOscillator(); eng.type = 'sawtooth'; const f = A.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; engG = A.createGain(); engG.gain.value = 0; eng.connect(f).connect(engG).connect(master); eng.start();
}
export function tick(sea, driving, speed) { if (!A) return; const t = A.currentTime; seaG.gain.setTargetAtTime(Math.max(0, 1 - sea / 260) * .34, t, .5); cityG.gain.setTargetAtTime(.2, t, .5); engG.gain.setTargetAtTime(driving ? .07 + Math.min(.06, Math.abs(speed) * .006) : 0, t, .12); eng.frequency.setTargetAtTime(42 + Math.abs(speed) * 7.5, t, .1); }
const beep = (f, d, type = 'sine', v = .16, when = 0) => { if (!A) return; const o = A.createOscillator(), g = A.createGain(), t = A.currentTime + when; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(master); o.start(t); o.stop(t + d); };
export const horn = () => { beep(520, .28, 'square', .08); beep(655, .28, 'square', .06); };
export const good = () => { beep(660, .2); beep(880, .32, 'sine', .16, .12); };
export const soft = () => beep(440, .16, 'triangle', .1);
export function toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : .5; return muted; }
