import { AudioEngine } from './audio-engine.js';
import { Visualizer } from './visualizer.js';
import {
  SCENES,
  ART_KEYS,
  KEYWORD_RULES,
  loadOptionalAnalysis,
  buildAlignedLyrics,
  parseLrc,
  getSceneAt,
  getLyricStateAt,
} from './timeline.js';

const URL_PARAMS = new URLSearchParams(window.location.search);
const AUDIO_PARAM = URL_PARAMS.get('audio');
const DEFAULT_AUDIO_PATH = AUDIO_PARAM ? encodeURI(`./${AUDIO_PARAM}`) : '';
const MODES = [
  { id: 'auto', label: 'CUT: AUTO BPM' },
  ...ART_KEYS.map((k) => ({ id: k, label: `LOCK: ${k.toUpperCase()}` })),
];

const dom = {
  canvas: document.getElementById('pv-canvas'),
  audio: document.getElementById('pv-audio'),
  startOverlay: document.getElementById('start-overlay'),
  btnStart: document.getElementById('btn-start'),
  protocolHint: document.getElementById('file-protocol-hint'),
  endingOverlay: document.getElementById('ending-overlay'),
  btnReplay: document.getElementById('btn-replay'),
  dropOverlay: document.getElementById('drop-overlay'),
  hudTop: document.getElementById('hud-top'),
  hudBottom: document.getElementById('hud-bottom'),
  sceneBadge: document.getElementById('scene-badge'),
  meterLow: document.getElementById('meter-low'),
  meterMid: document.getElementById('meter-mid'),
  meterHigh: document.getElementById('meter-high'),
  lyricStage: document.getElementById('lyric-stage'),
  lyricGhost: document.getElementById('lyric-ghost'),
  lyricEcho: document.getElementById('lyric-echo'),
  lyricMain: document.getElementById('lyric-main'),
  lyricSub: document.getElementById('lyric-sub'),
  cnSubtitle: document.getElementById('cn-subtitle-text'),
  btnPlay: document.getElementById('btn-play'),
  timeCurrent: document.getElementById('time-current'),
  timeDuration: document.getElementById('time-duration'),
  progressContainer: document.getElementById('progress-container'),
  progressBar: document.getElementById('progress-bar'),
  progressFill: document.getElementById('progress-fill'),
  chapterMarkers: document.getElementById('chapter-markers'),
  btnMode: document.getElementById('btn-mode'),
  btnCinema: document.getElementById('btn-cinema'),
  btnMute: document.getElementById('btn-mute'),
  volumeSlider: document.getElementById('volume-slider'),
  btnUpload: document.getElementById('btn-upload'),
  fileInput: document.getElementById('audio-file-input'),
  btnFullscreen: document.getElementById('btn-fullscreen'),
};

const audioEngine = new AudioEngine(dom.audio);
const visualizer = new Visualizer(dom.canvas);

let lyrics = [];
let currentLyricKey = null;
let activeCharNodes = [];
let activeCharTimes = [];
let currentSceneCode = '';
let modeIndex = 0;
let isDraggingProgress = false;
let hudTimer = null;
let started = false;
let lastFrameTime = performance.now();

function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function renderChapterMarkers(duration) {
  const total = Number.isFinite(duration) && duration > 10 ? duration : 160;
  dom.chapterMarkers.innerHTML = '';
  for (const scene of SCENES) {
    if (scene.start <= 0.1 || scene.start >= total) continue;
    const dot = document.createElement('span');
    dot.className = 'chapter-dot';
    dot.style.left = `${(scene.start / total) * 100}%`;
    dot.dataset.label = `${scene.code} · ${scene.name}`;
    dot.addEventListener('click', (e) => {
      e.stopPropagation();
      currentLyricKey = null;
      audioEngine.seek(scene.start + 0.02);
      dom.endingOverlay.classList.add('hidden');
      if (dom.audio.paused && started) audioEngine.play();
    });
    dom.chapterMarkers.appendChild(dot);
  }
}

function buildKineticLyricFragment(text) {
  const frag = document.createDocumentFragment();
  const charNodes = [];
  let cursor = 0;

  while (cursor < text.length) {
    let matchedRule = null;
    for (const rule of KEYWORD_RULES) {
      if (text.startsWith(rule.word, cursor)) {
        matchedRule = rule;
        break;
      }
    }

    if (matchedRule) {
      const kwSpan = document.createElement('span');
      kwSpan.className = `kw kw-${matchedRule.tier}`;
      for (const ch of matchedRule.word) {
        const c = document.createElement('span');
        c.className = 'char';
        c.textContent = ch === ' ' ? '\u00A0' : ch;
        kwSpan.appendChild(c);
        charNodes.push(c);
      }
      frag.appendChild(kwSpan);
      cursor += matchedRule.word.length;
    } else {
      const ch = text[cursor];
      const c = document.createElement('span');
      c.className = 'char';
      c.textContent = ch === ' ' ? '\u00A0' : ch;
      frag.appendChild(c);
      charNodes.push(c);
      cursor++;
    }
  }
  return { frag, charNodes };
}

