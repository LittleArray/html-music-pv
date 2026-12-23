// Deterministic BPM-grid director storyboard & LRC lyric parser (neutral open-source template)
// Supply your own track via drag-and-drop, query parameter (?audio=...), or optional gitignored js/analysis.js

export let BPM = 128;
export let T0 = 0.0;
export let BEAT = 60 / BPM;
export let BAR = BEAT * 4;
export let LYRIC_TIMING = [];
export let VOCAL_ENV_25 = [];

export const beatTime = (b) => T0 + b * BEAT;
export const barTime = (n) => T0 + n * BAR;

// Optional dynamic loader for user-provided offline analysis (js/analysis.js is gitignored)
export async function loadOptionalAnalysis() {
  try {
    const mod = await import('./analysis.js');
    if (Number.isFinite(mod.BPM) && mod.BPM > 0) {
      BPM = mod.BPM;
      BEAT = 60 / BPM;
      BAR = BEAT * 4;
    }
    if (Number.isFinite(mod.T0)) T0 = mod.T0;
    if (Array.isArray(mod.LYRIC_TIMING)) LYRIC_TIMING = mod.LYRIC_TIMING;
    if (Array.isArray(mod.VOCAL_ENV_25)) VOCAL_ENV_25 = mod.VOCAL_ENV_25;
    return true;
  } catch {
    return false;
  }
}

// Sample 16:9 background artwork & normalized focal points [fx, fy]
export const ART = {
  piano:      { src: './assets/scene-01-piano.jpg',      foci: [[0.50, 0.50], [0.36, 0.62], [0.82, 0.24], [0.22, 0.56]] },
  dusk:       { src: './assets/scene-02-dusk.jpg',       foci: [[0.50, 0.46], [0.68, 0.72], [0.46, 0.24], [0.32, 0.52]] },
  rooftop:    { src: './assets/scene-03-rooftop.jpg',    foci: [[0.50, 0.50], [0.52, 0.58], [0.66, 0.34], [0.28, 0.30]] },
  mirror:     { src: './assets/scene-05-mirror.jpg',     foci: [[0.50, 0.50], [0.40, 0.28], [0.68, 0.32], [0.36, 0.76]] },
  starlight:  { src: './assets/scene-06-starlight.jpg',  foci: [[0.50, 0.48], [0.34, 0.68], [0.56, 0.24], [0.66, 0.66]] },
  train:      { src: './assets/scene-07-train.jpg',      foci: [[0.50, 0.50], [0.62, 0.52], [0.32, 0.42], [0.72, 0.38]] },
  headphones: { src: './assets/scene-08-headphones.jpg', foci: [[0.50, 0.50], [0.50, 0.46], [0.35, 0.55], [0.65, 0.45]] },
  classroom:  { src: './assets/scene-09-classroom.jpg',  foci: [[0.50, 0.50], [0.68, 0.44], [0.30, 0.58], [0.52, 0.36]] },
  hands:      { src: './assets/scene-10-hands.jpg',      foci: [[0.50, 0.50], [0.50, 0.52], [0.38, 0.48], [0.62, 0.52]] },
};

export const ART_KEYS = Object.keys(ART);

// Generic scene schedule template (customize timestamps & palettes for your track)
export const SCENES = [
  { id: 'intro',        code: '01 // INTRO',          name: 'Opening',      start: 0,      end: 12,    intensity: 0.22, beatPunch: 0.0,  palette: { primary: '#9ce8ff', secondary: '#c5d4ff', accent: '#ffffff', bg: '#060c20' } },
  { id: 'verse1',       code: '02 // VERSE 1',        name: 'Narrative A',  start: 12,     end: 32,    intensity: 0.44, beatPunch: 0.0,  palette: { primary: '#ff9d6c', secondary: '#ff7eb6', accent: '#ffe79e', bg: '#220e22' } },
  { id: 'pre1',         code: '03 // PRE-CHORUS',     name: 'Build-up A',   start: 32,     end: 48,    intensity: 0.76, beatPunch: 0.30, palette: { primary: '#78e8ff', secondary: '#ff78c8', accent: '#fff08a', bg: '#0e1434' } },
  { id: 'chorus1',      code: '04 // CHORUS 1',       name: 'Climax A',     start: 48,     end: 72,    intensity: 0.92, beatPunch: 0.60, palette: { primary: '#ff78be', secondary: '#70e8ff', accent: '#ffe078', bg: '#2c1034' } },
  { id: 'drop1',        code: '05 // DROP 1',         name: 'Peak A',       start: 72,     end: 88,    intensity: 1.00, beatPunch: 0.85, palette: { primary: '#66f2ff', secondary: '#ff6ec4', accent: '#ffec70', bg: '#0a1036' } },
  { id: 'verse2',       code: '06 // VERSE 2',        name: 'Narrative B',  start: 88,     end: 112,   intensity: 0.50, beatPunch: 0.0,  palette: { primary: '#8cb8ff', secondary: '#d48cff', accent: '#fff0c2', bg: '#0a122c' } },
  { id: 'interlude',    code: '07 // INTERLUDE',      name: 'Drift',        start: 112,    end: 128,   intensity: 0.45, beatPunch: 0.0,  palette: { primary: '#78ffe4', secondary: '#96c4ff', accent: '#f0c4ff', bg: '#071b30' } },
  { id: 'final_chorus', code: '08 // FINAL CHORUS',   name: 'Climax B',     start: 128,    end: 152,   intensity: 0.96, beatPunch: 0.75, palette: { primary: '#ff78cc', secondary: '#6ef2ff', accent: '#ffe478', bg: '#180f3c' } },
  { id: 'outro',        code: '09 // OUTRO',          name: 'Afterglow',    start: 152,    end: 180,   intensity: 0.18, beatPunch: 0.0,  palette: { primary: '#a8ecff', secondary: '#d2c9ff', accent: '#ffffff', bg: '#060a1e' } },
];

