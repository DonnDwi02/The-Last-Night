const surfaces = { concrete: 'Beton', soil: 'Tanah', wood: 'Kayu', stairs: 'Tangga' };
export type SoundArea = 'B1' | 'courtyard' | 'L1' | 'L2';
export type Alert = 'calm' | 'search' | 'chase';

// Background music starts only after a player gesture; procedural ambience adds gameplay feedback.
export class Ambience {
  private readonly menu = './assets/audio/music/Backsound%20Menu%20Utama.mp3';
  private readonly basement = './assets/audio/music/Backsound%20Penjara%20B1.mp3';
  private readonly exploration = './assets/audio/Backsound%20Game%20The%20Last%20Night.mp3';
  private readonly music = new Audio();
  private track = this.menu;
  private readonly tension = './assets/audio/music/Backsound%20Ketegangan.mp3';
  private readonly chase = './assets/audio/music/Backsound%20Pengejaran.mp3';
  private readonly wind = './assets/audio/ambience/courtyard/AnginMalamHalaman_SoundEffect.mp3';
  private readonly failed = new Set<string>();
  private readonly positions = new Map<string, number>();
  private started = false;
  private readonly doorOpen = './assets/audio/MembukaPintu_SoundEffect.mp3';
  private readonly doorClose = './assets/audio/MenutupPintu-SoundEffect.mp3';
  private readonly childCaught = './assets/audio/ChildSlendrina_Catch_SoundEffect.mp3';
  private readonly husbandCaught = './assets/audio/SlendrinasHusband_Catch_SoundEffect.mp3';
  private context?: AudioContext;
  private output?: GainNode;
  private level = 1;
  private musicLevel = 0.28;
  private readonly doorLevel = 0.55;
  private readonly effects = new Map<HTMLAudioElement, number>();

  setVolume(percent: number): void {
    this.level = Math.min(100, Math.max(0, percent)) / 100;
    this.music.volume = this.musicLevel * this.level;
    for (const [sound, gain] of this.effects) sound.volume = gain * this.level;
    if (this.output) this.output.gain.value = this.level;
  }

  private volume?: GainNode;
  private target = 0;
  private pulse?: OscillatorNode;

  constructor() {
    this.music.loop = true;
    this.music.preload = 'none';
    this.music.src = this.menu;
    this.music.volume = this.musicLevel;
  }

  private playMusic(): void {
    if (!this.track || !this.music.paused) return;
    const track = this.track;
    void this.music.play().catch(error => {
      if (track !== this.track || error.name === 'AbortError' || error.name === 'NotAllowedError') return;
      console.warn('Musik gagal diputar:', track, error);
      this.failed.add(track);
      if (this.started && track !== this.basement) this.switchTrack(this.basement);
    });
  }

  private setArea(area: SoundArea, alert: Alert = 'calm'): void {
    const next = alert === 'chase' ? this.chase
      : alert === 'search' || area === 'L2' ? this.tension
      : area === 'courtyard' ? this.wind
      : area === 'B1' ? this.basement : this.exploration;
    this.switchTrack(this.failed.has(next) ? this.basement : next);
  }

  private switchTrack(next: string): void {
    if (next === this.track) return;
    // Return to the prior passage instead of restarting after each pursuit.
    if (this.track) this.positions.set(this.track, this.music.currentTime);
    this.music.pause();
    this.music.src = this.track = next;
    this.music.currentTime = this.positions.get(next) ?? 0;
    this.playMusic();
  }

  unlock = (): void => {
    this.playMusic();
    if (this.started && this.context?.state !== 'running') this.resumeContext();
  };

