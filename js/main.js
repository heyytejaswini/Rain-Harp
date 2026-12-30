// main.js: sets up the canvas, runs the animation loop and listens to the pointer.
// It loads last, so everything defined in the other files is ready to use.

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');

let W = 0;                 // window width, in CSS pixels
let H = 0;                 // window height
let DPR = 1;               // device pixel ratio: 2 on retina screens, so drawing stays sharp
let grain = null;          // paper grain, drawn once and laid over the sky every frame
let time = 0;              // seconds since the page loaded
let P = DAY;               // the current palette: every colour comes from here

// The cursor is just an object that remembers what we know about the pointer.
const cursor = { x: 0, y: 0, speed: 0, active: false, r: 58 };
let wind = 0.3;            // 0 = still air, 1 = strong breeze
let curtain = null;
const pokers = [];         // circles that push the threads: the cursor, later the echo
let onTouch = null;        // set below: what happens when something touches a thread
let pond = null;
const echo = new Echo();
let stars = [];
let fireflies = [];
let paletteTimer = 0;

/* ---------- the paper grain ---------- */

function makeGrain() {
  const c = document.createElement('canvas');        // a hidden canvas to draw on once
  c.width = Math.round(W * DPR);
  c.height = Math.round(H * DPR);
  const g = c.getContext('2d');
  g.scale(DPR, DPR);
  // thousands of tiny pale and dark specks, on a see-through background
  const specks = Math.min(7000, (W * H) / 220);
  for (let i = 0; i < specks; i++) {
    g.fillStyle = Math.random() < 0.5
      ? `rgba(90, 80, 50, ${rand(0.02, 0.06)})`
      : `rgba(255, 252, 240, ${rand(0.05, 0.12)})`;
    g.fillRect(Math.random() * W, Math.random() * H, rand(0.6, 1.6), rand(0.6, 1.6));
  }
  return c;
}

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  grain = makeGrain();
  cursor.r = W < 600 ? 44 : 58;
  curtain = new Curtain(W, H);
  if (pond) pond.resize(W, H);
  else pond = new Pond(W, H);
  stars = Array.from({ length: 70 }, () => ({ x: rand(0, W), y: rand(0, H * 0.6), r: rand(0.6, 1.6), phase: rand(0, TAU) }));
  fireflies = Array.from({ length: 16 }, () => ({ x: rand(0, W), y: rand(H * 0.45, H * 0.9), a: rand(0, TAU), phase: rand(0, TAU) }));
}

/* ---------- pointer input (mouse, pen and touch all arrive as "pointer" events) ---------- */

let lastMoveTime = 0;

function movePointer(e) {
  const now = performance.now();
  if (cursor.active) {
    const seconds = Math.max(1, now - lastMoveTime) / 1000;
    const instant = Math.hypot(e.clientX - cursor.x, e.clientY - cursor.y) / seconds;
    cursor.speed += (instant - cursor.speed) * 0.35;      // smooth the speed so it does not jitter
  }
  cursor.x = e.clientX;
  cursor.y = e.clientY;
  cursor.active = true;
  lastMoveTime = now;
  ghost.on = false;                                       // a real pointer replaces the demo
}

canvas.addEventListener('pointermove', movePointer);
canvas.addEventListener('pointerdown', movePointer);
canvas.addEventListener('pointerleave', () => { cursor.active = false; });
canvas.addEventListener('pointercancel', () => { cursor.active = false; });
canvas.addEventListener('pointerup', e => {
  if (e.pointerType === 'touch') cursor.active = false;   // a lifted finger is no longer there
});

/* ---------- a ghost cursor shows what to do before the visitor touches anything ---------- */

const ghost = { on: !window.matchMedia('(prefers-reduced-motion: reduce)').matches, start: 0.8, length: 6.5 };

function runGhost() {
  if (!ghost.on) return;
  const k = time - ghost.start;
  if (k < 0) return;
  if (k > ghost.length) {                                 // the demo is over
    ghost.on = false;
    cursor.active = false;
    return;
  }
  cursor.x = W * (0.5 + 0.3 * Math.sin(k * 0.95));
  cursor.y = H * (0.45 + 0.2 * Math.sin(k * 1.8 + 0.6));
  cursor.speed = 420;
  cursor.active = true;
}

/* ---------- sound ---------- */

// A thread was touched. Its position along the curtain picks the note.
onTouch = function (thread, poker) {
  if (poker.speed < 80) return;                           // resting against a thread makes no sound
  const strength = clamp(poker.speed / 1400, 0.1, 1) * (poker.volume || 1);
  Sound.play(thread.index / (curtain.threads.length - 1), strength);
  thread.glow = 1;                                        // make the thread glow
  pond.splash(thread.pts[thread.pts.length - 1].x, strength);   // and send a ripple across the pond
};

const soundBtn = document.getElementById('soundBtn');
soundBtn.addEventListener('click', () => {
  if (Sound.on) Sound.stop();
  else if (!Sound.start()) { soundBtn.textContent = 'Sound unavailable'; return; }
  soundBtn.textContent = Sound.on ? 'Sound on' : 'Sound off';
  soundBtn.setAttribute('aria-pressed', String(Sound.on));
});