const IS_EXPORT = URL_PARAMS.get('export') === '1';

function updateLyricDom(lyricState, currentTime) {
  const nextKey = lyricState ? lyricState.key : null;
  if (nextKey !== currentLyricKey) {
    currentLyricKey = nextKey;
    activeCharNodes = [];
    activeCharTimes = [];

    if (!lyricState) {
      dom.lyricMain.classList.remove('visible');
      dom.lyricSub.classList.remove('visible');
      dom.lyricGhost.classList.remove('visible');
      dom.lyricEcho.classList.remove('visible');
      dom.lyricStage.classList.remove('has-ornament');
      dom.cnSubtitle.classList.remove('visible');
      return;
    }

    const showOrnament = lyricState.layout === 'impact-full' || lyricState.layout === 'mega-center';
    dom.lyricStage.className = `layout-${lyricState.layout || 'mega-center'}${showOrnament ? ' has-ornament' : ''}`;

    if (lyricState.ghost) {
      dom.lyricGhost.textContent = lyricState.ghost;
      dom.lyricGhost.classList.remove('visible');
      if (IS_EXPORT) dom.lyricGhost.classList.add('visible');
      else requestAnimationFrame(() => dom.lyricGhost.classList.add('visible'));
    } else {
      dom.lyricGhost.classList.remove('visible');
    }

    dom.lyricEcho.textContent = lyricState.text;
    dom.lyricEcho.classList.remove('visible');
    if (IS_EXPORT) dom.lyricEcho.classList.add('visible');
    else requestAnimationFrame(() => dom.lyricEcho.classList.add('visible'));

    const anim = lyricState.anim || 'slam';
    dom.lyricMain.className = `lyric-main visible anim-${anim}`;
    dom.lyricMain.innerHTML = '';
    const { frag, charNodes } = buildKineticLyricFragment(lyricState.text);
    dom.lyricMain.appendChild(frag);

    activeCharNodes = charNodes;
    if (Array.isArray(lyricState.charTimes) && lyricState.charTimes.length === charNodes.length) {
      activeCharTimes = lyricState.charTimes;
    } else {
      activeCharTimes = audioEngine.computeCharTimes(lyricState.start, lyricState.end, charNodes.length);
    }

    dom.lyricSub.textContent = lyricState.sub || '';
    dom.lyricSub.classList.toggle('visible', Boolean(lyricState.sub));

    // 更新底部固定电影中文字幕条
    if (lyricState.cn) {
      dom.cnSubtitle.textContent = lyricState.cn;
      dom.cnSubtitle.classList.add('visible');
    } else {
      dom.cnSubtitle.classList.remove('visible');
    }
  }

  for (let i = 0; i < activeCharNodes.length; i++) {
    const startT = activeCharTimes[i] - 0.02;
    const shouldShow = currentTime >= startT;
    const node = activeCharNodes[i];
    const isActive = node.classList.contains('active');
    if (shouldShow && !isActive) {
      node.classList.add('active');
    } else if (!shouldShow && isActive) {
      node.classList.remove('active');
    }

    // 离线逐帧导出时，将 CSS 逐字动画精确锁定到虚拟时间轴 (t - startT) * 1000 ms
    if (IS_EXPORT && shouldShow) {
      const anims = node.getAnimations?.() || [];
      const elapsedMs = Math.max(0, (currentTime - startT) * 1000);
      for (const a of anims) {
        a.pause();
        a.currentTime = elapsedMs;
      }
    }
  }
}

function showHudTemporarily() {
  dom.hudTop.classList.remove('hud-hidden');
  dom.hudBottom.classList.remove('hud-hidden');
  clearTimeout(hudTimer);
  if (started && !dom.audio.paused) {
    hudTimer = setTimeout(() => {
      if (!dom.audio.paused && !isDraggingProgress) {
        dom.hudTop.classList.add('hud-hidden');
        dom.hudBottom.classList.add('hud-hidden');
      }
    }, 3000);
  }
}

function seekFromPointer(clientX) {
  const rect = dom.progressBar.getBoundingClientRect();
  const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  const dur = Number.isFinite(dom.audio.duration) ? dom.audio.duration : 160;
  currentLyricKey = null;
  audioEngine.seek(ratio * dur);
  dom.progressFill.style.width = `${ratio * 100}%`;
}

