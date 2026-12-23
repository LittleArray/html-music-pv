// Example schema for optional offline audio analysis output.
// Copy this file to `js/analysis.js` (gitignored) and populate with your track's values.

export const BPM = 128;
export const T0 = 0.0;

// Optional per-character/per-word timestamps aligned to separated vocal stem:
// Each entry: { t: lineStartSec, text: "Line text", c: [char0Sec, char1Sec, ...] }
export const LYRIC_TIMING = [];

// Optional 25fps normalized vocal energy envelope
export const VOCAL_ENV_25 = [];
