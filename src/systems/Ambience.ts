// Background music starts only after a player gesture; procedural ambience adds gameplay feedback.
export class Ambience {
  private readonly menu = '/assets/audio/music/Backsound%20Menu%20Utama.mp3';
  private readonly basement = '/assets/audio/music/Backsound%20Penjara%20B1.mp3';
  private readonly exploration = '/assets/audio/Backsound%20Game%20The%20Last%20Night.mp3';
  private readonly music = new Audio(this.menu);
  private track = this.menu;
  private explorationFailed = false;
  private started = false;
  private readonly doorOpen = '/assets/audio/MembukaPintu_SoundEffect.mp3';
  private readonly doorClose = '/assets/audio/MenutupPintu-SoundEffect.mp3';
  private context?: AudioContext;
  private output?: GainNode;
  private level = 1;
  private readonly musicLevel = 0.28;
  private readonly doorLevel = 0.55;
  private readonly playingDoors = new Set<HTMLAudioElement>();

  setVolume(percent: number): void {
    this.level = Math.min(100, Math.max(0, percent)) / 100;
    this.music.volume = this.musicLevel * this.level;
    for (const sound of this.playingDoors) sound.volume = this.doorLevel * this.level;
    if (this.output) this.output.gain.value = this.level;
  }

  private volume?: GainNode;
  private target = 0;
  private pulse?: OscillatorNode;

  constructor() {
    this.music.loop = true;
    this.music.preload = 'auto';
    this.music.volume = this.musicLevel;
  }

  private playMusic(): void {
    if (!this.music.paused) return;
    const track = this.track;
    void this.music.play().catch(error => {
      if (track !== this.track || error.name === 'AbortError' || error.name === 'NotAllowedError') return;
      console.warn('Musik gagal diputar:', track, error);
      if (track === this.exploration) {
        this.explorationFailed = true;
        this.setArea(false);
      }
    });
  }

  private setArea(underground: boolean): void {
    const next = underground || this.explorationFailed ? this.basement : this.exploration;
    if (next === this.track) return;
    this.music.pause();
    this.music.src = this.track = next;
    this.playMusic();
  }

  unlock = (): void => {
    this.playMusic();
    if (this.started && this.context?.state !== 'running') this.resumeContext();
  };

  start(underground: boolean): void {
    this.started = true;
    this.setArea(underground);
    this.resumeContext();
  }

  private resumeContext(): void {
    if (!window.AudioContext) return;
    if (!this.context) {
      const ctx = this.context = new AudioContext();
      this.output = ctx.createGain();
      this.output.gain.value = this.level;
      this.output.connect(ctx.destination);
      const master = this.volume = ctx.createGain();
      master.gain.value = 0;
      master.connect(this.output);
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
      this.pulse = ctx.createOscillator();
      const tremor = ctx.createGain();
      tremor.gain.value = 0.27;
      this.pulse.frequency.value = 0.093;
      this.pulse.connect(tremor).connect(bus.gain);
      this.pulse.start();
    }
    if (this.context.state === 'suspended') void this.context.resume().catch(() => {});
  };

  playDoor(open: boolean): void {
    if (document.hidden) return;
    const sound = new Audio(open ? this.doorOpen : this.doorClose);
    sound.volume = this.doorLevel * this.level;
    this.playingDoors.add(sound);
    const release = () => { this.playingDoors.delete(sound); };
    sound.addEventListener('ended', release, { once: true });
    sound.addEventListener('error', release, { once: true });
    void sound.play().catch(release);
  }

  private stride = 0;

  step(distance: number, quiet: boolean, threat: number): void {
    this.stride += distance;
    const ctx = this.context;
    if (this.stride < (quiet ? 0.85 : 1.35) || !ctx || ctx.state !== 'running' || document.hidden) return;
    this.stride = 0;
    const t = ctx.currentTime;
    const tone = ctx.createOscillator(), gain = ctx.createGain();
    tone.type = 'triangle';
    tone.frequency.setValueAtTime(125 + Math.random()*25,t);
    tone.frequency.exponentialRampToValueAtTime(39,t+0.12);
    gain.gain.setValueAtTime(0.001,t);
    gain.gain.linearRampToValueAtTime(quiet ? 0.018 : 0.066 + threat*0.03,t+0.009);
    gain.gain.exponentialRampToValueAtTime(0.001,t+0.19);
    tone.connect(gain).connect(this.output!);
    tone.start(t);
    tone.stop(t+0.2);
  }

  knock(): void {
    const ctx = this.context;
    if (!ctx || ctx.state !== 'running' || document.hidden) return;
    for (const delay of [0.18, 0.47, 1.16]) {
      const start = ctx.currentTime + delay;
      const sound = ctx.createOscillator();
      const gain = ctx.createGain();
      sound.frequency.setValueAtTime(183, start);
      sound.frequency.exponentialRampToValueAtTime(63, start + 0.14);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.115, start + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.32);
      sound.connect(gain).connect(this.output!);
      sound.start(start);
      sound.stop(start + 0.33);
    }
  }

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
      bolt.connect(gain).connect(this.output!);
      bolt.start(start);
      bolt.stop(start + 0.13);
    }
  }

  update(underground: boolean, silent: boolean, proximity = 0): void {
    if (this.started && !silent) this.setArea(underground);
    const threat = Math.round(proximity * 20) / 20;
    const next = silent ? 0 : (underground ? 0.078 : 0.042) + threat * 0.055;
    if (!this.context || !this.volume || this.target === next) return;
    this.target = next;
    this.pulse?.frequency.setTargetAtTime(0.093 + 1.7 * threat, this.context.currentTime, 0.24);
    this.volume.gain.setTargetAtTime(next, this.context.currentTime, silent ? 0.06 : 0.8);
  }

  dispose(): void {
    for (const sound of this.playingDoors) sound.pause();
    this.playingDoors.clear();
    this.music.pause();
    this.track = '';
    this.music.removeAttribute('src');
    this.music.load();
    void this.context?.close();
  }
}
