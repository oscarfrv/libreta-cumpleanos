// Sonidos de papelería hechos al momento con Web Audio. Apagados por defecto:
// nada se crea hasta que la persona los enciende en Perfil y toca algo.

import { getPref } from './motion.js';

let audio = null;
let noise = null;

function open() {
  const Context = window.AudioContext ?? window.webkitAudioContext;
  if (!Context) return null;
  if (!audio) {
    audio = new Context();
    noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (audio.state === 'suspended') audio.resume();
  return audio;
}

/** Un roce de papel: ruido filtrado que sube y baja de volumen. */
function rustle({ at = 0, length, from, to, volume, q = 0.8 }) {
  const start = audio.currentTime + at;
  const source = audio.createBufferSource();
  const filter = audio.createBiquadFilter();
  const gain = audio.createGain();
  source.buffer = noise;
  filter.type = 'bandpass';
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, start);
  filter.frequency.exponentialRampToValueAtTime(to, start + length);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + length * 0.3);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  source.connect(filter).connect(gain).connect(audio.destination);
  source.start(start, Math.random() * 0.5, length + 0.05);
}

function thud(volume) {
  const start = audio.currentTime;
  const tone = audio.createOscillator();
  const gain = audio.createGain();
  tone.frequency.setValueAtTime(130, start);
  tone.frequency.exponentialRampToValueAtTime(52, start + 0.16);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.2);
  tone.connect(gain).connect(audio.destination);
  tone.start(start);
  tone.stop(start + 0.22);
}

const SOUNDS = {
  paper: () => rustle({ length: 0.2, from: 1800, to: 3800, volume: 0.035 }),
  pen: () => [0, 0.09, 0.2].forEach((at, i) => rustle({ at, length: 0.08 + i * 0.02, from: 4200, to: 5600 - i * 500, volume: 0.022, q: 2.5 })),
  wrap: () => [0, 0.07, 0.13, 0.24, 0.31].forEach((at) => rustle({ at, length: 0.09, from: 2600 + Math.random() * 2400, to: 5200, volume: 0.045, q: 1.4 })),
  sheet: () => rustle({ length: 0.16, from: 1500, to: 520, volume: 0.03 }),
  stamp: () => { thud(0.12); rustle({ at: 0.02, length: 0.1, from: 900, to: 300, volume: 0.03 }); }
};

/** paper, pen, wrap, sheet o stamp. Sin permiso o sin toque previo no hace nada. */
export function play(name) {
  if (!getPref('sound') || document.hidden || navigator.userActivation?.hasBeenActive === false) return;
  try {
    if (open()) SOUNDS[name]();
  } catch { /* un sonido nunca debe interrumpir lo que se está haciendo */ }
}
