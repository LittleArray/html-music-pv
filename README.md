# HTML Music Visualizer PV

A browser-based music video (PV) rendering engine and deterministic 16:9 H.264 video export pipeline built with HTML5 Canvas, Web Audio API, CSS kinetic typography, and Node.js.

## Overview

This repository provides a client-side engine for synchronizing multi-scene visual choreography, beat-locked transitions, ambient spectrum visualization, and per-character/per-word lyric animations with an audio track.

Copyrighted audio tracks, lyric files, and rendered videos are excluded from this repository. Supply your own audio (`.mp3`, `.wav`, `.flac`, `.ogg`) and synchronized lyrics (`.lrc`) locally.

## Features

- **Deterministic Time-Driven Rendering (`Render = f(t)`)**: Scene transitions, focal-point camera pans/zooms, beat pulses, and lyric reveals are computed directly from playback time for consistent scrubbing and offline frame export.
- **Multi-Scene Transition Engine**: Supports `crossfade`, `diagonal_wipe`, `whip_left`, `whip_right`, `shutter_blinds`, `iris_open`, `zoom_warp`, and 3-panel `split_panels` layouts over focal-point-cropped 16:9 artwork.
- **Kinetic Typography & Dual Subtitles**: Multiple full-screen typographic layouts (center hero, diagonal slash, vertical Japanese/CJK poster, split echo) with keyword emphasis rules and a separate bottom subtitle bar.
- **Audio Analysis & Alignment**:
  - Runtime Web Audio API `AnalyserNode` FFT for ambient spectrum visualization and dynamic fallback syllable timing (`AudioContext.decodeAudioData` bandpass CDF).
  - Optional offline vocal separation (Demucs `htdemucs`) + beat-grid fitting (`librosa`) + dynamic-programming character alignment (`js/analysis.js`, see `js/analysis.example.js`).
- **Deterministic 16:9 Video Export**: Zero-dependency Node.js exporter (`export-video.mjs`) using Headless Chromium/Edge CDP frame stepping and FFmpeg H.264 2-pass encoding with target file-size budgeting.

## Project Structure

```text
.
├── index.html                    # Main viewport, lyric stage, subtitle bar, auto-hiding HUD
├── styles.css                    # Typography layouts, animations, cinema letterboxing, export mode
├── serve.mjs                     # Zero-dependency static HTTP server (UTF-8 paths + HTTP Range 206)
├── export-video.mjs              # Headless Edge CDP frame stepper + FFmpeg H.264 2-pass encoder
├── HTML_PV_PRODUCTION_GUIDE.md   # General workflow, adaptation matrices, and troubleshooting guide
├── assets/                       # Sample 16:9 background illustrations
└── js/
    ├── analysis.example.js       # Schema example for optional offline BPM/lyric timing data
    ├── audio-engine.js           # Web Audio FFT, offline bandpass envelope, and beat detection
    ├── timeline.js               # Artwork focal points, scene schedule, shot list, and LRC parser
    ├── visualizer.js             # Canvas 2D deterministic scene & transition renderer
    └── main.js                   # Playback controller, drag-and-drop loader, and ?export=1 hooks
```

## Quick Start

### 1. Run Locally

Requires Node.js 20+ (Node.js 22/24 recommended for native `WebSocket` during video export).

```bash
node serve.mjs
```

Open `http://localhost:3456/` in a modern browser, then drag and drop your own audio file (`.mp3`/`.wav`/`.flac`) and optional `.lrc` lyrics file onto the page (or click the folder icon in the bottom HUD).

### 2. Optional: Supply Track-Specific Offline Timing

To bind a specific track's exact BPM, beat phase, and per-character timestamps:

1. Copy `js/analysis.example.js` to `js/analysis.js` (ignored by Git).
2. Populate `BPM`, `T0`, `LYRIC_TIMING`, and `VOCAL_ENV_25` using the offline analysis workflow documented in [HTML_PV_PRODUCTION_GUIDE.md](./HTML_PV_PRODUCTION_GUIDE.md).
3. Place your audio file in the project root and pass its filename via query string or `AUDIO_FILE` environment variable when exporting.

### 3. Export 16:9 H.264 MP4

Requires FFmpeg and Microsoft Edge (or Chromium) installed locally:

```bash
AUDIO_FILE="your-track.mp3" OUTPUT_FILE="output.mp4" node export-video.mjs
```

The script renders deterministic `1920x1080` frames at `30 fps`, locks CSS animations to virtual frame time, muxes the audio track, and runs H.264 2-pass encoding targeting under 50 MB by default.

## Keyboard Shortcuts

- `Space`: Play / Pause
- `ArrowLeft` / `ArrowRight`: Seek -5s / +5s
- `C`: Toggle cinema letterbox bars
- `F`: Toggle fullscreen
- `M`: Mute / Unmute

## Production Guide

See [HTML_PV_PRODUCTION_GUIDE.md](./HTML_PV_PRODUCTION_GUIDE.md) for the full production workflow, genre adaptation matrices, font guidelines, and engineering notes.

## License

This project is licensed under the **MIT + NO CLAUDE License (MITNC-1.0)**. See [LICENSE](./LICENSE) for full terms and exclusions.
