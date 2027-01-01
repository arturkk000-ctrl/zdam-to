/* ============================================================
   ZdamTo Elbląg — Subtle Optional Web Audio Synthesizer
   Zero external audio files; muted cleanly until user enables.
   ============================================================ */

(function (window) {
  'use strict';

  class SoundFX {
    constructor() {
      this.enabled = false;
      this.ctx = null;
    }

    ensureContext() {
      if (!this.ctx && typeof window.AudioContext !== 'undefined') {
        this.ctx = new window.AudioContext();
      } else if (!this.ctx && typeof window.webkitAudioContext !== 'undefined') {
        this.ctx = new window.webkitAudioContext();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    setEnabled(val) {
      this.enabled = Boolean(val);
      if (this.enabled) {
        this.ensureContext();
        this.playTone(520, 0.06, 'sine', 0.05);
      }
    }

    playTone(freq, duration, type, volume, delay) {
      if (!this.enabled) return;
      this.ensureContext();
      if (!this.ctx) return;

      const t = this.ctx.currentTime + (delay || 0);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(volume || 0.08, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + duration + 0.02);
    }

    playCorrect() {
      this.playTone(523.25, 0.14, 'triangle', 0.09, 0);
      this.playTone(659.25, 0.22, 'triangle', 0.09, 0.09);
    }

    playWrong() {
      this.playTone(220, 0.18, 'sawtooth', 0.06, 0);
      this.playTone(175, 0.28, 'sawtooth', 0.055, 0.12);
    }

    playBlinkerTick() {
      this.playTone(880, 0.025, 'square', 0.016, 0);
    }

    playHornBrief() {
      this.playTone(392, 0.16, 'triangle', 0.055, 0);
      this.playTone(494, 0.16, 'triangle', 0.045, 0);
    }

    playPassFanfare() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        this.playTone(n, 0.28, 'triangle', 0.08, idx * 0.09);
      });
    }
  }

  window.soundFX = new SoundFX();
})(window);