async function handleFiles(fileList) {
  const files = Array.from(fileList || []);
  let loadedAudio = false;
  for (const file of files) {
    const lower = file.name.toLowerCase();
    if (lower.endsWith('.lrc')) {
      const text = await file.text();
      const parsed = parseLrc(text);
      if (parsed.length > 0) {
        lyrics = parsed;
        currentLyricKey = null;
      }
    } else if (file.type.startsWith('audio/') || /\.(mp3|wav|ogg|flac|m4a)$/i.test(lower)) {
      audioEngine.loadFile(file);
      loadedAudio = true;
    }
  }
  if (loadedAudio) {
    started = true;
    currentLyricKey = null;
    dom.startOverlay.classList.add('hidden');
    dom.endingOverlay.classList.add('hidden');
    await audioEngine.play();
    showHudTemporarily();
  }
}

function bindEvents() {
  window.addEventListener('resize', () => visualizer.resize());

  window.addEventListener('pointermove', (e) => {
    if (isDraggingProgress) seekFromPointer(e.clientX);
    showHudTemporarily();
  });

  window.addEventListener('pointerup', () => {
    isDraggingProgress = false;
  });

  dom.btnStart.addEventListener('click', async () => {
    started = true;
    currentLyricKey = null;
    dom.startOverlay.classList.add('hidden');
    dom.endingOverlay.classList.add('hidden');
    await audioEngine.play();
    showHudTemporarily();
  });

  dom.btnReplay.addEventListener('click', async () => {
    currentLyricKey = null;
    dom.endingOverlay.classList.add('hidden');
    audioEngine.seek(0);
    await audioEngine.play();
    showHudTemporarily();
  });

  dom.btnPlay.addEventListener('click', async () => {
    if (!started) {
      started = true;
      dom.startOverlay.classList.add('hidden');
    }
    dom.endingOverlay.classList.add('hidden');
    await audioEngine.toggle();
    showHudTemporarily();
  });

  dom.audio.addEventListener('loadedmetadata', () => {
    dom.timeDuration.textContent = formatTime(dom.audio.duration);
    renderChapterMarkers(dom.audio.duration);
  });

  dom.audio.addEventListener('play', () => {
    dom.btnPlay.textContent = '⏸';
    showHudTemporarily();
  });

  dom.audio.addEventListener('pause', () => {
    dom.btnPlay.textContent = '▶';
    dom.hudTop.classList.remove('hud-hidden');
    dom.hudBottom.classList.remove('hud-hidden');
  });

  dom.audio.addEventListener('ended', () => {
    dom.btnPlay.textContent = '▶';
    dom.endingOverlay.classList.remove('hidden');
    dom.hudTop.classList.remove('hud-hidden');
    dom.hudBottom.classList.remove('hud-hidden');
  });

  dom.progressContainer.addEventListener('pointerdown', (e) => {
    isDraggingProgress = true;
    seekFromPointer(e.clientX);
  });

  dom.btnMode.addEventListener('click', () => {
    modeIndex = (modeIndex + 1) % MODES.length;
    const mode = MODES[modeIndex];
    visualizer.setMode(mode.id);
    dom.btnMode.textContent = mode.label;
  });

  dom.btnCinema.addEventListener('click', () => {
    const active = document.body.classList.toggle('cinema-mode');
    dom.btnCinema.classList.toggle('active', active);
  });

  dom.volumeSlider.addEventListener('input', (e) => {
    const val = Number(e.target.value);
    audioEngine.setVolume(val);
    if (dom.audio.muted && val > 0) dom.audio.muted = false;
    dom.btnMute.textContent = val === 0 || dom.audio.muted ? '🔇' : '🔊';
  });

  dom.btnMute.addEventListener('click', () => {
    const muted = audioEngine.toggleMute();
    dom.btnMute.textContent = muted ? '🔇' : '🔊';
  });

  dom.btnUpload.addEventListener('click', () => dom.fileInput.click());
  dom.fileInput.addEventListener('change', (e) => handleFiles(e.target.files));

  let dragCounter = 0;
  window.addEventListener('dragenter', (e) => {
    e.preventDefault();
    dragCounter++;
    dom.dropOverlay.classList.remove('hidden');
  });
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('dragleave', () => {
    dragCounter = Math.max(0, dragCounter - 1);
    if (dragCounter === 0) dom.dropOverlay.classList.add('hidden');
  });
  window.addEventListener('drop', (e) => {
    e.preventDefault();
    dragCounter = 0;
    dom.dropOverlay.classList.add('hidden');
    handleFiles(e.dataTransfer.files);
  });

  dom.btnFullscreen.addEventListener('click', () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
  });

  window.addEventListener('keydown', async (e) => {
    if (e.target.tagName === 'INPUT') return;
    if (e.code === 'Space') {
      e.preventDefault();
      if (!started) {
        started = true;
        dom.startOverlay.classList.add('hidden');
      }
      dom.endingOverlay.classList.add('hidden');
      await audioEngine.toggle();
    } else if (e.code === 'ArrowRight') {
      currentLyricKey = null;
      audioEngine.seek((dom.audio.currentTime || 0) + 5);
    } else if (e.code === 'ArrowLeft') {
      currentLyricKey = null;
      audioEngine.seek((dom.audio.currentTime || 0) - 5);
    } else if (e.key === 'f' || e.key === 'F') {
      dom.btnFullscreen.click();
    } else if (e.key === 'm' || e.key === 'M') {
      dom.btnMute.click();
    } else if (e.key === 'c' || e.key === 'C') {
      dom.btnCinema.click();
    }
    showHudTemporarily();
  });
}

