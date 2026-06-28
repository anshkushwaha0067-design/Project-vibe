/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  // Resume context if suspended (browser autoplay policy)
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

export function playXpGainSound() {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(523.25, now); // C5
  osc.frequency.setValueAtTime(783.99, now + 0.1); // G5

  gain.gain.setValueAtTime(0.15, now);
  gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + 0.3);
}

export function playLevelUpSound() {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const gain = ctx.createGain();
  gain.connect(ctx.destination);

  const playNote = (freq: number, start: number, duration: number) => {
    const osc = ctx.createOscillator();
    const noteGain = ctx.createGain();
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);
    
    noteGain.gain.setValueAtTime(0.15, start);
    noteGain.gain.exponentialRampToValueAtTime(0.01, start + duration);
    
    osc.connect(noteGain);
    noteGain.connect(gain);
    
    osc.start(start);
    osc.stop(start + duration);
  };

  playNote(261.63, now, 0.15); // C4
  playNote(329.63, now + 0.12, 0.15); // E4
  playNote(392.00, now + 0.24, 0.15); // G4
  playNote(523.25, now + 0.36, 0.4); // C5
}

export function playSmsNotificationSound() {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(880, now); // A5
  osc.frequency.setValueAtTime(1200, now + 0.08);

  gain.gain.setValueAtTime(0.1, now);
  gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + 0.2);
}

export function playTaskCompletedSound() {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(587.33, now); // D5
  osc.frequency.setValueAtTime(659.25, now + 0.08); // E5
  osc.frequency.setValueAtTime(880.00, now + 0.16); // A5
  osc.frequency.setValueAtTime(1174.66, now + 0.24); // D6

  gain.gain.setValueAtTime(0.12, now);
  gain.gain.setValueAtTime(0.12, now + 0.24);
  gain.gain.exponentialRampToValueAtTime(0.01, now + 0.5);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + 0.5);
}

// A handle to stop the repeating phone ring sound
export interface ActiveRingHandle {
  stop: () => void;
}

export function playPhoneRingSound(): ActiveRingHandle {
  const ctx = getAudioContext();
  if (!ctx) return { stop: () => {} };

  const gainNode = ctx.createGain();
  gainNode.connect(ctx.destination);
  gainNode.gain.setValueAtTime(0.12, ctx.currentTime);

  let isRinging = true;
  const oscillators: OscillatorNode[] = [];

  const ringCycle = () => {
    if (!isRinging || !ctx) return;
    const now = ctx.currentTime;

    // Create dual-tone ring sound (traditional telephone ring 440Hz + 480Hz)
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(450, now);
    
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(400, now);

    const localGain = ctx.createGain();
    localGain.connect(gainNode);
    localGain.gain.setValueAtTime(0, now);
    
    // Simulate a standard ring pattern: pulse-pulse-pause
    // Ring 1
    localGain.gain.linearRampToValueAtTime(0.8, now + 0.05);
    localGain.gain.linearRampToValueAtTime(0, now + 0.4);
    // Ring 2
    localGain.gain.linearRampToValueAtTime(0.8, now + 0.5);
    localGain.gain.linearRampToValueAtTime(0, now + 0.9);

    osc1.connect(localGain);
    osc2.connect(localGain);

    osc1.start(now);
    osc2.start(now);

    osc1.stop(now + 1.2);
    osc2.stop(now + 1.2);

    oscillators.push(osc1, osc2);

    // Repeat every 3 seconds
    setTimeout(() => {
      if (isRinging) {
        ringCycle();
      }
    }, 3000);
  };

  ringCycle();

  return {
    stop: () => {
      isRinging = false;
      gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
      setTimeout(() => {
        try {
          oscillators.forEach(osc => osc.stop());
        } catch (e) {}
      }, 150);
    }
  };
}
