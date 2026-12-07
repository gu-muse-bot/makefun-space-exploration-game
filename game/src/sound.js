// Sound with no audio files: every sound is a WebAudio oscillator built in code. The
// context is created on the first user gesture (browsers forbid it before that); in the
// screenshot scenes there is no gesture, so every call is a safe no-op there.
export function createSound() {
  let context = null;
  let thrustOsc = null;
  let thrustGain = null;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  /** Call from any user gesture (start, key press) so later sounds are allowed. */
  function unlock() {
    const ctx = ensure();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function blip(frequency, seconds, type, gainValue) {
    const ctx = ensure();
    if (!ctx || ctx.state !== 'running') return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(gainValue || 0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  }

  return {
    unlock,
    /** A short ping while the scan ring is growing. */
    scanTick() {
      blip(880, 0.12, 'sine', 0.05);
    },
    /** Two-note chime when a body is charted. */
    discover() {
      blip(523, 0.25, 'sine', 0.09);
      setTimeout(() => blip(784, 0.35, 'sine', 0.09), 90);
    },
    land() {
      blip(196, 0.2, 'triangle', 0.1);
    },
    harvest() {
      blip(392, 0.18, 'triangle', 0.09);
      setTimeout(() => blip(587, 0.3, 'triangle', 0.09), 80);
    },
    complete() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => blip(f, 0.4, 'sine', 0.1), i * 110));
    },
    warn() {
      blip(220, 0.3, 'sawtooth', 0.05);
    },
    /** A soft engine hum while thrusting; silent when the ship coasts. */
    setThrust(on) {
      const ctx = ensure();
      if (!ctx) return;
      if (on && !thrustOsc) {
        if (ctx.state !== 'running') return;
        thrustOsc = ctx.createOscillator();
        thrustGain = ctx.createGain();
        thrustOsc.type = 'sawtooth';
        thrustOsc.frequency.value = 55;
        thrustGain.gain.value = 0.025;
        thrustOsc.connect(thrustGain).connect(ctx.destination);
        thrustOsc.start();
      } else if (!on && thrustOsc) {
        try { thrustOsc.stop(); } catch { /* already stopped */ }
        thrustOsc = null;
        thrustGain = null;
      }
    },
  };
}
