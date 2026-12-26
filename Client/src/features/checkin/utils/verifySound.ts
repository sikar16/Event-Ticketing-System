/**
 * Verify-result sounds shared by the verify page (ported from Debora).
 * Plays the WAVs in /public/sounds, falling back to a synthesized tone.
 */

type Sound = 'VALID' | 'ALREADY_VERIFIED' | 'INVALID';

function playSynthesizedSound(type: Sound) {
  try {
    const Ctx = window.AudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();

    if (type === 'VALID') {
      const now = ctx.currentTime;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(1046.5, now);
      osc1.start(now);
      osc1.stop(now + 0.15);

      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(1318.5, now + 0.12);
      osc2.start(now + 0.12);
      osc2.stop(now + 0.35);

      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);
      setTimeout(() => ctx.close().catch(() => undefined), 500);
    } else if (type === 'ALREADY_VERIFIED') {
      const now = ctx.currentTime;
      [0, 0.11, 0.22].forEach((delay, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(440 - i * 40, now + delay);
        gain.gain.setValueAtTime(0.14, now + delay);
        gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.09);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + delay);
        osc.stop(now + delay + 0.1);
      });
      setTimeout(() => ctx.close().catch(() => undefined), 500);
    } else {
      const now = ctx.currentTime;
      [0, 0.13].forEach((delay) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(160, now + delay);
        gain.gain.setValueAtTime(0.12, now + delay);
        gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.1);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + delay);
        osc.stop(now + delay + 0.11);
      });
      setTimeout(() => ctx.close().catch(() => undefined), 500);
    }
  } catch {
    /* ignore audio failures */
  }
}

function playAudioFile(url: string, fallbackType: Sound) {
  try {
    const audio = new Audio(url);
    audio.volume = 0.9;
    const playPromise = audio.play();
    if (playPromise !== undefined) {
      playPromise.catch(() => {
        playSynthesizedSound(fallbackType);
      });
    }
  } catch {
    playSynthesizedSound(fallbackType);
  }
}

/** Gate feedback: VALID chime, ALREADY_VERIFIED warning, anything else error buzz. */
export function playVerifySound(type: string) {
  if (type === 'VALID') {
    playAudioFile('/sounds/success.wav', 'VALID');
  } else if (type === 'ALREADY_VERIFIED') {
    playAudioFile('/sounds/warning.wav', 'ALREADY_VERIFIED');
  } else {
    playAudioFile('/sounds/error.wav', 'INVALID');
  }
}
