/**
 * Sintetizador Web Audio em tempo real para as músicas de demonstração.
 * Permite testar toda a iluminação Ambilight, visualizadores e batidas
 * imediatamente sem depender de arquivos externos ou links quebrados.
 */
export class DemoSynthEngine {
  private ctx: AudioContext;
  private destination: AudioNode;
  private timerId: number | null = null;
  private step = 0;
  private style: string = 'ambient';
  private active = false;

  constructor(ctx: AudioContext, destination: AudioNode) {
    this.ctx = ctx;
    this.destination = destination;
  }

  start(style: string = 'ambient') {
    this.stop();
    this.style = style;
    this.active = true;
    this.step = 0;

    const bpm =
      style === 'synthwave' ? 112 :
      style === 'electronic' ? 120 :
      style === 'lofi' ? 78 :
      style === 'cinematic' ? 72 : 64;

    const stepMs = (60 / bpm / 2) * 1000;
    this.triggerStep();
    this.timerId = window.setInterval(() => this.triggerStep(), stepMs);
  }

  stop() {
    this.active = false;
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  private playTone(freq: number, dur: number, type: OscillatorType, gainAmt: number, attack = 0.04) {
    if (!this.active) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(this.style === 'lofi' ? 950 : this.style === 'synthwave' ? 2200 : 1400, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainAmt, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.destination);

    osc.start(now);
    osc.stop(now + dur + 0.05);
  }

  private playKick(gainAmt = 0.28) {
    if (!this.active) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.16);
    gain.gain.setValueAtTime(gainAmt, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    osc.connect(gain);
    gain.connect(this.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  private triggerStep() {
    if (!this.active || this.ctx.state !== 'running') return;

    const chords: number[][] =
      this.style === 'synthwave'
        ? [[220, 261.63, 329.63], [174.61, 220, 261.63], [196, 246.94, 293.66], [164.81, 196, 246.94]]
        : this.style === 'lofi'
        ? [[261.63, 329.63, 392, 493.88], [220, 261.63, 329.63, 392], [174.61, 220, 261.63, 329.63], [196, 246.94, 293.66, 349.23]]
        : [[196, 246.94, 293.66], [164.81, 196, 246.94], [146.83, 174.61, 220], [130.81, 164.81, 196]];

    const chord = chords[Math.floor(this.step / 8) % chords.length];
    const subStep = this.step % 8;

    // Bass / Kick
    if (subStep === 0 || (this.style === 'synthwave' && subStep === 4) || (this.style === 'lofi' && subStep === 5)) {
      this.playKick(this.style === 'piano' ? 0.08 : 0.26);
      this.playTone(chord[0] / 2, 0.9, this.style === 'synthwave' ? 'sawtooth' : 'sine', 0.14, 0.03);
    }

    // Pad / Chord
    if (subStep === 0) {
      chord.forEach((n) => {
        this.playTone(n, 2.6, this.style === 'piano' ? 'triangle' : 'sine', 0.055, 0.25);
      });
    }

    // Arpeggio / Melody
    if (subStep % 2 === 0 && Math.random() > 0.2) {
      const note = chord[subStep % chord.length] * 2;
      this.playTone(note, 0.55, 'triangle', 0.04, 0.02);
    }

    this.step++;
  }
}
