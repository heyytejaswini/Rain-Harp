// curtain.js: a bead curtain. Every thread is a chain of points joined by
// links of fixed length (a "Verlet rope"). Raindrop beads ride along the threads.

// Draw one raindrop. It hangs from its pointed tip, so the tip faces up the thread.
function drawDrop(ctx, x, y, angle, size, color, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -size * 1.7);                                                     // the pointed tip
  ctx.bezierCurveTo(size * 0.2, -size * 0.8, size, -size * 0.1, size, size * 0.55); // down the right side
  ctx.arc(0, size * 0.55, size, 0, Math.PI);                                       // round bottom
  ctx.bezierCurveTo(-size, -size * 0.1, -size * 0.2, -size * 0.8, 0, -size * 1.7); // up the left side
  ctx.fill();
  ctx.restore();
}

class Curtain {
  constructor(width, height) {
    const spacing = width < 600 ? 28 : 34;            // gap between threads (wide gaps feel calm)
    const count = Math.floor(width / spacing) + 1;    // how many threads fit
    const linkLength = 20;                            // length of one link in the rope
    this.threads = [];

    for (let i = 0; i < count; i++) {
      const x0 = (i + 0.5) * (width / count) + rand(-3, 3);   // where this thread hangs
      const length = height * rand(0.78, 0.94);               // threads end at different heights
      const links = Math.max(4, Math.round(length / linkLength));
      const gap = length / links;

      // The rope: points from top (y = 0) to the bottom. px, py = where it was one step ago.
      const pts = [];
      for (let j = 0; j <= links; j++) {
        pts.push({ x: x0, y: j * gap, px: x0, py: j * gap });
      }

      // Beads are placed at positions "s" along the thread, measured in links.
      // tone picks one of the four palette colours: 0 deep, 1 mid, 2 soft, 3 the rare red.
      const beads = [];
      let s = rand(1, 6);
      while (s < links - 0.5) {
        beads.push({ s, size: rand(5, 9.5), tone: pick([0, 0, 0, 0, 1, 1, 1, 2, 2, 2, 3]), alpha: rand(0.65, 0.95) });
        s += rand(5, 11);
      }

      this.threads.push({ index: i, x0, gap, pts, beads, contact: 0, glow: 0 });
    }
  }

  // Move every point a little, according to its speed and the forces on it.
  integrate(th, h, time, wind) {
    const n = th.pts.length;
    for (let j = 1; j < n; j++) {                     // j = 0 is pinned to the top
      const p = th.pts[j];
      // Velocity is simply how far the point moved last step (friction: 0.975).
      const vx = (p.x - p.px) * 0.975;
      const vy = (p.y - p.py) * 0.975;
      p.px = p.x;
      p.py = p.y;
      // Forces: a gentle breeze that ripples along the curtain, a pull back to where
      // the thread hangs, and gravity.
      const breeze = Math.sin(time * 0.7 + th.x0 * 0.012 + j * 0.15) * 220 * wind * (j / n);
      const ax = (th.x0 - p.x) * 10 + breeze;
      const ay = 900;
      p.x += vx + ax * h * h;
      p.y += vy + ay * h * h;
    }
  }

