/**
 * ASTRONICS CINEMATIC LAUNCH AUDIO SYNTHESIZER
 * 
 * High-fidelity, zero-dependency procedural Web Audio API sound engine
 * crafted specifically for the Astronia launch sequence:
 * 
 * 1. Deep Space Cosmic Boom & Sub-Bass Resonance
 *    (The original cinematic background audio: deep sub rumble and ethereal cosmic shimmer pad)
 * 2. Premium Enthusiast Mechanical Keyboard Keystrokes
 *    (Crisp tactile stem snap, lubed switch bottom-out "thock", keycap cavity acoustic)
 * 3. Emblem Kinetic Air-Displacement Whoosh
 * 4. Avionics Subsystem Telemetry Checkpoint Confirmation Blips
 * 5. Final "SYSTEM READY" Aerospace Climax Chord & Departure Sound
 * 6. Interactive ESC / Skip Warp-Out
 */

export class CinematicLaunchAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private isMuted: boolean = false;
  private isDisposed: boolean = false;
  private noiseBuffer: AudioBuffer | null = null;
  private detachHoverListener: (() => void) | null = null;
  private detachTapListener: (() => void) | null = null;
  private lastTapTimestamp: number = 0;

  constructor() {
    try {
      if (typeof window !== "undefined" && typeof localStorage !== "undefined") {
        const saved = localStorage.getItem("astronia_launch_sound_muted");
        this.isMuted = saved === "true";
      }
    } catch {
      this.isMuted = false;
    }

    try {
      if (typeof window !== "undefined") {
        const unlock = () => {
          this.unlockOnUserInteraction();
          window.removeEventListener("pointerdown", unlock);
          window.removeEventListener("keydown", unlock);
        };
        window.addEventListener("pointerdown", unlock, { passive: true, once: true });
        window.addEventListener("keydown", unlock, { passive: true, once: true });
      }
    } catch {}
  }

  /**
   * Safe getter for destination audio node (compressor -> masterGain -> destination)
   */
  private getAudioDestination(): AudioNode | null {
    if (this.compressor) return this.compressor;
    if (this.masterGain) return this.masterGain;
    return this.ctx ? this.ctx.destination : null;
  }

  /**
   * Initializes or resumes the AudioContext safely within browser autoplay policies.
   */
  public initContext(): AudioContext | null {
    if (this.isDisposed) return null;
    if (typeof window === "undefined") return null;

    if (!this.ctx) {
      const AudioCtxClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

      if (!AudioCtxClass) return null;

      try {
        this.ctx = new AudioCtxClass();

        // Master dynamics compressor to ensure rich cinematic loudness without clipping
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.setValueAtTime(-14, this.ctx.currentTime);
        this.compressor.knee.setValueAtTime(8, this.ctx.currentTime);
        this.compressor.ratio.setValueAtTime(4, this.ctx.currentTime);
        this.compressor.attack.setValueAtTime(0.003, this.ctx.currentTime);
        this.compressor.release.setValueAtTime(0.15, this.ctx.currentTime);

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : 0.82, this.ctx.currentTime);

        this.compressor.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
      } catch (e) {
        console.warn("Could not create Web Audio context:", e);
        return null;
      }
    }

    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {
        // Autoplay policy pending user gesture
      });
    }

    return this.ctx;
  }

  public isSoundMuted(): boolean {
    return this.isMuted;
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    try {
      if (typeof window !== "undefined" && typeof localStorage !== "undefined") {
        localStorage.setItem("astronia_launch_sound_muted", muted ? "true" : "false");
      }
    } catch {}

    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.linearRampToValueAtTime(muted ? 0 : 0.82, now + 0.08);
    }

    if (!muted) {
      this.unlockOnUserInteraction();
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.isMuted);
    return this.isMuted;
  }

  /**
   * Unlocks audio context on user gesture if blocked by browser autoplay policy
   */
  public unlockOnUserInteraction() {
    if (this.isMuted) return;
    const ctx = this.initContext();
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
  }

  /**
   * 1. CINEMATIC DEEP SPACE BOOM & SUB-BASS RESONANCE (ORIGINAL BACKGROUND AUDIO)
   * 
   * The original cinematic atmospheric intro:
   * - Deep warm sub-bass drop (64Hz -> 36Hz)
   * - Second harmonic warmth (128Hz -> 72Hz)
   * - Cosmic ethereal shimmer pad in D-minor triad (D4, A4, D5)
   */
  public playDeepSpaceIntro() {
    const ctx = this.initContext();
    const dest = this.getAudioDestination();
    if (!ctx || !dest || this.isMuted) return;

    const t = ctx.currentTime;

    // Sub-bass frequency drop (64Hz -> 36Hz)
    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    const subFilter = ctx.createBiquadFilter();

    subOsc.type = "sine";
    subOsc.frequency.setValueAtTime(64, t);
    subOsc.frequency.exponentialRampToValueAtTime(36, t + 1.8);

    subFilter.type = "lowpass";
    subFilter.frequency.setValueAtTime(140, t);
    subFilter.frequency.linearRampToValueAtTime(70, t + 1.8);

    subGain.gain.setValueAtTime(0.001, t);
    subGain.gain.linearRampToValueAtTime(0.65, t + 0.12);
    subGain.gain.exponentialRampToValueAtTime(0.001, t + 2.2);

    subOsc.connect(subFilter);
    subFilter.connect(subGain);
    subGain.connect(dest);

    subOsc.start(t);
    subOsc.stop(t + 2.3);

    // Warm second harmonic tone (128Hz -> 72Hz)
    const harmOsc = ctx.createOscillator();
    const harmGain = ctx.createGain();
    harmOsc.type = "triangle";
    harmOsc.frequency.setValueAtTime(128, t);
    harmOsc.frequency.exponentialRampToValueAtTime(72, t + 1.6);

    harmGain.gain.setValueAtTime(0.001, t);
    harmGain.gain.linearRampToValueAtTime(0.18, t + 0.15);
    harmGain.gain.exponentialRampToValueAtTime(0.001, t + 1.9);

    harmOsc.connect(harmGain);
    harmGain.connect(dest);
    harmOsc.start(t);
    harmOsc.stop(t + 2.0);

    // Cosmic Ethereal Shimmer Pad (Detuned high-order chords)
    const padFreqs = [293.66, 440.00, 587.33]; // D-minor triad D4, A4, D5
    padFreqs.forEach((freq, idx) => {
      const padOsc = ctx.createOscillator();
      const padGain = ctx.createGain();
      padOsc.type = "sine";
      padOsc.frequency.setValueAtTime(freq + (idx === 1 ? 1.2 : -0.8), t);

      padGain.gain.setValueAtTime(0.001, t);
      padGain.gain.linearRampToValueAtTime(0.06 / (idx + 1), t + 0.6);
      padGain.gain.exponentialRampToValueAtTime(0.0005, t + 3.2);

      padOsc.connect(padGain);
      padGain.connect(dest);
      padOsc.start(t);
      padOsc.stop(t + 3.3);
    });
  }

  /**
   * 2. EMBLEM KINETIC GLIDE WHOOSH
   * Triggers when the authentic emblem smoothly glides from center to left.
   */
  public playEmblemGlide() {
    const ctx = this.initContext();
    const dest = this.getAudioDestination();
    if (!ctx || !dest || this.isMuted) return;

    const t = ctx.currentTime;
    const dur = 0.52;

    const bufferSize = Math.floor(ctx.sampleRate * dur);
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      output[i] = (b0 + b1 + b2) * 0.26;
    }

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuffer;

    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = "bandpass";
    noiseFilter.frequency.setValueAtTime(320, t);
    noiseFilter.frequency.exponentialRampToValueAtTime(1300, t + dur * 0.45);
    noiseFilter.frequency.exponentialRampToValueAtTime(420, t + dur);
    noiseFilter.Q.setValueAtTime(2.0, t);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.001, t);
    noiseGain.gain.linearRampToValueAtTime(0.24, t + dur * 0.4);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    noiseSrc.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(dest);
    noiseSrc.start(t);
  }

  /**
   * 3. PREMIUM ENTHUSIAST MECHANICAL KEYBOARD KEYSTROKE ("THOCK")
   * 
   * Authentic, tactile, lubed linear / tactile mechanical switch sound:
   * - Bottom-out switch stem "thock" (warm low-frequency body resonance 120Hz-180Hz)
   * - Crisp physical switch-leaf tactile click transient (1.8kHz - 2.8kHz)
   * - Keycap housing acoustic air cushion
   * - Organic key-to-key micro-variation (±4%) reflecting real physical keys
   */
  public playMechanicalKeystroke(letterIndex: number) {
    const ctx = this.initContext();
    const dest = this.getAudioDestination();
    if (!ctx || !dest || this.isMuted) return;

    const t = ctx.currentTime;

    // Subtle physical acoustic variation between keys (different keycap positions)
    const keyVariation = 0.94 + ((letterIndex * 7) % 11) * 0.012;
    const bodyFreq = 145 * keyVariation;
    const snapFreq = 2200 * keyVariation;

    // --- Component A: Lubed Switch Bottom-Out "Thock" (Warm low-frequency case & plate thump) ---
    const thockOsc = ctx.createOscillator();
    const thockGain = ctx.createGain();
    const thockFilter = ctx.createBiquadFilter();

    thockOsc.type = "sine";
    thockOsc.frequency.setValueAtTime(bodyFreq * 1.4, t);
    thockOsc.frequency.exponentialRampToValueAtTime(bodyFreq * 0.72, t + 0.028);

    thockFilter.type = "lowpass";
    thockFilter.frequency.setValueAtTime(280, t);

    thockGain.gain.setValueAtTime(0.001, t);
    thockGain.gain.linearRampToValueAtTime(0.48, t + 0.002);
    thockGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.032);

    thockOsc.connect(thockFilter);
    thockFilter.connect(thockGain);
    thockGain.connect(dest);
    thockOsc.start(t);
    thockOsc.stop(t + 0.035);

    // --- Component B: Tactile Switch Stem & Leaf Snap (High-precision mechanical transient) ---
    const snapOsc = ctx.createOscillator();
    const snapGain = ctx.createGain();
    const snapFilter = ctx.createBiquadFilter();

    snapOsc.type = "triangle";
    snapOsc.frequency.setValueAtTime(snapFreq, t);
    snapOsc.frequency.exponentialRampToValueAtTime(snapFreq * 0.4, t + 0.009);

    snapFilter.type = "bandpass";
    snapFilter.frequency.setValueAtTime(snapFreq, t);
    snapFilter.Q.setValueAtTime(2.2, t);

    snapGain.gain.setValueAtTime(0.001, t);
    snapGain.gain.linearRampToValueAtTime(0.28, t + 0.0015);
    snapGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.012);

    snapOsc.connect(snapFilter);
    snapFilter.connect(snapGain);
    snapGain.connect(dest);
    snapOsc.start(t);
    snapOsc.stop(t + 0.015);

    // --- Component C: Keycap Housing Acoustic Texture (Friction puff of air) ---
    const noiseLen = Math.floor(ctx.sampleRate * 0.012);
    const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const nData = noiseBuf.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) {
      nData[i] = (Math.random() * 2 - 1) * (1 - i / noiseLen);
    }
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;

    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = "bandpass";
    noiseFilter.frequency.setValueAtTime(1600 * keyVariation, t);
    noiseFilter.Q.setValueAtTime(1.6, t);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.12, t);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.012);

    noiseSrc.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(dest);
    noiseSrc.start(t);
  }

  /**
   * Aliases for backwards compatibility
   */
  public playLetterReveal(letterIndex: number) {
    this.playMechanicalKeystroke(letterIndex);
  }

  public playLetterChirp(letterIndex: number, _totalLetters: number = 9) {
    this.playMechanicalKeystroke(letterIndex);
  }

  /**
   * 4. AVIONICS TELEMETRY STEP CONFIRMATION PULSE
   * Subtle aerospace cockpit chime played whenever a boot milestone activates (14%, 34%, 60%, 84%).
   */
  public playTelemetryStep(stepIndex: number) {
    const ctx = this.initContext();
    const dest = this.getAudioDestination();
    if (!ctx || !dest || this.isMuted) return;

    const t = ctx.currentTime;
    const baseFreqs = [740, 830, 920, 1100];
    const baseFreq = baseFreqs[stepIndex % baseFreqs.length] || 880;

    // Cockpit annunciator chime
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = "sine";
    osc1.frequency.setValueAtTime(baseFreq, t);

    gain1.gain.setValueAtTime(0.001, t);
    gain1.gain.linearRampToValueAtTime(0.12, t + 0.008);
    gain1.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);

    osc1.connect(gain1);
    gain1.connect(dest);
    osc1.start(t);
    osc1.stop(t + 0.07);

    // Second harmonic blip 50ms later
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = "sine";
    osc2.frequency.setValueAtTime(baseFreq * 1.5, t + 0.05);

    gain2.gain.setValueAtTime(0.001, t + 0.05);
    gain2.gain.linearRampToValueAtTime(0.14, t + 0.058);
    gain2.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);

    osc2.connect(gain2);
    gain2.connect(dest);
    osc2.start(t + 0.05);
    osc2.stop(t + 0.13);
  }

  /**
   * 5. FINAL "SYSTEM READY" AEROSPACE CLIMAX
   * Played as the progress slider reaches 100% and transitions into workspace.
   */
  public playSystemReadyClimax() {
    const ctx = this.initContext();
    const dest = this.getAudioDestination();
    if (!ctx || !dest || this.isMuted) return;

    const t = ctx.currentTime;

    // Sub Thump (68Hz -> 30Hz)
    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    subOsc.type = "sine";
    subOsc.frequency.setValueAtTime(68, t);
    subOsc.frequency.exponentialRampToValueAtTime(30, t + 1.2);

    subGain.gain.setValueAtTime(0.001, t);
    subGain.gain.linearRampToValueAtTime(0.45, t + 0.08);
    subGain.gain.exponentialRampToValueAtTime(0.001, t + 1.5);

    subOsc.connect(subGain);
    subGain.connect(dest);
    subOsc.start(t);
    subOsc.stop(t + 1.6);

    // Celestial Avionics Chord: D4, F#4, A4, C#5, E5
    const chordFreqs = [293.66, 369.99, 440.00, 554.37, 659.25, 1174.66];
    chordFreqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = i < 3 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.linearRampToValueAtTime(freq * 1.002, t + 0.8);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.082 / (1 + i * 0.25), t + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.9);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 2.0);
    });
  }

  /**
   * 6. INTERACTIVE SKIP / WARP-OUT DISPERSE
   * Clean, instant sci-fi warp dissolve when user presses ESC or clicks.
   */
  public playSkipWarp() {
    const ctx = this.initContext();
    const dest = this.getAudioDestination();
    if (!ctx || !dest || this.isMuted) return;

    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(440, t);
    osc.frequency.exponentialRampToValueAtTime(140, t + 0.3);

    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(t);
    osc.stop(t + 0.32);
  }

  /**
   * Generates or retrieves a velvety, ultra-delicate micro-satin air texture buffer.
   * Featherweight low-amplitude texture for pure ASMR tactile response.
   */
  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }

    const duration = 0.5;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    let lastVal = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      // Gentle micro-satin texture: zero harshness or hiss
      lastVal = (lastVal + 0.025 * white) / 1.025;
      data[i] = lastVal * 2.0;
    }

    this.noiseBuffer = buffer;
    return buffer;
  }

  /**
   * 7. ULTRA-SOFT, WARM & MESMERIZING ASMR HOVER SOUND EFFECT
   * 
   * Feather-soft, velvety warm acoustic micro-tactile sound:
   * - Warm felted-marimba / water-droplet sine harmonic (warm D4 sweet spot ~ 310 Hz)
   * - Master lowpass rounded curves (no sharp highs, zero click, pure pillowy warmth)
   * - Soft gradual onset (24ms ease-in) and silky exponential decay (140ms)
   * - Whispering air cushion texture (lowpass at 380Hz, barely perceptible warmth)
   * - Strictly enabled ONLY on the Launch screen and Home dashboard; never in workspaces.
   */
  public playWindyHover() {
    const ctx = this.initContext();
    const dest = this.getAudioDestination();
    if (!ctx || !dest || this.isMuted) return;

    const t = ctx.currentTime;

    // Master lowpass filter to ensure all frequencies remain ultra-soft, pillowy and warm
    const masterFilter = ctx.createBiquadFilter();
    masterFilter.type = "lowpass";
    masterFilter.frequency.setValueAtTime(520, t);
    masterFilter.Q.setValueAtTime(0.5, t);
    masterFilter.connect(dest);

    // 1. Whisper air cushion breath
    const noiseBuffer = this.getNoiseBuffer(ctx);
    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = noiseBuffer;
    const maxOffset = Math.max(0, noiseBuffer.duration - 0.15);
    const startOffset = Math.random() * maxOffset;

    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = "lowpass";
    noiseFilter.frequency.setValueAtTime(360, t);
    noiseFilter.Q.setValueAtTime(0.5, t);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.0001, t);
    noiseGain.gain.linearRampToValueAtTime(0.008, t + 0.026); // audible smooth air breath
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);

    noiseSource.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(masterFilter);

    noiseSource.start(t, startOffset);
    noiseSource.stop(t + 0.13);

    // 2. Warm Velvet Sine Droplet (warm C#4 range: ~277 Hz)
    const tone1 = ctx.createOscillator();
    const toneGain1 = ctx.createGain();
    tone1.type = "sine";
    const baseFreq = 277.18 + (Math.random() - 0.5) * 6; // subtle organic variation
    tone1.frequency.setValueAtTime(baseFreq, t);
    tone1.frequency.exponentialRampToValueAtTime(baseFreq * 0.985, t + 0.12);

    toneGain1.gain.setValueAtTime(0.0001, t);
    toneGain1.gain.linearRampToValueAtTime(0.024, t + 0.028); // audible, gentle and warm
    toneGain1.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);

    tone1.connect(toneGain1);
    toneGain1.connect(masterFilter);
    tone1.start(t);
    tone1.stop(t + 0.14);

    // 3. Delicate Warm Fifth overtone (G#4 ~ 415 Hz)
    const tone2 = ctx.createOscillator();
    const toneGain2 = ctx.createGain();
    tone2.type = "sine";
    tone2.frequency.setValueAtTime(baseFreq * 1.5, t);
    tone2.frequency.exponentialRampToValueAtTime(baseFreq * 1.48, t + 0.1);

    toneGain2.gain.setValueAtTime(0.0001, t);
    toneGain2.gain.linearRampToValueAtTime(0.01, t + 0.028);
    toneGain2.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);

    tone2.connect(toneGain2);
    toneGain2.connect(masterFilter);
    tone2.start(t);
    tone2.stop(t + 0.12);
  }

  /**
   * Procedural sound for USB Type-B cable insertion into the board.
   * Produces a tactile mechanical insertion click + soft electrical connection hum.
   */
  public playUsbPlugIn() {
    const ctx = this.initContext();
    const dest = this.getAudioDestination();
    if (!ctx || !dest || this.isMuted) return;

    const t = ctx.currentTime;

    // 1. Tactile metallic snap (micro click at ~2400Hz decaying rapidly)
    const clickOsc = ctx.createOscillator();
    const clickGain = ctx.createGain();
    clickOsc.type = "triangle";
    clickOsc.frequency.setValueAtTime(2400, t);
    clickOsc.frequency.exponentialRampToValueAtTime(320, t + 0.04);

    clickGain.gain.setValueAtTime(0.001, t);
    clickGain.gain.linearRampToValueAtTime(0.12, t + 0.004);
    clickGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);

    clickOsc.connect(clickGain);
    clickGain.connect(dest);
    clickOsc.start(t);
    clickOsc.stop(t + 0.06);

    // 2. Secondary seating click (18ms after first, creates mechanical insertion depth)
    const t2 = t + 0.018;
    const seatOsc = ctx.createOscillator();
    const seatGain = ctx.createGain();
    seatOsc.type = "sine";
    seatOsc.frequency.setValueAtTime(1200, t2);
    seatOsc.frequency.exponentialRampToValueAtTime(180, t2 + 0.035);

    seatGain.gain.setValueAtTime(0.001, t2);
    seatGain.gain.linearRampToValueAtTime(0.09, t2 + 0.003);
    seatGain.gain.exponentialRampToValueAtTime(0.0001, t2 + 0.045);

    seatOsc.connect(seatGain);
    seatGain.connect(dest);
    seatOsc.start(t2);
    seatOsc.stop(t2 + 0.05);

    // 3. Gentle 5V DC power capacitor energize hum (warm sine tone 330Hz rising to 523Hz)
    const humOsc = ctx.createOscillator();
    const humGain = ctx.createGain();
    humOsc.type = "sine";
    humOsc.frequency.setValueAtTime(330, t + 0.02);
    humOsc.frequency.exponentialRampToValueAtTime(523.25, t + 0.16); // C5 chime

    humGain.gain.setValueAtTime(0.0001, t + 0.02);
    humGain.gain.linearRampToValueAtTime(0.04, t + 0.05);
    humGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);

    humOsc.connect(humGain);
    humGain.connect(dest);
    humOsc.start(t + 0.02);
    humOsc.stop(t + 0.24);
  }

  /**
   * Procedural sound for USB Type-B cable disconnect/unplug.
   */
  public playUsbUnplug() {
    const ctx = this.initContext();
    const dest = this.getAudioDestination();
    if (!ctx || !dest || this.isMuted) return;

    const t = ctx.currentTime;

    // Mechanical disconnect friction & pop
    const popOsc = ctx.createOscillator();
    const popGain = ctx.createGain();
    popOsc.type = "sine";
    popOsc.frequency.setValueAtTime(700, t);
    popOsc.frequency.exponentialRampToValueAtTime(140, t + 0.06);

    popGain.gain.setValueAtTime(0.001, t);
    popGain.gain.linearRampToValueAtTime(0.1, t + 0.004);
    popGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);

    popOsc.connect(popGain);
    popGain.connect(dest);
    popOsc.start(t);
    popOsc.stop(t + 0.08);
  }

  /**
   * Attaches a global delegation listener for button hover events.
   * Plays a smooth, light windy sound effect when hovering over clickable buttons,
   * template blocks, project cards, navigation pills, and interactive tools.
   */
  public attachGlobalButtonHoverListener(isAllowedPredicate?: (button: HTMLElement) => boolean): () => void {
    if (typeof window === "undefined" || typeof document === "undefined") {
      return () => {};
    }

    if (this.detachHoverListener) {
      this.detachHoverListener();
      this.detachHoverListener = null;
    }

    let lastHoveredButton: HTMLElement | null = null;
    let lastHoverTime = 0;

    const handlePointerOver = (e: PointerEvent | MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;

      const button = target.closest<HTMLElement>(
        'button, [role="button"], a, input[type="button"], input[type="submit"], .clickable-button, .astronia-clickable, .astronia-home-template-card, .astronia-home-project-card, .astronia-modal-project-row, .astronia-switcher-tab, .astronia-design-mode-pill, .astronia-explore-mode-pill, .astronia-topbar-btn, .astronia-home-icon-btn, .astronia-design-tb-btn, .astronia-explore-toolbar-btn, .astronia-home-nav-item, .astronia-fancy-mode-btn, [data-clickable], .orbit-comp-item-row, .orbit-card'
      );

      if (!button) {
        lastHoveredButton = null;
        return;
      }

      if (isAllowedPredicate) {
        if (!isAllowedPredicate(button)) {
          lastHoveredButton = button;
          return;
        }
      }

      // Check if button is disabled
      if (
        button.hasAttribute("disabled") ||
        button.getAttribute("aria-disabled") === "true" ||
        button.classList.contains("disabled")
      ) {
        lastHoveredButton = button;
        return;
      }

      // Avoid retriggering when moving within child elements of the same button
      if (button === lastHoveredButton) {
        return;
      }

      const now = performance.now();
      // Throttle to keep hover cadence calm and natural (minimum 70ms between sounds)
      if (now - lastHoverTime < 70) {
        return;
      }

      lastHoveredButton = button;
      lastHoverTime = now;

      if (this.isMuted) return;

      // Unlock context if needed
      this.unlockOnUserInteraction();
      this.playWindyHover();
    };

    const handlePointerOut = (e: PointerEvent | MouseEvent) => {
      const related = (e as MouseEvent).relatedTarget as HTMLElement | null;
      if (lastHoveredButton && !lastHoveredButton.contains(related)) {
        lastHoveredButton = null;
      }
    };

    document.addEventListener("pointerover", handlePointerOver, { passive: true });
    document.addEventListener("pointerout", handlePointerOut, { passive: true });

    const cleanup = () => {
      document.removeEventListener("pointerover", handlePointerOver);
      document.removeEventListener("pointerout", handlePointerOut);
      if (this.detachHoverListener === cleanup) {
        this.detachHoverListener = null;
      }
    };

    this.detachHoverListener = cleanup;
    return cleanup;
  }

  /**
   * 8. TACTILE ASMR BUTTON TAP SOUND EFFECT
   * 
   * Crisp, soft, tactile micro-tap (like an Apple trackpad / luxury haptic switch):
   * - Fast tactile pitch drop (560Hz -> 140Hz in 16ms)
   * - Soft acoustic micro-body thud (125Hz -> 55Hz in 22ms)
   * - Delicate microscopic high-frequency snap impulse (2000Hz bandpass, 6ms)
   * - Master lowpass filter at 2400Hz ensuring zero harshness or digital clipping
   * - Extremely short (~28ms total duration), soft, physical, and deeply satisfying
   */
  public playButtonTap() {
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    // Enforce strict single-tap cooldown (120ms) to prevent double taps across bubbling or handler cascades
    if (now - this.lastTapTimestamp < 120) {
      return;
    }
    this.lastTapTimestamp = now;

    const ctx = this.initContext();
    const dest = this.getAudioDestination();
    if (!ctx || !dest || this.isMuted) return;

    const t = ctx.currentTime;

    // Master lowpass filter to keep transient warm and smooth
    const tapFilter = ctx.createBiquadFilter();
    tapFilter.type = "lowpass";
    tapFilter.frequency.setValueAtTime(2400, t);
    tapFilter.Q.setValueAtTime(0.7, t);
    tapFilter.connect(dest);

    // 1. Tactile snap impulse (clean micro-transient)
    const snapOsc = ctx.createOscillator();
    const snapGain = ctx.createGain();
    snapOsc.type = "triangle";
    snapOsc.frequency.setValueAtTime(560, t);
    snapOsc.frequency.exponentialRampToValueAtTime(140, t + 0.016);

    snapGain.gain.setValueAtTime(0.035, t);
    snapGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.024);

    snapOsc.connect(snapGain);
    snapGain.connect(tapFilter);
    snapOsc.start(t);
    snapOsc.stop(t + 0.026);

    // 2. Warm micro-body thud (gives physical mechanical switch depth)
    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = "sine";
    bodyOsc.frequency.setValueAtTime(125, t);
    bodyOsc.frequency.exponentialRampToValueAtTime(55, t + 0.022);

    bodyGain.gain.setValueAtTime(0.028, t);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.026);

    bodyOsc.connect(bodyGain);
    bodyGain.connect(tapFilter);
    bodyOsc.start(t);
    bodyOsc.stop(t + 0.028);

    // 3. Subtle micro-air release (6ms velvet puff)
    const noiseBuffer = this.getNoiseBuffer(ctx);
    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = noiseBuffer;
    const offset = Math.random() * Math.max(0, noiseBuffer.duration - 0.05);

    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = "bandpass";
    noiseFilter.frequency.setValueAtTime(2000, t);
    noiseFilter.Q.setValueAtTime(1.2, t);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.012, t);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.012);

    noiseSource.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(tapFilter);
    noiseSource.start(t, offset);
    noiseSource.stop(t + 0.014);
  }

  /**
   * Semiconductor Overcurrent Pop/Burst Sound Effect:
   * Authentic electrical transient snap followed by an instant thermal fracture sizzle.
   * Triggered when an LED blows out from missing resistor or R < 220Ω.
   */
  public playLedBurstPop(): void {
    const ctx = this.initContext();
    const dest = this.getAudioDestination();
    if (!ctx || !dest || this.isMuted) return;
    const t = ctx.currentTime;

    // 1. Sharp overcurrent impulse snap (High frequency square/triangle spike dropping fast)
    const snapOsc = ctx.createOscillator();
    const snapGain = ctx.createGain();
    snapOsc.type = "sawtooth";
    snapOsc.frequency.setValueAtTime(2400, t);
    snapOsc.frequency.exponentialRampToValueAtTime(110, t + 0.045);

    snapGain.gain.setValueAtTime(0.18, t);
    snapGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);

    const snapFilter = ctx.createBiquadFilter();
    snapFilter.type = "bandpass";
    snapFilter.frequency.setValueAtTime(1800, t);
    snapFilter.Q.setValueAtTime(2.0, t);

    snapOsc.connect(snapFilter);
    snapFilter.connect(snapGain);
    snapGain.connect(dest);
    snapOsc.start(t);
    snapOsc.stop(t + 0.055);

    // 2. Heavy electrical crack/thud
    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    subOsc.type = "sine";
    subOsc.frequency.setValueAtTime(320, t);
    subOsc.frequency.exponentialRampToValueAtTime(40, t + 0.08);

    subGain.gain.setValueAtTime(0.22, t);
    subGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);

    subOsc.connect(subGain);
    subGain.connect(dest);
    subOsc.start(t);
    subOsc.stop(t + 0.09);

    // 3. Vaporized silicon / epoxy thermal sizzle
    const noiseBuffer = this.getNoiseBuffer(ctx);
    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = noiseBuffer;
    const offset = Math.random() * Math.max(0, noiseBuffer.duration - 0.2);

    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = "highpass";
    noiseFilter.frequency.setValueAtTime(3500, t);
    noiseFilter.frequency.exponentialRampToValueAtTime(1200, t + 0.16);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.14, t + 0.005);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);

    noiseSource.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(dest);
    noiseSource.start(t + 0.005, offset);
    noiseSource.stop(t + 0.2);
  }

  /**
   * Attaches a global listener for button tap/click events.
   * Plays a crisp, tactile tap sound ONLY on:
   * 1. The Home dashboard buttons
   * 2. Workplace switch buttons (Design, Develop, Explore, Return Home)
   */
  public attachGlobalButtonTapListener(): () => void {
    if (typeof window === "undefined" || typeof document === "undefined") {
      return () => {};
    }

    if (this.detachTapListener) {
      this.detachTapListener();
      this.detachTapListener = null;
    }

    let lastTapTime = 0;

    const handlePointerDown = (e: PointerEvent | MouseEvent) => {
      // Only respond to primary mouse click or touch
      if (e.button !== 0) return;

      const target = e.target as HTMLElement | null;
      if (!target) return;

      const button = target.closest<HTMLElement>(
        'button, [role="button"], a, input[type="button"], input[type="submit"], .astronia-topbar-home-btn, .astronia-design-mode-pill, .astronia-explore-mode-pill, .astronia-design-brand, .astronia-explore-brand, .astronia-clickable, .astronia-home-template-card, .astronia-home-project-card, .astronia-modal-project-row, [data-clickable], .orbit-comp-item-row'
      );

      if (!button) return;

      // Check if button is disabled or explicitly opts out
      if (
        button.hasAttribute("disabled") ||
        button.getAttribute("aria-disabled") === "true" ||
        button.classList.contains("disabled") ||
        button.hasAttribute("data-no-sound")
      ) {
        return;
      }

      const now = performance.now();
      // Throttle (120ms) to prevent double-triggering on rapid bubbling or synthesized click events
      if (now - lastTapTime < 120) {
        return;
      }
      lastTapTime = now;

      if (this.isMuted) return;

      this.unlockOnUserInteraction();
      this.playButtonTap();
    };

    document.addEventListener("pointerdown", handlePointerDown, { capture: true, passive: true });

    const cleanup = () => {
      document.removeEventListener("pointerdown", handlePointerDown, { capture: true });
      if (this.detachTapListener === cleanup) {
        this.detachTapListener = null;
      }
    };

    this.detachTapListener = cleanup;
    return cleanup;
  }

  /**
   * Cleans up audio nodes and closes context on unmount.
   */
  public dispose() {
    this.isDisposed = true;
    if (this.detachHoverListener) {
      this.detachHoverListener();
      this.detachHoverListener = null;
    }
    if (this.detachTapListener) {
      this.detachTapListener();
      this.detachTapListener = null;
    }
    if (this.ctx && this.ctx.state !== "closed") {
      try {
        this.ctx.close();
      } catch {}
    }
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.noiseBuffer = null;
  }
}

// Global singleton instance for easy zero-boilerplate usage
export const cinematicAudio = new CinematicLaunchAudioEngine();
export function getCinematicLaunchAudio(): CinematicLaunchAudioEngine {
  return cinematicAudio;
}
