/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private currentSource: AudioBufferSourceNode | null = null;

  private initCtx() {
    if (!this.ctx) {
      // @ts-ignore
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioContextClass();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  public setSound(type: 'off' | 'white' | 'rain' | 'cafe' | 'forest') {
    this.stop();
    if (type === 'off') return;

    try {
      this.initCtx();
      if (!this.ctx) return;

      const sampleRate = this.ctx.sampleRate;
      const bufferLength = sampleRate * 3; // 3 seconds buffer
      const buffer = this.ctx.createBuffer(2, bufferLength, sampleRate);

      for (let channel = 0; channel < 2; channel++) {
        const data = buffer.getChannelData(channel);
        for (let i = 0; i < bufferLength; i++) {
          const r = Math.random() * 2 - 1;
          if (type === 'white') {
            data[i] = r;
          } else if (type === 'rain') {
            // Crackling and rushing rain sounds
            data[i] = r * 0.55 * (Math.random() > 0.97 ? 3 : 1);
          } else if (type === 'cafe') {
            // Muffled hum of cafe speech/activity
            data[i] = r * 0.18 * (Math.random() > 0.998 ? 4 : 1);
          } else if (type === 'forest') {
            // Wind rustle + simulated ambient pulse
            data[i] = r * 0.12 * (1 + Math.sin(i / 700));
          }
        }
      }

      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      
      const freqs = { white: 900, rain: 2200, cafe: 1300, forest: 650 };
      filter.frequency.value = freqs[type];

      const gain = this.ctx.createGain();
      const gains = { white: 0.15, rain: 0.25, cafe: 0.2, forest: 0.18 };
      gain.gain.value = gains[type];

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);

      src.start();
      this.currentSource = src;
    } catch (e) {
      console.warn('Audio synthesis failed:', e);
    }
  }

  public playChime() {
    this.playNotification('chime', 50);
  }

  public playNotification(type: string, volumePercent: number = 50) {
    try {
      this.initCtx();
      if (!this.ctx) return;
      const volume = volumePercent / 100;

      if (type === 'chime' || type === 'default') {
        const now = this.ctx.currentTime;
        const notes = [
          { f: 523.25, t: 0 },   // C5
          { f: 659.25, t: 0.12 }, // E5
          { f: 783.99, t: 0.24 }, // G5
          { f: 1046.50, t: 0.36 } // C6
        ];
        notes.forEach(({ f, t }) => {
          if (!this.ctx) return;
          const o = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          o.connect(g);
          g.connect(this.ctx.destination);
          o.frequency.value = f;
          g.gain.setValueAtTime(0.15 * volume, now + t);
          g.gain.exponentialRampToValueAtTime(0.001, now + t + 0.4);
          o.start(now + t);
          o.stop(now + t + 0.5);
        });
      } else if (type === 'bell') {
        const now = this.ctx.currentTime;
        const o1 = this.ctx.createOscillator();
        const o2 = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o1.connect(g);
        o2.connect(g);
        g.connect(this.ctx.destination);
        o1.type = 'sine';
        o1.frequency.value = 880;
        o2.type = 'sine';
        o2.frequency.value = 1760;
        g.gain.setValueAtTime(0, now);
        g.gain.linearRampToValueAtTime(0.25 * volume, now + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
        o1.start(now);
        o2.start(now);
        o1.stop(now + 1.3);
        o2.stop(now + 1.3);
      } else if (type === 'bowl') {
        const now = this.ctx.currentTime;
        const fundamental = 293.66;
        const partials = [1, 1.95, 2.76, 3.86];
        partials.forEach((mult, index) => {
          if (!this.ctx) return;
          const o = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          o.connect(g);
          g.connect(this.ctx.destination);
          o.frequency.value = fundamental * mult;
          o.type = index === 0 ? 'sine' : 'triangle';
          const amp = (0.12 / (index + 1)) * volume;
          g.gain.setValueAtTime(0, now);
          g.gain.linearRampToValueAtTime(amp, now + 0.08);
          g.gain.exponentialRampToValueAtTime(0.001, now + 2.0);
          o.start(now);
          o.stop(now + 2.1);
        });
      } else if (type === 'digital') {
        const now = this.ctx.currentTime;
        const o1 = this.ctx.createOscillator();
        const o2 = this.ctx.createOscillator();
        const g1 = this.ctx.createGain();
        const g2 = this.ctx.createGain();
        o1.connect(g1);
        o2.connect(g2);
        g1.connect(this.ctx.destination);
        g2.connect(this.ctx.destination);
        
        o1.frequency.value = 587.33; // D5
        o1.type = 'triangle';
        g1.gain.setValueAtTime(0.12 * volume, now);
        g1.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        o1.start(now);
        o1.stop(now + 0.2);

        o2.frequency.value = 880; // A5
        o2.type = 'triangle';
        g2.gain.setValueAtTime(0, now);
        g2.gain.setValueAtTime(0.12 * volume, now + 0.08);
        g2.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        o2.start(now + 0.08);
        o2.stop(now + 0.3);
      } else if (type === 'gong') {
        const now = this.ctx.currentTime;
        const baseFreq = 110;
        const overs = [1, 1.414, 2, 2.5];
        overs.forEach((mult, index) => {
          if (!this.ctx) return;
          const o = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          const f = this.ctx.createBiquadFilter();
          
          o.connect(f);
          f.connect(g);
          g.connect(this.ctx.destination);
          
          o.frequency.value = baseFreq * mult;
          o.type = index === 0 ? 'sine' : 'sawtooth';
          
          f.type = 'lowpass';
          f.frequency.value = 350;

          const amp = (0.15 / (index + 1)) * volume;
          g.gain.setValueAtTime(0, now);
          g.gain.linearRampToValueAtTime(amp, now + 0.05);
          g.gain.exponentialRampToValueAtTime(0.001, now + 2.5);
          o.start(now);
          o.stop(now + 2.6);
        });
      }
    } catch (e) {
      console.warn('Notification sound failed:', e);
    }
  }

  public stop() {
    if (this.currentSource) {
      try {
        this.currentSource.stop();
      } catch (e) {}
      this.currentSource = null;
    }
  }
}

export const audioEngine = new AmbientAudioEngine();
