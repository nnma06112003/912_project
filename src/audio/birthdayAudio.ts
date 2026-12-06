import { birthdayConfig } from '../config/birthdayConfig';

interface NoteEvent {
  freq: number;
  beats: number;
}

// "Happy Birthday to You" in F major (frequencies in Hz)
const HAPPY_BIRTHDAY_MELODY: NoteEvent[] = [
  // Happy birthday to you
  { freq: 261.63, beats: 0.75 }, // C4
  { freq: 261.63, beats: 0.25 }, // C4
  { freq: 293.66, beats: 1.0 },  // D4
  { freq: 261.63, beats: 1.0 },  // C4
  { freq: 349.23, beats: 1.0 },  // F4
  { freq: 329.63, beats: 2.0 },  // E4
  // Happy birthday to you
  { freq: 261.63, beats: 0.75 }, // C4
  { freq: 261.63, beats: 0.25 }, // C4
  { freq: 293.66, beats: 1.0 },  // D4
  { freq: 261.63, beats: 1.0 },  // C4
  { freq: 392.0, beats: 1.0 },   // G4
  { freq: 349.23, beats: 2.0 },  // F4
  // Happy birthday dear [Name]
  { freq: 261.63, beats: 0.75 }, // C4
  { freq: 261.63, beats: 0.25 }, // C4
  { freq: 523.25, beats: 1.0 },  // C5
  { freq: 440.0, beats: 1.0 },   // A4
  { freq: 349.23, beats: 1.0 },  // F4
  { freq: 329.63, beats: 1.0 },  // E4
  { freq: 293.66, beats: 1.8 },  // D4
  // Happy birthday to you
  { freq: 466.16, beats: 0.75 }, // Bb4
  { freq: 466.16, beats: 0.25 }, // Bb4
  { freq: 440.0, beats: 1.0 },   // A4
  { freq: 349.23, beats: 1.0 },  // F4
  { freq: 392.0, beats: 1.0 },   // G4
  { freq: 349.23, beats: 2.5 },  // F4
];

class BirthdayAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = !birthdayConfig.audio.enabledByDefault;
  private melodyTimers: number[] = [];

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stopMelody();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  /** Soft music-box chime note */
  private playChimeNote(freq: number, startTime: number, durationSec: number): void {
    const ctx = this.ctx;
    if (!ctx || this.muted) return;

    const masterVol = birthdayConfig.audio.masterVolume;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, startTime);

    // Subtle bell overtone
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, startTime);

    const overtoneGain = ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.14, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(masterVol * 0.45, startTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec + 0.35);

    osc1.connect(gain);
    osc2.connect(overtoneGain);
    overtoneGain.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(startTime + durationSec + 0.4);
    osc2.stop(startTime + durationSec + 0.4);
  }

  /** Gentle puff sound when a candle extinguishes */
  public playCandleOutSound(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const duration = 0.22;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(650, ctx.currentTime);
    filter.Q.setValueAtTime(1.2, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(birthdayConfig.audio.masterVolume * 0.35, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    noise.start();
  }

  /** Sparkly chime when relighting candles */
  public playRelightSound(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      this.playChimeNote(freq, now + i * 0.06, 0.25);
    });
  }

  /** Plays the celebratory "Happy Birthday" music-box melody */
  public playBirthdayMelody(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.stopMelody();

    const beatDuration = 0.44;
    let cursor = ctx.currentTime + 0.25;

    for (const note of HAPPY_BIRTHDAY_MELODY) {
      const noteDuration = note.beats * beatDuration;
      this.playChimeNote(note.freq, cursor, noteDuration * 0.9);
      cursor += noteDuration;
    }
  }

  public stopMelody(): void {
    for (const id of this.melodyTimers) {
      window.clearTimeout(id);
    }
    this.melodyTimers = [];
  }
}

export const birthdayAudio = new BirthdayAudioEngine();