function tick(now) {
  const dt = Math.min((now - lastFrameTime) * 0.001, 0.05);
  lastFrameTime = now;

  const metrics = audioEngine.getMetrics();
  const { scene } = getSceneAt(metrics.currentTime);

  visualizer.render(metrics, scene, dt);

  dom.meterLow.style.height = `${Math.max(10, Math.min(100, metrics.bass * 120))}%`;
  dom.meterMid.style.height = `${Math.max(10, Math.min(100, metrics.mid * 130))}%`;
  dom.meterHigh.style.height = `${Math.max(10, Math.min(100, metrics.treble * 150))}%`;
  document.documentElement.style.setProperty('--audio-glow', (metrics.energy * 0.85 + metrics.beatIntensity * 0.65).toFixed(3));

  if (started) {
    if (scene.code !== currentSceneCode) {
      currentSceneCode = scene.code;
      dom.sceneBadge.textContent = `${scene.code} · ${scene.name}`;
    }
    const lyricState = getLyricStateAt(metrics.currentTime, lyrics);
    updateLyricDom(lyricState, metrics.currentTime);
  }

  if (!isDraggingProgress) {
    const ratio = metrics.duration > 0 ? (metrics.currentTime / metrics.duration) * 100 : 0;
    dom.progressFill.style.width = `${Math.min(100, Math.max(0, ratio))}%`;
  }
  dom.timeCurrent.textContent = formatTime(metrics.currentTime);

  requestAnimationFrame(tick);
}

if (window.location.protocol === 'file:') {
  dom.protocolHint.classList.remove('hidden');
}

if (IS_EXPORT) {
  document.body.classList.add('export-mode');
  document.body.classList.add('cinema-mode');
  started = true;
  window.addEventListener('resize', () => visualizer.resize());

  window.__pvReady = async () => {
    await loadOptionalAnalysis();
    const aligned = buildAlignedLyrics();
    if (aligned.length > 0) lyrics = aligned;

    await Promise.all(
      Object.values(visualizer.images).map(
        (img) =>
          img.complete && img.naturalWidth > 0
            ? Promise.resolve()
            : new Promise((res) => {
                img.onload = res;
                img.onerror = res;
              })
      )
    );
    await Promise.race([document.fonts?.ready || Promise.resolve(), new Promise((r) => setTimeout(r, 2500))]);
    if (DEFAULT_AUDIO_PATH) {
      await audioEngine.analyzeFromUrl(DEFAULT_AUDIO_PATH);
    }
    visualizer.resize();
    return { ok: true, duration: audioEngine.bassEnv ? audioEngine.bassEnv.length / audioEngine.envRate : 160.2 };
  };

  window.__renderAt = (t, dt = 1 / 30) => {
    const metrics = audioEngine.getMetricsAt(t);
    const { scene } = getSceneAt(t);
    visualizer.render(metrics, scene, dt);
    document.documentElement.style.setProperty('--audio-glow', (metrics.energy * 0.85 + metrics.beatIntensity * 0.65).toFixed(3));
    const lyricState = getLyricStateAt(t, lyrics);
    updateLyricDom(lyricState, t);
    return true;
  };
} else {
  audioEngine.setVolume(Number(dom.volumeSlider.value));
  loadOptionalAnalysis().then(() => {
    const aligned = buildAlignedLyrics();
    if (aligned.length > 0) lyrics = aligned;
  });
  if (DEFAULT_AUDIO_PATH) {
    audioEngine.loadUrl(DEFAULT_AUDIO_PATH);
  }
  renderChapterMarkers(160);
  bindEvents();
  requestAnimationFrame(tick);
}
