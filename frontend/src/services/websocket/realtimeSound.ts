export type RealtimeSoundKind = 'activity' | 'notification';

const preferenceKey = 'realtime-dashboard-sound';
let audioContext: AudioContext | null = null;

export function isRealtimeSoundEnabled(): boolean {
  return window.localStorage.getItem(preferenceKey) !== 'off';
}

export function setRealtimeSoundEnabled(enabled: boolean): void {
  window.localStorage.setItem(preferenceKey, enabled ? 'on' : 'off');
  if (enabled) {
    const context = getAudioContext();
    if (context.state === 'suspended') void context.resume();
  }
}

export function playRealtimeSound(kind: RealtimeSoundKind): void {
  if (!isRealtimeSoundEnabled()) return;

  const context = getAudioContext();
  const notes = kind === 'notification' ? [880, 1174] : [587, 784];
  void context.resume().then(() => {
    const startAt = context.currentTime;
    notes.forEach((frequency, index) => {
      const start = startAt + index * 0.13;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.045, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.11);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.12);
    });
  }).catch(() => {
    // Some browsers require the user to enable audio with the header button first.
  });
}

function getAudioContext(): AudioContext {
  if (!audioContext) audioContext = new window.AudioContext();
  return audioContext;
}
