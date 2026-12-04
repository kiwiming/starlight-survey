// Synthesised sound only: every effect is an oscillator through WebAudio,
// no audio files and no network. The context starts on the first gesture.

/** Fresh audio state; nothing sounds until unlockAudio runs on a gesture. */
export function createAudio() {
  return {
    context: null,
    muted: false,
    thrustGain: null,
    thrustOscillator: null,
    alarmTimer: 0,
  };
}

/** Create (or resume) the audio context after a user gesture. */
export function unlockAudio(audio) {
  if (!audio) return;
  if (audio.context) {
    if (audio.context.state === 'suspended') audio.context.resume();
    return;
  }
  const Context = window.AudioContext ?? window.webkitAudioContext;
  if (!Context) return;
  audio.context = new Context();
  audio.thrustOscillator = audio.context.createOscillator();
  audio.thrustOscillator.type = 'sawtooth';
  audio.thrustOscillator.frequency.value = 52;
  audio.thrustGain = audio.context.createGain();
  audio.thrustGain.gain.value = 0;
  audio.thrustOscillator.connect(audio.thrustGain);
  audio.thrustGain.connect(audio.context.destination);
  audio.thrustOscillator.start();
}

/** The engine hum follows thrust: louder and higher while the engines fire. */
export function setThrustHum(audio, thrusting) {
  if (!audio || !audio.context || !audio.thrustGain) return;
  const target = audio.muted ? 0 : thrusting ? 0.05 : 0;
  audio.thrustGain.gain.setTargetAtTime(target, audio.context.currentTime, 0.08);
  audio.thrustOscillator.frequency.setTargetAtTime(
    thrusting ? 74 : 52,
    audio.context.currentTime,
    0.1,
  );
}

/** One short tone: a frequency that slides, fades, and stops. */
function blip(audio, frequency, endFrequency, duration, volume, type) {
  if (!audio || !audio.context || audio.muted) return;
  const now = audio.context.currentTime;
  const oscillator = audio.context.createOscillator();
  const gain = audio.context.createGain();
  oscillator.type = type ?? 'sine';
  oscillator.frequency.setValueAtTime(frequency, now);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), now + duration);
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  oscillator.connect(gain);
  gain.connect(audio.context.destination);
  oscillator.start(now);
  oscillator.stop(now + duration + 0.02);
}

/** The scan ping: a high note that falls away. */
export function playScanPing(audio) {
  blip(audio, 880, 320, 0.5, 0.12, 'sine');
}

/** The discovery chime: three rising notes that land the moment. */
export function playDiscoveryChime(audio) {
  if (!audio || !audio.context || audio.muted) return;
  [523, 659, 784].forEach((frequency, index) => {
    window.setTimeout(() => blip(audio, frequency, frequency, 0.35, 0.14, 'triangle'), index * 110);
  });
}

/** The landing thud: a low, short knock. */
export function playLandThud(audio) {
  blip(audio, 140, 55, 0.25, 0.2, 'sine');
}

/** The low-fuel alarm, at most once a second. */
export function playLowFuelAlarm(audio, dt) {
  if (!audio) return;
  audio.alarmTimer -= dt;
  if (audio.alarmTimer > 0) return;
  audio.alarmTimer = 1;
  blip(audio, 220, 180, 0.18, 0.08, 'square');
}

/** The victory fanfare: a rising run of five notes. */
export function playVictoryFanfare(audio) {
  if (!audio || !audio.context || audio.muted) return;
  [392, 523, 659, 784, 1047].forEach((frequency, index) => {
    window.setTimeout(() => blip(audio, frequency, frequency, 0.4, 0.13, 'triangle'), index * 130);
  });
}