/* ---------- the sky follows your real time of day ---------- */

function currentHour() {
  // Add ?hour=22 to the address to try any time of day.
  const forced = parseFloat(new URLSearchParams(window.location.search).get('hour'));
  if (!isNaN(forced)) return clamp(forced, 0, 24);
  const now = new Date();
  return now.getHours() + now.getMinutes() / 60;
}

function applyPalette() {
  P = paletteForHour(currentHour());
  const root = document.documentElement.style;            // also recolour the page text
  root.setProperty('--ink', P.ink);
  root.setProperty('--ink-soft', P.inkSoft);
  root.setProperty('--glow', P.skyTop);
}

function updateFireflies(dt) {
  for (const f of fireflies) {
    f.a += rand(-1, 1) * dt * 3;                          // wander: nudge the heading randomly
    f.x += Math.cos(f.a) * 18 * dt;
    f.y += Math.sin(f.a) * 18 * dt;
    if (f.x < 0) f.x = W;                                 // leave one side, enter the other
    if (f.x > W) f.x = 0;
    f.y = clamp(f.y, H * 0.4, H * 0.95);
  }
}

/* ---------- the animation loop: update, draw, repeat ---------- */

function update(dt) {
  cursor.speed *= Math.pow(0.002, dt);                    // the cursor "slows down" when you stop moving
  runGhost();
  pokers.length = 0;                                      // rebuild the list of pushers every frame
  if (cursor.active) {
    pokers.push({ x: cursor.x, y: cursor.y, r: cursor.r, speed: cursor.speed, kind: 'cursor' });
  }
  echo.update(dt, time, cursor);
  if (echo.playing) {
    pokers.push({ x: echo.x, y: echo.y, r: cursor.r, speed: echo.speed, kind: 'echo', volume: echo.volume });
  }
  curtain.update(dt, time, wind, pokers, onTouch);
  pond.update(dt, position => Sound.play(position, 0.12));   // a stray drop lands: a very quiet note
  updateFireflies(dt);
  paletteTimer -= dt;
  if (paletteTimer <= 0) {                                // check the clock every 30 seconds
    applyPalette();
    paletteTimer = 30;
  }
}

function drawSky() {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, P.skyTop);
  g.addColorStop(1, P.skyBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  if (P.night > 0.05) {
    // stars that twinkle
    ctx.fillStyle = '#ffffff';
    for (const s of stars) {
      ctx.globalAlpha = P.night * (0.35 + 0.35 * Math.sin(time * 1.4 + s.phase));
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, TAU);
      ctx.fill();
    }
    // a moon with a soft glow
    const mx = W * 0.82;
    const my = H * 0.2;
    const glow = ctx.createRadialGradient(mx, my, 10, mx, my, 130);
    glow.addColorStop(0, 'rgba(255, 246, 214, 0.35)');
    glow.addColorStop(1, 'rgba(255, 246, 214, 0)');
    ctx.globalAlpha = P.night;
    ctx.fillStyle = glow;
    ctx.fillRect(mx - 130, my - 130, 260, 260);
    ctx.fillStyle = '#f6f1d9';
    ctx.beginPath();
    ctx.arc(mx, my, 24, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function drawFireflies() {
  if (P.night < 0.2) return;
  for (const f of fireflies) {
    const pulse = 0.35 + 0.35 * Math.sin(time * 2 + f.phase);
    const glow = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, 16);
    glow.addColorStop(0, 'rgba(255, 233, 150, 0.9)');
    glow.addColorStop(1, 'rgba(255, 233, 150, 0)');
    ctx.globalAlpha = P.night * pulse;
    ctx.fillStyle = glow;
    ctx.fillRect(f.x - 16, f.y - 16, 32, 32);
  }
  ctx.globalAlpha = 1;
}

function drawCursor() {
  if (!cursor.active) return;
  ctx.save();
  ctx.strokeStyle = P.ink;
  ctx.globalAlpha = 0.16;
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 6]);
  ctx.beginPath();
  ctx.arc(cursor.x, cursor.y, cursor.r, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

function draw() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);                 // from now on, 1 unit = 1 CSS pixel
  ctx.globalAlpha = 1;
  drawSky();
  pond.drawWater(ctx, P, time);
  pond.drawRipples(ctx, P);
  drawFireflies();
  curtain.draw(ctx, P);
  pond.drawDrops(ctx, P);
  ctx.drawImage(grain, 0, 0, W, H);                       // the paper grain goes over everything
  echo.draw(ctx, P, cursor.r);
  drawCursor();
}

let lastFrame = performance.now();

function frame(now) {
  const dt = Math.min(0.033, (now - lastFrame) / 1000);   // seconds since the last frame (capped)
  lastFrame = now;
  time += dt;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(resize, 120);                  // wait until the resizing stops
});

applyPalette();
resize();
requestAnimationFrame(frame);
