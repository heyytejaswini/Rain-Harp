// echo.js: the rain remembers. While you sweep the cursor, Echo records where it went.
// When you stop, it waits a moment and then plays your movement back by itself, as a
// ghost cursor that pushes the threads and rings the notes again, a little quieter
// each time.

class Echo {
  constructor() {
    this.points = [];         // the recording: { t, x, y, speed } for every frame
    this.recording = false;
    this.quiet = 0;           // how long the cursor has been still
    this.startTime = 0;
    this.phrase = null;       // the finished recording we are replaying
    this.waiting = 0;         // countdown until the next replay starts
    this.playing = false;
    this.t = 0;               // how far into the replay we are, in seconds
    this.index = 0;           // which recorded point we are at
    this.loop = 0;            // how many times we have replayed
    this.volume = 1;
    this.x = 0;
    this.y = 0;
    this.speed = 0;
  }

  stop() {                    // forget the replay (used when you start a new sweep)
    this.playing = false;
    this.waiting = 0;
    this.phrase = null;
  }

  update(dt, time, cursor) {
    const moving = cursor.active && cursor.speed > 120;

    if (moving) {
      if (!this.recording) {                       // a new sweep begins
        this.recording = true;
        this.points = [];
        this.startTime = time;
        this.stop();
      }
      this.quiet = 0;
    } else if (this.recording) {
      this.quiet += dt;
      if (this.quiet > 0.9) this.finish();         // still for almost a second: the sweep is over
    }

    if (this.recording && cursor.active) {
      this.points.push({ t: time - this.startTime, x: cursor.x, y: cursor.y, speed: cursor.speed });
      if (time - this.startTime > 8) this.finish();   // never record more than 8 seconds
    }

    if (this.waiting > 0) {
      this.waiting -= dt;
      if (this.waiting <= 0) {                     // time to replay
        this.playing = true;
        this.t = 0;
        this.index = 0;
      }
    }
    if (this.playing) this.advance(dt);
  }

  finish() {
    this.recording = false;
    // cut off the still tail at the end of the recording
    while (this.points.length && this.points[this.points.length - 1].speed < 120) this.points.pop();
    const last = this.points[this.points.length - 1];
    if (this.points.length < 12 || !last || last.t < 0.8) {   // too short to be worth replaying
      this.points = [];
      return;
    }
    this.phrase = this.points;
    this.loop = 0;
    this.volume = 1;
    this.waiting = 1.2;
  }

  advance(dt) {
    this.t += dt;
    const ph = this.phrase;
    if (this.t >= ph[ph.length - 1].t) {           // reached the end of the recording
      this.playing = false;
      this.loop++;
      if (this.loop < 3) {
        this.volume *= 0.65;                       // each replay is quieter
        this.waiting = 1.6;
      } else {
        this.phrase = null;                        // three replays is enough
      }
      return;
    }
    while (this.index < ph.length - 2 && ph[this.index + 1].t < this.t) this.index++;
    const a = ph[this.index];
    const b = ph[this.index + 1];
    const f = clamp((this.t - a.t) / ((b.t - a.t) || 1), 0, 1);   // how far between the two points
    this.x = lerp(a.x, b.x, f);
    this.y = lerp(a.y, b.y, f);
    this.speed = lerp(a.speed, b.speed, f);
  }

  draw(ctx, P, radius) {
    if (!this.playing) return;
    ctx.save();
    ctx.strokeStyle = P.ripple;
    ctx.globalAlpha = 0.35 * this.volume;
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 6]);
    ctx.beginPath();
    ctx.arc(this.x, this.y, radius, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = P.beads[2];
    ctx.globalAlpha = 0.5 * this.volume;
    ctx.beginPath();
    ctx.arc(this.x, this.y, 3, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}
