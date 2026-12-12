// Every sound is synthesized with WebAudio — no audio files at all.
// A soft dusk pad plus pentatonic plucks (a nod to gamelan) run under
// the game; footsteps, pickups, the gate and the guards get their own cues.
let context = null;
let master = null;
let muted = false;
let musicTimer = null;
let nextNoteAt = 0;
let noteIndex = 0;

// Pelog-flavoured pentatonic ladder around A.
const SCALE = [220, 246.9, 277.2, 329.6, 370, 440, 493.9, 554.4];
const MELODY = [0, 2, 4, 3, 5, 4, 2, 1, 2, 4, 6, 5, 4, 3, 2, 0];

export function ensureAudio() {
  if (context) {
    if (context.state === 'suspended') context.resume();
    return;
  }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return;
  context = new AudioCtor();
  master = context.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(context.destination);
  startPad();
  startMelody();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone({ freq, endFreq, type = 'sine', seconds = 0.2, volume = 0.2, delay = 0 }) {
  if (!context) return;
  const start = context.currentTime + delay;
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, start + seconds);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(gain).connect(master);
  osc.start(start);
  osc.stop(start + seconds + 0.05);
}

function noiseBurst({ seconds = 0.12, volume = 0.15, delay = 0, lowpass = 900 }) {
  if (!context) return;
  const start = context.currentTime + delay;
  const frames = Math.max(1, Math.floor(context.sampleRate * seconds));
  const buffer = context.createBuffer(1, frames, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
  const source = context.createBufferSource();
  source.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const gain = context.createGain();
  gain.gain.value = volume;
  source.connect(filter).connect(gain).connect(master);
  source.start(start);
}

// Two detuned triangles breathing slowly: the dusk itself.
function startPad() {
  for (const freq of [110, 164.8]) {
    const osc = context.createOscillator();
    const gain = context.createGain();
    const lfo = context.createOscillator();
    const lfoGain = context.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    gain.gain.value = 0.035;
    lfo.frequency.value = 0.07;
    lfoGain.gain.value = 0.018;
    lfo.connect(lfoGain).connect(gain.gain);
    osc.connect(gain).connect(master);
    osc.start();
    lfo.start();
  }
}

// Gentle plucked notes, scheduled a little ahead of the clock.
function startMelody() {
  nextNoteAt = context.currentTime + 0.4;
  musicTimer = window.setInterval(() => {
    if (!context || muted) return;
    while (nextNoteAt < context.currentTime + 0.6) {
      const delay = Math.max(0, nextNoteAt - context.currentTime);
      const freq = SCALE[MELODY[noteIndex % MELODY.length]];
      tone({ freq, type: 'sine', seconds: 1.1, volume: 0.055, delay });
      tone({ freq: freq * 2, type: 'sine', seconds: 0.5, volume: 0.016, delay });
      noteIndex++;
      nextNoteAt += 0.62;
    }
  }, 250);
}

export const sfx = {
  step() { noiseBurst({ seconds: 0.05, volume: 0.035, lowpass: 500 }); },
  bump() { tone({ freq: 90, endFreq: 60, type: 'sine', seconds: 0.1, volume: 0.12 }); },
  dash() { noiseBurst({ seconds: 0.18, volume: 0.08, lowpass: 2400 }); },
  bean(combo = 0) {
    const base = 660 * Math.pow(1.059, Math.min(combo, 8));
    tone({ freq: base, type: 'triangle', seconds: 0.16, volume: 0.14 });
    tone({ freq: base * 1.5, type: 'triangle', seconds: 0.2, volume: 0.1, delay: 0.05 });
  },
  key() {
    [880, 1108.7, 1318.5].forEach((freq, i) =>
      tone({ freq, type: 'triangle', seconds: 0.35, volume: 0.16, delay: i * 0.09 }));
  },
  unlock() {
    [523.3, 659.3, 784, 1046.5].forEach((freq, i) =>
      tone({ freq, type: 'triangle', seconds: 0.5, volume: 0.18, delay: i * 0.11 }));
    noiseBurst({ seconds: 0.4, volume: 0.05, lowpass: 3000, delay: 0.1 });
  },
  locked() {
    tone({ freq: 196, type: 'square', seconds: 0.12, volume: 0.05 });
    tone({ freq: 185, type: 'square', seconds: 0.16, volume: 0.05, delay: 0.13 });
  },
  hurt() {
    tone({ freq: 320, endFreq: 90, type: 'sawtooth', seconds: 0.3, volume: 0.16 });
    noiseBurst({ seconds: 0.2, volume: 0.12, lowpass: 1200 });
  },
  guardNear() { tone({ freq: 98, endFreq: 73, type: 'sine', seconds: 0.35, volume: 0.14 }); },
  heart() {
    tone({ freq: 587.3, type: 'sine', seconds: 0.25, volume: 0.16 });
    tone({ freq: 880, type: 'sine', seconds: 0.4, volume: 0.16, delay: 0.1 });
  },
  hint() { tone({ freq: 1174.7, type: 'sine', seconds: 0.6, volume: 0.1 }); },
  win() {
    [523.3, 659.3, 784, 1046.5, 1318.5].forEach((freq, i) =>
      tone({ freq, type: 'triangle', seconds: 0.7, volume: 0.2, delay: i * 0.13 }));
  },
  lose() {
    [392, 329.6, 261.6, 196].forEach((freq, i) =>
      tone({ freq, type: 'triangle', seconds: 0.6, volume: 0.18, delay: i * 0.18 }));
  },
  click() { tone({ freq: 740, type: 'triangle', seconds: 0.08, volume: 0.1 }); },
};
