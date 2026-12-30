let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === "suspended") {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function playToneSequence(notes: Array<{ freq: number; delay: number; duration: number; gain: number }>) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  for (const note of notes) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(note.freq, now + note.delay);

    gain.gain.setValueAtTime(0.0001, now + note.delay);
    gain.gain.exponentialRampToValueAtTime(note.gain, now + note.delay + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + note.delay + note.duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + note.delay);
    osc.stop(now + note.delay + note.duration + 0.02);
  }
}

export function playWakeChime() {
  playToneSequence([
    { freq: 523.25, delay: 0, duration: 0.16, gain: 0.055 },
    { freq: 659.25, delay: 0.08, duration: 0.22, gain: 0.06 },
  ]);
}

export function playConfirmChime() {
  playToneSequence([
    { freq: 587.33, delay: 0, duration: 0.12, gain: 0.045 },
    { freq: 880, delay: 0.07, duration: 0.24, gain: 0.05 },
  ]);
}

export function playSleepChime() {
  playToneSequence([
    { freq: 659.25, delay: 0, duration: 0.15, gain: 0.04 },
    { freq: 440, delay: 0.09, duration: 0.26, gain: 0.035 },
  ]);
}

export function playErrorChime() {
  playToneSequence([
    { freq: 330, delay: 0, duration: 0.14, gain: 0.045 },
    { freq: 261.63, delay: 0.1, duration: 0.22, gain: 0.04 },
  ]);
}