// Generic deterministic shot list template
export const SHOTS = [
  { t: 0,   art: 'piano',      focus: 0, z0: 1.04, z1: 1.16, rot:  0.00, flip:  1, trans: 'iris_open' },
  { t: 6,   art: 'piano',      focus: 1, z0: 1.22, z1: 1.10, rot: -0.01, flip:  1, trans: 'crossfade' },
  { t: 12,  art: 'classroom',  focus: 1, z0: 1.08, z1: 1.24, rot:  0.00, flip:  1, trans: 'diagonal_wipe' },
  { t: 19,  art: 'dusk',       focus: 0, z0: 1.05, z1: 1.22, rot: -0.015,flip:  1, trans: 'whip_left' },
  { t: 26,  art: 'dusk',       focus: 1, z0: 1.30, z1: 1.14, rot:  0.015,flip:  1, trans: 'shutter_blinds' },
  { t: 32,  art: 'headphones', focus: 0, z0: 1.06, z1: 1.28, rot: -0.02, flip:  1, trans: 'diagonal_wipe' },
  { t: 40,  art: 'headphones', focus: 1, z0: 1.38, z1: 1.12, rot:  0.02, flip:  1, trans: 'zoom_warp' },
  { t: 48,  art: 'rooftop',    focus: 0, z0: 1.04, z1: 1.22, rot:  0.00, flip:  1, trans: 'diagonal_wipe' },
  { t: 56,  art: 'hands',      focus: 1, z0: 1.12, z1: 1.32, rot: -0.025,flip:  1, trans: 'whip_left' },
  { t: 64,  art: 'rooftop',    focus: 0, z0: 1.08, z1: 1.26, rot:  0.00, flip:  1, trans: 'split_panels', splitArts: ['dusk', 'rooftop', 'hands'] },
  { t: 72,  art: 'starlight',  focus: 0, z0: 1.06, z1: 1.28, rot:  0.00, flip:  1, trans: 'zoom_warp' },
  { t: 76,  art: 'hands',      focus: 1, z0: 1.16, z1: 1.36, rot: -0.03, flip:  1, trans: 'diagonal_wipe' },
  { t: 80,  art: 'starlight',  focus: 2, z0: 1.12, z1: 1.34, rot:  0.02, flip: -1, trans: 'split_panels', splitArts: ['starlight', 'headphones', 'rooftop'] },
  { t: 84,  art: 'dusk',       focus: 1, z0: 1.18, z1: 1.36, rot: -0.02, flip:  1, trans: 'whip_right' },
  { t: 88,  art: 'train',      focus: 0, z0: 1.04, z1: 1.18, rot:  0.00, flip:  1, trans: 'crossfade' },
  { t: 98,  art: 'train',      focus: 1, z0: 1.18, z1: 1.32, rot: -0.015,flip:  1, trans: 'shutter_blinds' },
  { t: 106, art: 'headphones', focus: 2, z0: 1.14, z1: 1.30, rot:  0.015,flip:  1, trans: 'whip_left' },
  { t: 112, art: 'mirror',     focus: 0, z0: 1.04, z1: 1.16, rot:  0.00, flip:  1, trans: 'iris_open' },
  { t: 120, art: 'mirror',     focus: 1, z0: 1.20, z1: 1.08, rot: -0.01, flip:  1, trans: 'crossfade' },
  { t: 128, art: 'starlight',  focus: 0, z0: 1.06, z1: 1.26, rot:  0.00, flip:  1, trans: 'zoom_warp' },
  { t: 136, art: 'rooftop',    focus: 1, z0: 1.14, z1: 1.34, rot: -0.025,flip:  1, trans: 'diagonal_wipe' },
  { t: 144, art: 'starlight',  focus: 0, z0: 1.08, z1: 1.28, rot:  0.00, flip:  1, trans: 'split_panels', splitArts: ['dusk', 'starlight', 'rooftop'] },
  { t: 152, art: 'piano',      focus: 0, z0: 1.14, z1: 1.02, rot:  0.00, flip:  1, trans: 'crossfade' },
];