  start(area: SoundArea): void {
    // Cancel pending menu playback too, even if the area track cannot start.
    if (!this.started) this.releaseMusic();
    this.started = true;
    this.setArea(area);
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

  private effect(path: string | HTMLAudioElement, gain: number, rate = 1, pan?: number, behind = false): HTMLAudioElement | undefined {
    if (document.hidden) return;
    const sound = typeof path === 'string' ? new Audio(path) : path;
    sound.volume = gain * this.level;
    if (behind && this.context?.state === 'running' && this.context.createPanner) {
      const direction = this.context.createPanner();
      direction.panningModel = 'HRTF';
      // The Web Audio listener faces -Z; +Z is behind the listener.
      direction.positionZ.value = 1;
      this.context.createMediaElementSource(sound).connect(direction).connect(this.context.destination);
    } else if (pan !== undefined && this.context?.state === 'running' && this.context.createStereoPanner) {
      const source = this.context.createMediaElementSource(sound);
      const direction = this.context.createStereoPanner();
      direction.pan.value = pan;
      source.connect(direction).connect(this.context.destination);
    }
    sound.playbackRate = rate;
    sound.preservesPitch = false;
    this.effects.set(sound, gain);
    const release = () => {
      this.effects.delete(sound);
      if (this.roomSound === sound) this.roomSound = undefined;
    };
    sound.addEventListener('ended', release, { once: true });
    sound.addEventListener('error', release, { once: true });
    void sound.play().catch(release);
    return sound;
  }

  latch(behind: boolean): (HTMLAudioElement | undefined)[] {
    // Layer the metal rattle over the short impact of the door.
    return [
      this.effect(this.doorClose, .85, 1.32, undefined, behind),
      this.effect('./assets/audio/interactions/items/KunciJatuh_SoundEffect.mp3', .52, .82, undefined, behind),
    ];
  }

  departingStep(index: number): HTMLAudioElement | undefined {
    return this.guardStep(index, .65 * .68 ** index, -.1 - index * .12);
  }

  approachingStep(index: number, progress: number): HTMLAudioElement | undefined {
    return this.guardStep(index, .1 + .6 * progress ** 2, .05);
  }

  private guardStep(index: number, gain: number, pan: number): HTMLAudioElement | undefined {
    const file = 'LangkahHusband0' + (index % 4 + 1) + '_SoundEffect.mp3';
    return this.effect('./assets/audio/enemies/mansion/' + file, gain, 1, pan);
  }

  escapeStep(index: number): HTMLAudioElement | undefined {
    const file = 'LangkahPemainTanah0' + (index % 4 + 1) + '_SoundEffect.mp3';
    return this.effect('./assets/audio/player/footsteps/soil/' + file, .44, 1, index % 2 ? -.15 : .15);
  }

  prepareEscapeAudio() {
    // Load while the gate opens. The ring and the voice share a single track.
    const sound = new Audio('./assets/audio/PanggilanTerakhir.wav');
    const previousLevel = this.musicLevel;
    const ctx = this.context;
    const bus = ctx?.createGain();
    const tones: OscillatorNode[] = [];
    if (ctx && bus && this.output) {
      bus.gain.value = 0;
      bus.connect(this.output);
      for (const type of ['triangle', 'sine'] as const) {
        const tone = ctx.createOscillator();
        tone.type = type;
        tone.connect(bus);
        tone.start();
        tones.push(tone);
      }
    }
    const sync = () => {
      if (document.hidden && bus && ctx) {
        bus.gain.cancelScheduledValues(ctx.currentTime);
        bus.gain.value = 0;
      }
      if (!this.effects.has(sound)) return;
      if (document.hidden) sound.pause();
      else void sound.play().catch(() => this.stopCue(sound));
    };
    document.addEventListener('visibilitychange', sync);
    this.musicLevel = .08;
    this.music.volume = this.musicLevel * this.level;
    return {
      // Follow the visible hinge angle, then reuse the pair for the low
      // beating note under the reflection. Neither outlives the cutscene.
      frame: (closed: number, reflection: number) => {
        if (!ctx || !bus || !tones.length) return;
        const moving = closed > 0 && closed < 1;
        const creak = 185 + 95 * closed + 11 * Math.sin(closed * 57);
        tones[0].frequency.value = moving ? creak : 53;
        tones[1].frequency.value = moving ? creak * 2.017 : 54.4;
        const level = moving ? .035 * Math.sin(Math.PI * closed) ** .5 : .09 * reflection;
        bus.gain.setTargetAtTime(level, ctx.currentTime, .025);
      },
      play: () => this.effect(sound, .95),
      dispose: () => {
        for (const tone of tones) tone.stop();
        bus?.disconnect();
        document.removeEventListener('visibilitychange', sync);
        this.stopCue(sound);
        this.musicLevel = previousLevel;
        this.music.volume = this.musicLevel * this.level;
      },
    };
  }

  archivePaper(): HTMLAudioElement | undefined {
    return this.effect('./assets/audio/ambience/mansion/GesekanKertasArsip_SoundEffect.mp3', .38, 1);
  }

  stopCue(sound: HTMLAudioElement): void {
    sound.pause();
    this.effects.delete(sound);
  }

  playDoor(open: boolean): void {
    this.effect(open ? this.doorOpen : this.doorClose, this.doorLevel);
  }

  pickupKey(): void {
    this.effect('./assets/audio/interactions/items/KunciJatuh_SoundEffect.mp3', 0.72, 1.23);
  }

  flashlight(on: boolean): void {
    this.effect('./assets/audio/interactions/electricity/SakelarListrik_SoundEffect.mp3', 0.68, on ? 1.45 : 1.06);
  }

  stun(): void {
    this.effect('./assets/audio/interactions/electricity/TembakanStun_SoundEffect.mp3', 0.6);
  }

  enemySpotted(modelKind: 'child' | 'husband', pan: number): void {
    const path = modelKind === 'child' ? './assets/audio/ChildSlendrina_Spotted_SoundEffect.mp3'
      : './assets/audio/SlendrinasHusband_Spotted_SoundEffect.mp3';
    this.effect(path, 0.42, 1, pan);
  }

  enemyCaught(modelKind: 'child' | 'husband'): void {
    this.effect(modelKind === 'child' ? this.childCaught : this.husbandCaught, 0.7);
  }

  private stride = 0;
  private variant = 0;

  step(distance: number, quiet: boolean, sprint: boolean, surface: keyof typeof surfaces): void {
    if (distance <= 0 || !Number.isFinite(distance) || document.hidden) return;
    const length = quiet ? 0.85 : surface === 'stairs' ? 0.95 : sprint ? 1.55 : 1.28;
    this.stride += distance;
    if (this.stride < length) return;
    this.stride %= length;
    // Alternate feet, choosing one of two takes per foot.
    this.variant = (this.variant + (Math.random() < 0.5 ? 1 : 3)) % 4;
    const name = surfaces[surface] + '0' + (this.variant + 1);
    const gain = quiet ? 0.16 : sprint ? 0.62 : 0.43;
    this.effect('./assets/audio/player/footsteps/' + surface + '/LangkahPemain' + name + '_SoundEffect.mp3',
      gain * (0.9 + Math.random() * 0.1), (sprint && !quiet ? 1.06 : 0.96) + Math.random() * 0.08);
  }

  private roomSound?: HTMLAudioElement;

  distantSound(area: SoundArea, pan: number, distance: number): void {
    if (area === 'courtyard' || document.hidden || !this.level) return;
    const clip = area === 'B1' ? 'basement/TetesanAirPenjara' :
      area === 'L1' ? 'mansion/DetakJamDinding' : 'mansion/GesekanKertasArsip';
    this.roomSound = this.effect('./assets/audio/ambience/' + clip + '_SoundEffect.mp3',
      .16 / (1 + distance * .09), .94 + Math.random() * .08, pan * .78);
  }

  knock(pan = 0, proximity = 1): void {
    this.stopRoomSound();
    const ctx = this.context;
    if (!ctx || ctx.state !== 'running' || document.hidden) return;
    const direction = ctx.createStereoPanner?.();
    if (direction) {
      direction.pan.value = pan * .8;
      direction.connect(this.output!);
    }
    for (const delay of [0.18, 0.47, 1.16]) {
      const start = ctx.currentTime + delay;
      const sound = ctx.createOscillator();
      const gain = ctx.createGain();
      sound.frequency.setValueAtTime(183, start);
      sound.frequency.exponentialRampToValueAtTime(63, start + 0.14);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.075 + .04 * proximity, start + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.32);
      sound.connect(gain).connect(direction ?? this.output!);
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

  private stopRoomSound(): void {
    if (!this.roomSound) return;
    this.roomSound.pause();
    this.effects.delete(this.roomSound);
    this.roomSound = undefined;
  }

  update(area: SoundArea, silent: boolean, proximity = 0, alert: Alert = 'calm'): void {
    if (silent || alert !== 'calm' || proximity >= .12) this.stopRoomSound();
    if (this.started && !silent) this.setArea(area, alert);
    const threat = Math.round(proximity * 20) / 20;
    const next = silent ? 0 : (area === 'B1' ? 0.078 : 0.042) + threat * 0.055;
    if (!this.context || !this.volume || this.target === next) return;
    this.target = next;
    this.pulse?.frequency.setTargetAtTime(0.093 + 1.7 * threat, this.context.currentTime, 0.24);
    this.volume.gain.setTargetAtTime(next, this.context.currentTime, silent ? 0.06 : 0.8);
  }

  dispose(): void {
    for (const sound of this.effects.keys()) sound.pause();
    this.effects.clear();
    this.releaseMusic();
    void this.context?.close();
  }

  private releaseMusic(): void {
    this.music.pause();
    this.track = '';
    this.music.removeAttribute('src');
    this.music.load();
  }
}