  // Make every link its proper length again. Repeating a few times makes it stiffer.
  satisfy(th) {
    const pts = th.pts;
    for (let pass = 0; pass < 8; pass++) {
      for (let j = 0; j < pts.length - 1; j++) {
        const a = pts[j];
        const b = pts[j + 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.0001;
        const diff = (d - th.gap) / d;                // how much too long (or short) the link is
        if (j === 0) {                                // point 0 is pinned, so only b moves
          b.x -= dx * diff;
          b.y -= dy * diff;
        } else {                                      // otherwise share the correction
          a.x += dx * diff * 0.5;
          a.y += dy * diff * 0.5;
          b.x -= dx * diff * 0.5;
          b.y -= dy * diff * 0.5;
        }
      }

      // Stiffness: a real string cannot fold into a tight kink. If two points that are
      // one point apart get closer than about two links, push them apart again.
      for (let j = 0; j < pts.length - 2; j++) {
        const a = pts[j];
        const c = pts[j + 2];
        const dx = c.x - a.x;
        const dy = c.y - a.y;
        const d = Math.hypot(dx, dy) || 0.0001;
        const minimum = th.gap * 1.9;
        if (d >= minimum) continue;
        const push = (minimum - d) / d * (j === 0 ? 1 : 0.5);
        if (j > 0) {
          a.x -= dx * push;
          a.y -= dy * push;
        }
        c.x += dx * push;
        c.y += dy * push;
      }
    }
  }

  // Push thread points out of every circle in `pokers` (the cursor, later the echo).
  collide(th, pokers, onTouch) {
    let hit = null;
    for (const k of pokers) {
      const r2 = k.r * k.r;
      for (let j = 1; j < th.pts.length; j++) {
        const p = th.pts[j];
        const dy = p.y - k.y;
        if (dy > k.r || dy < -k.r) continue;          // too far above or below to touch
        const dx = p.x - k.x;
        if (dx * dx + dy * dy >= r2) continue;        // outside the circle
        // Slide the point sideways to the edge of the circle, at the same height.
        const side = dx !== 0 ? Math.sign(dx) : (th.index % 2 ? 1 : -1);
        const newX = k.x + side * Math.sqrt(r2 - dy * dy);
        const moved = newX - p.x;
        p.x = newX;
        p.px += moved;                                // moving the point must not add speed, or it is flung away
        hit = k;
      }
    }
    if (hit) {
      // Only ring when a NEW touch starts, not on every frame of a long touch.
      if (th.contact <= 0 && onTouch) onTouch(th, hit);
      th.contact = 0.12;
    }
  }

  update(dt, time, wind, pokers, onTouch) {
    const SUBSTEPS = 2;                               // physics runs twice per frame: more stable
    const h = dt / SUBSTEPS;
    for (const th of this.threads) {
      th.contact -= dt;
      th.glow = Math.max(0, th.glow - dt * 1.2);      // a touched thread glows, then fades
      for (let s = 0; s < SUBSTEPS; s++) {
        this.integrate(th, h, time, wind);
        this.satisfy(th);
        this.collide(th, pokers, onTouch);
      }
    }
  }

  // Trace one thread as a smooth curve (used for drawing and for the glow).
  tracePath(ctx, th) {
    const pts = th.pts;
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let j = 1; j < pts.length - 1; j++) {
      // Curve through the midpoints so the thread looks smooth, not angular.
      const midX = (pts[j].x + pts[j + 1].x) / 2;
      const midY = (pts[j].y + pts[j + 1].y) / 2;
      ctx.quadraticCurveTo(pts[j].x, pts[j].y, midX, midY);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last.x, last.y);
  }

  draw(ctx, P) {
    // All threads go into ONE path, so the whole curtain costs a single stroke() call.
    ctx.save();
    ctx.strokeStyle = P.thread;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const th of this.threads) this.tracePath(ctx, th);
    ctx.stroke();

    // Threads that were just touched are drawn again, brighter and thicker.
    ctx.strokeStyle = P.beads[2];
    ctx.lineWidth = 2;
    for (const th of this.threads) {
      if (th.glow < 0.02) continue;
      ctx.globalAlpha = th.glow * 0.8;
      ctx.beginPath();
      this.tracePath(ctx, th);
      ctx.stroke();
    }
    ctx.restore();

    // Beads: find the spot between two points, and the direction the thread is pointing.
    for (const th of this.threads) {
      for (const b of th.beads) {
        const j = Math.floor(b.s);
        const f = b.s - j;                            // 0..1 between point j and j + 1
        const a = th.pts[j];
        const c = th.pts[j + 1];
        const x = a.x + (c.x - a.x) * f;
        const y = a.y + (c.y - a.y) * f;
        const angle = Math.atan2(-(c.x - a.x), c.y - a.y);
        drawDrop(ctx, x, y, angle, b.size, P.beads[b.tone], b.alpha);
        if (th.glow > 0.02) {                         // a soft halo around beads on a ringing thread
          ctx.save();
          ctx.globalAlpha = th.glow * 0.3;
          ctx.fillStyle = P.beads[2];
          ctx.beginPath();
          ctx.arc(x, y + b.size * 0.4, b.size * 2.6, 0, TAU);
          ctx.fill();
          ctx.restore();
        }
      }
    }
  }
}
