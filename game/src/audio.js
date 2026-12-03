// Sound: every effect is synthesised with WebAudio — no audio files, no network.
// An engine hum that follows speed, a skid scrape, countdown beeps, a lap chime and
// a finish fanfare. Audio starts on the first user gesture, as browsers require.

export function makeAudio() {
  return {
    ctx: null,
    engineOsc: null,
    engineGain: null,
    skidGain: null,
    skidSrc: null,
    muted: false,
    started: false,
  };
}

function ensureContext(audio) {
  if (audio.ctx) return audio.ctx;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  audio.ctx = new Ctx();
  // Engine: two detuned sawtooth oscillators through a low-pass filter.
  audio.engineOsc = audio.ctx.createOscillator();
  audio.engineOsc.type = 'sawtooth';
  audio.engineOsc.frequency.value = 60;
  const osc2 = audio.ctx.createOscillator();
  osc2.type = 'square';
  osc2.frequency.value = 30;
  audio.engineGain = audio.ctx.createGain();
  audio.engineGain.gain.value = 0;
  const filter = audio.ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  audio.engineOsc.connect(filter);
  osc2.connect(filter);
  filter.connect(audio.engineGain);
  audio.engineGain.connect(audio.ctx.destination);
  audio.engineOsc.start();
  osc2.start();
  audio.engineOsc2 = osc2;
  // Skid: looped filtered noise, gain driven by drift.
  const noiseLen = audio.ctx.sampleRate;
  const buffer = audio.ctx.createBuffer(1, noiseLen, audio.ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < noiseLen; i++) data[i] = Math.random() * 2 - 1;
  audio.skidSrc = audio.ctx.createBufferSource();
  audio.skidSrc.buffer = buffer;
  audio.skidSrc.loop = true;
  const band = audio.ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 1100;
  band.Q.value = 0.8;
  audio.skidGain = audio.ctx.createGain();
  audio.skidGain.gain.value = 0;
  audio.skidSrc.connect(band);
  band.connect(audio.skidGain);
  audio.skidGain.connect(audio.ctx.destination);
  audio.skidSrc.start();
  return audio.ctx;
}

export function startAudio(audio) {
  if (audio.started) return;
  const ctx = ensureContext(audio);
  if (!ctx) return;
  if (ctx.state === 'suspended') void ctx.resume();
  audio.started = true;
}

export function setMuted(audio, muted) {
  audio.muted = muted;
  if (audio.ctx) void audio.ctx.suspend();
  if (!muted && audio.ctx) void audio.ctx.resume();
}

// Called every frame while racing: engine pitch follows speed, skid follows drift.
export function updateEngineSound(audio, speedKmh, skidding) {
  if (!audio.ctx || audio.muted) return;
  const t = audio.ctx.currentTime;
  const rpm = 50 + (speedKmh / 210) * 190;
  audio.engineOsc.frequency.setTargetAtTime(rpm, t, 0.05);
  audio.engineOsc2.frequency.setTargetAtTime(rpm / 2, t, 0.05);
  audio.engineGain.gain.setTargetAtTime(0.05 + (speedKmh / 210) * 0.05, t, 0.1);
  audio.skidGain.gain.setTargetAtTime(skidding ? 0.06 : 0, t, 0.05);
}

export function stopEngineSound(audio) {
  if (!audio.ctx) return;
  const t = audio.ctx.currentTime;
  audio.engineGain.gain.setTargetAtTime(0, t, 0.1);
  audio.skidGain.gain.setTargetAtTime(0, t, 0.05);
}

function beep(audio, freq, startIn, duration, volume = 0.15) {
  if (!audio.ctx || audio.muted) return;
  const t = audio.ctx.currentTime + startIn;
  const osc = audio.ctx.createOscillator();
  const gain = audio.ctx.createGain();
  osc.type = 'sine';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(volume, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
  osc.connect(gain);
  gain.connect(audio.ctx.destination);
  osc.start(t);
  osc.stop(t + duration + 0.05);
}

export function countdownBeeps(audio) {
  beep(audio, 440, 0, 0.18);
  beep(audio, 440, 1, 0.18);
  beep(audio, 440, 2, 0.18);
  beep(audio, 880, 3, 0.5, 0.2);
}

export function lapChime(audio) {
  beep(audio, 660, 0, 0.12);
  beep(audio, 880, 0.12, 0.2);
}

export function finishFanfare(audio) {
  const notes = [523, 659, 784, 1047, 784, 1047];
  notes.forEach((n, i) => beep(audio, n, i * 0.14, 0.22, 0.18));
}
