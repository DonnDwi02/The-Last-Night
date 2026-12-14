// Quiet detuned drone with a slow breath. Audio starts only on player input.
export class Ambience {
  private context?: AudioContext;
  private volume?: GainNode;
  private target = 0;

  start = (): void => {
    if (!window.AudioContext) return;
    if (!this.context) {
      const ctx = this.context = new AudioContext();
      const master = this.volume = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);
      const bus = ctx.createGain();
      bus.gain.value = 0.7;
      bus.connect(master);
      const tone = (frequency: number, level: number, output: AudioNode | AudioParam) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.value = frequency;
        gain.gain.value = level;
        osc.connect(gain);
        if (output instanceof AudioParam) gain.connect(output);
        else gain.connect(output);
        osc.start();
      };
      tone(56, 0.52, bus);
      tone(56.42, 0.38, bus);
      tone(83.6, 0.25, bus);
      tone(169.1, 0.08, bus);
      tone(0.093, 0.27, bus.gain);
    }
    if (this.context.state === 'suspended') void this.context.resume().catch(() => {});
  };

  playLatch(): void {
    const ctx = this.context;
    if (!ctx || ctx.state !== 'running' || document.hidden) return;
    // Two short transients for the bolt releasing and striking the frame.
    for (const [offset, frequency] of [[0, 740], [0.085, 195]]) {
      const start = ctx.currentTime + offset;
      const bolt = ctx.createOscillator();
      const gain = ctx.createGain();
      bolt.type = 'triangle';
      bolt.frequency.setValueAtTime(frequency, start);
      bolt.frequency.exponentialRampToValueAtTime(frequency / 3, start + 0.07);
      gain.gain.setValueAtTime(0.075, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.12);
      bolt.connect(gain).connect(ctx.destination);
      bolt.start(start);
      bolt.stop(start + 0.13);
    }
  }

  update(underground: boolean, silent: boolean): void {
    const next = silent ? 0 : underground ? 0.078 : 0.042;
    if (!this.context || !this.volume || this.target === next) return;
    this.target = next;
    this.volume.gain.setTargetAtTime(next, this.context.currentTime, silent ? 0.06 : 0.8);
  }

  dispose(): void {
    void this.context?.close();
  }
}
