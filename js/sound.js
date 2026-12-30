// sound.js: turns touches into soft glass notes using the browser's Web Audio API.
// Browsers only allow sound after the visitor clicks something, so start() is
// called from the Sound button.

const Sound = {
  ctx: null,                  // the audio context (created on first start)
  master: null,               // the master volume
  on: false,
  windowStart: 0,             // used to limit how many notes can play per second
  count: 0,
  SCALE: [0, 2, 4, 7, 9],     // a pentatonic scale: C D E G A, which never sounds "wrong"

  start() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;                    // very old browser: no sound
      this.ctx = new AudioCtx();

      // master -> compressor -> speakers, plus an echo for a shimmering tail
      const compressor = this.ctx.createDynamicsCompressor();
      compressor.connect(this.ctx.destination);
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(compressor);

      const echo = this.ctx.createDelay(1);
      echo.delayTime.value = 0.32;
      const feedback = this.ctx.createGain();
      feedback.gain.value = 0.38;
      const wet = this.ctx.createGain();
      wet.gain.value = 0.3;
      this.master.connect(echo);
      echo.connect(feedback);
      feedback.connect(echo);                         // the loop that makes it repeat and fade
      echo.connect(wet);
      wet.connect(compressor);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this.on = true;
    return true;
  },

  stop() {
    this.on = false;
  },

  // position: 0 (far left) to 1 (far right) picks the note. strength: 0 to 1 sets the volume.
  play(position, strength) {
    if (!this.on || !this.ctx) return;
    const now = this.ctx.currentTime;

    if (now - this.windowStart > 1) {                 // a new one-second window
      this.windowStart = now;
      this.count = 0;
    }
    if (this.count >= 14) return;                     // too many notes this second: skip
    this.count++;

    // Pick a note: 15 steps of the scale spread over three octaves.
    const step = Math.round(clamp(position, 0, 1) * 14);
    const semitones = this.SCALE[step % 5] + 12 * Math.floor(step / 5);
    const freq = 261.63 * Math.pow(2, semitones / 12) * (1 + rand(-0.002, 0.002));
    const peak = (0.04 + 0.2 * clamp(strength, 0, 1)) / (1 + step * 0.06);   // higher notes are quieter

    // A bell-like tone is a pure note plus a quieter, slightly sharp note above it.
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peak, now + 0.006);          // sharp attack
    env.gain.exponentialRampToValueAtTime(0.0001, now + 1.8);     // long fade
    env.connect(this.master);

    const body = this.ctx.createOscillator();
    body.type = 'sine';
    body.frequency.value = freq;
    body.connect(env);

    const shimmer = this.ctx.createOscillator();
    shimmer.type = 'triangle';
    shimmer.frequency.value = freq * 2.005;
    const shimmerGain = this.ctx.createGain();
    shimmerGain.gain.value = 0.22;
    shimmer.connect(shimmerGain);
    shimmerGain.connect(env);

    body.start(now);
    shimmer.start(now);
    body.stop(now + 1.9);
    shimmer.stop(now + 1.9);
  }
};