// Customize keyword highlighting tiers for your own lyrics ('box' | 'gold' | 'sakura' | 'azure')
export const KEYWORD_RULES = [];

// Optional line-to-translation map for bottom subtitle bar
export const CN_TRANSLATIONS = {};

const STAGE_ROTATION = [
  { layout: 'mega-center', anim: 'slam' },
  { layout: 'diag-slash', anim: 'slide-rush' },
  { layout: 'vertical-mega-r', anim: 'drop-cascade' },
  { layout: 'split-giant', anim: 'explode' },
  { layout: 'vertical-mega-l', anim: 'drop-cascade' },
  { layout: 'diag-slash-rev', anim: 'slide-rush' },
];

export function buildAlignedLyrics() {
  if (!Array.isArray(LYRIC_TIMING) || LYRIC_TIMING.length === 0) return [];
  return LYRIC_TIMING.map((item, idx) => {
    const next = LYRIC_TIMING[idx + 1];
    const lastChar = item.c[item.c.length - 1] ?? item.t;
    const naturalEnd = Math.max(lastChar + 0.65, item.t + 1.2);
    const end = next ? Math.min(next.t, naturalEnd + 1.8) : naturalEnd + 2.5;
    const rot = STAGE_ROTATION[idx % STAGE_ROTATION.length];
    return {
      start: Math.min(item.t, item.c[0] ?? item.t),
      end,
      text: item.text,
      cn: CN_TRANSLATIONS[item.text] || '',
      charTimes: item.c,
      sub: '',
      layout: rot.layout,
      anim: rot.anim,
      ghost: item.text.replace(/[「」｢｣、。！？\s]/g, '')[0] || '',
    };
  });
}

export function parseLrc(lrcText) {
  const lines = lrcText.split(/\r?\n/);
  const parsed = [];
  const timeRegex = /\[(\d{2}):(\d{2})(?:\.(\d{1,3}))?\]/g;
  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('{')) continue;
    let match;
    const timestamps = [];
    timeRegex.lastIndex = 0;
    while ((match = timeRegex.exec(trimmed)) !== null) {
      timestamps.push(Number(match[1]) * 60 + Number(match[2]) + Number((match[3] || '0').padEnd(3, '0')) / 1000);
    }
    const text = trimmed.replace(timeRegex, '').trim();
    for (const time of timestamps) parsed.push({ time, text });
  }
  parsed.sort((a, b) => a.time - b.time);

  const entries = [];
  for (let i = 0; i < parsed.length; i++) {
    const cur = parsed[i];
    if (!cur.text) continue;
    const next = parsed[i + 1];
    const end = next ? Math.min(next.time, cur.time + 7.5) : cur.time + 5.5;
    const rot = STAGE_ROTATION[entries.length % STAGE_ROTATION.length];
    entries.push({
      start: cur.time,
      end,
      text: cur.text,
      cn: CN_TRANSLATIONS[cur.text] || '',
      charTimes: null,
      sub: '',
      layout: rot.layout,
      anim: rot.anim,
      ghost: cur.text.replace(/[「」｢｣、。！？\s]/g, '')[0] || '',
    });
  }
  return entries;
}

export function getLyricStateAt(time, lyrics) {
  for (let i = 0; i < lyrics.length; i++) {
    const item = lyrics[i];
    if (time >= item.start && time < item.end) {
      return { key: `lyric-${i}`, ...item };
    }
  }
  return null;
}

export function getSceneAt(time) {
  for (let i = 0; i < SCENES.length; i++) {
    const s = SCENES[i];
    if (time >= s.start && time < s.end) {
      return { scene: s, index: i, progress: (time - s.start) / Math.max(0.01, s.end - s.start) };
    }
  }
  const last = SCENES[SCENES.length - 1];
  return { scene: last, index: SCENES.length - 1, progress: 1 };
}

export function getShotAt(time) {
  let idx = 0;
  for (let i = 0; i < SHOTS.length; i++) {
    if (time >= SHOTS[i].t) idx = i;
    else break;
  }
  const shot = SHOTS[idx];
  const prevShot = idx > 0 ? SHOTS[idx - 1] : shot;
  const nextShot = idx < SHOTS.length - 1 ? SHOTS[idx + 1] : null;
  const duration = nextShot ? Math.max(0.2, nextShot.t - shot.t) : 12.0;
  const elapsed = Math.max(0, time - shot.t);
  const progress = Math.max(0, Math.min(1, elapsed / duration));
  return { shot, prevShot, idx, elapsed, duration, progress };
}
