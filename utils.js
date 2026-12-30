// utils.js: small helpers that every other file uses.

const TAU = Math.PI * 2;                                          // one full turn, in radians

const rand = (min, max) => min + Math.random() * (max - min);     // random number between min and max
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));       // keep v between lo and hi
const lerp = (a, b, t) => a + (b - a) * t;                        // blend from a to b: t = 0 gives a, t = 1 gives b
const pick = list => list[Math.floor(Math.random() * list.length)]; // random item from a list
