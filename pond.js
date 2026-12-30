// pond.js: still water at the bottom of the screen. Every note makes a ripple, and
// now and then a stray raindrop falls from the sky and lands in the pond too.

class Pond {
  constructor(width, height) {
    this.ripples = [];            // expanding rings on the water
    this.drops = [];              // stray raindrops that are falling right now
    this.nextDrop = 1.5;          // seconds until the next one appears
    this.resize(width, height);
  }

  resize(width, height) {
    this.W = width;
    this.H = height;
    this.top = height * 0.84;     // the water surface starts here
  }

  // A ripple appears at x, somewhere on the water. strength is 0..1.
  splash(x, strength) {
    const y = this.top + (this.H - this.top) * rand(0.25, 0.75);
    this.ripples.push({ x, y, age: 0, strength });
    if (this.ripples.length > 40) this.ripples.shift();       // never keep too many
  }

  // onDrop(position) is called when a stray raindrop lands. position is 0 (left) to 1 (right).
  update(dt, onDrop) {
    this.nextDrop -= dt;
    if (this.nextDrop <= 0) {
      this.nextDrop = rand(0.8, 2.2);                         // calm: roughly one drop every 1.5 seconds
      this.drops.push({
        x: rand(0.05, 0.95) * this.W,
        y: -12,
        vy: rand(260, 380),                                    // falling speed, pixels per second
        size: rand(2.2, 3.4),
        landY: this.top + (this.H - this.top) * rand(0.2, 0.8)  // where it will hit the water
      });
    }

    for (let i = this.drops.length - 1; i >= 0; i--) {         // count backwards so removing is safe
      const d = this.drops[i];
      d.y += d.vy * dt;
      if (d.y >= d.landY) {
        this.ripples.push({ x: d.x, y: d.landY, age: 0, strength: 0.55 });
        if (onDrop) onDrop(d.x / this.W);
        this.drops.splice(i, 1);
      }
    }

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      this.ripples[i].age += dt;
      if (this.ripples[i].age > 2.8) this.ripples.splice(i, 1);
    }
  }

  drawWater(ctx, P, time) {
    // the water: a gradient from the surface to the bottom of the screen
    const g = ctx.createLinearGradient(0, this.top, 0, this.H);
    g.addColorStop(0, P.waterTop);
    g.addColorStop(1, P.waterBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, this.top, this.W, this.H - this.top);

    // a few faint lines that drift sideways, like light on a calm surface
    ctx.save();
    ctx.strokeStyle = P.ripple;
    ctx.lineWidth = 1;
    const rows = 7;
    for (let i = 1; i <= rows; i++) {
      const y = this.top + ((this.H - this.top) * i) / (rows + 1);
      ctx.globalAlpha = 0.07 + 0.04 * Math.sin(time * 0.8 + i);
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= this.W; x += 40) {
        ctx.lineTo(x, y + Math.sin(x * 0.02 + time * 0.6 + i * 1.7) * 1.5);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  drawRipples(ctx, P) {
    ctx.save();
    ctx.strokeStyle = P.ripple;
    ctx.lineWidth = 1.2;
    for (const r of this.ripples) {
      for (let ring = 0; ring < 2; ring++) {                   // each ripple is two rings, one slightly later
        const t = (r.age - ring * 0.2) / 2.4;                  // 0 = just born, 1 = gone
        if (t <= 0 || t >= 1) continue;
        const ease = 1 - Math.pow(1 - t, 2);                   // grows fast at first, then slows
        const radius = (10 + 80 * ease) * (0.6 + 0.4 * r.strength);
        ctx.globalAlpha = Math.pow(1 - t, 1.6) * 0.55 * (0.5 + 0.5 * r.strength);
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, radius, radius * 0.28, 0, 0, TAU);   // squashed circle = seen from low down
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  drawDrops(ctx, P) {
    for (const d of this.drops) drawDrop(ctx, d.x, d.y, 0, d.size, P.beads[2], 0.8);
  }
}
