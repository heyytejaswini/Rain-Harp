// palette.js: every colour in the scene lives here, grouped into a "palette".
// The rest of the code never writes a colour directly. It asks the current palette,
// so changing the mood of the whole piece means swapping one object.

const DAY = {
  skyTop: '#f4f0df',
  skyBottom: '#e8e3c4',
  waterTop: '#d3e0da',
  waterBottom: '#b9cfd0',
  thread: '#5c7ca0',
  beads: ['#1f3a78', '#34588f', '#7c9ec0', '#c9553f'],   // deep, mid, soft and the rare red drop
  ripple: '#4f7396',
  ink: '#1b1a18',
  inkSoft: '#66644f',
  night: 0                                              // 0 = broad daylight, 1 = deep night
};

const DAWN = {
  skyTop: '#f8dcd0',
  skyBottom: '#f0c3bd',
  waterTop: '#ead3d3',
  waterBottom: '#d1b7c8',
  thread: '#8a5f86',
  beads: ['#7a4a78', '#a0658f', '#d49ab0', '#e07a4f'],
  ripple: '#9a6a8c',
  ink: '#2b1d2a',
  inkSoft: '#7a5a72',
  night: 0
};

const DUSK = {
  skyTop: '#f2c9a4',
  skyBottom: '#d6a0b4',
  waterTop: '#c9a3b8',
  waterBottom: '#8f7aa8',
  thread: '#6f4f8e',
  beads: ['#5a3a78', '#7d5a9a', '#b894c0', '#f0a54a'],
  ripple: '#6f4f8e',
  ink: '#2a1b2e',
  inkSoft: '#6e5470',
  night: 0.15
};

const NIGHT = {
  skyTop: '#1b2440',
  skyBottom: '#34406b',
  waterTop: '#2a3860',
  waterBottom: '#192242',
  thread: '#b4cbe6',
  beads: ['#9fc4f0', '#c3d9f6', '#e8f1fb', '#ffd98a'],
  ripple: '#c3d9f6',
  ink: '#e9eefb',
  inkSoft: '#a9b6d6',
  night: 1
};

// Which palette belongs to which hour of the day (24-hour clock, 6.5 means 6:30).
const ANCHORS = [
  { hour: 0, palette: NIGHT },
  { hour: 5, palette: NIGHT },
  { hour: 6.5, palette: DAWN },
  { hour: 9, palette: DAY },
  { hour: 16, palette: DAY },
  { hour: 18, palette: DUSK },
  { hour: 20, palette: NIGHT },
  { hour: 24, palette: NIGHT }
];

// '#1f3a78' -> [31, 58, 120]
function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);       // read the six hex digits as one number
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// Blend two hex colours. t = 0 gives a, t = 1 gives b.
function mixHex(a, b, t) {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  const out = ca.map((v, i) => Math.round(lerp(v, cb[i], t)));
  return 'rgb(' + out.join(',') + ')';
}

// Blend two whole palettes.
function mixPalette(a, b, t) {
  const result = {};
  for (const key in a) {
    if (typeof a[key] === 'string') result[key] = mixHex(a[key], b[key], t);
    else if (Array.isArray(a[key])) result[key] = a[key].map((c, i) => mixHex(c, b[key][i], t));
    else result[key] = lerp(a[key], b[key], t);
  }
  return result;
}

// The palette for a given hour: find the two anchors around it and blend between them.
function paletteForHour(hour) {
  for (let i = 0; i < ANCHORS.length - 1; i++) {
    const a = ANCHORS[i];
    const b = ANCHORS[i + 1];
    if (hour >= a.hour && hour <= b.hour) {
      const t = (hour - a.hour) / (b.hour - a.hour);
      return mixPalette(a.palette, b.palette, t);
    }
  }
  return DAY;
}
