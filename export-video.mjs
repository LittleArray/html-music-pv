// 零依赖 16:9 (1920x1080) 确定性逐帧导出 + FFmpeg H.264 2-Pass 压制脚本（严格 ≤ 50MB）
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const WIDTH = 1920;
const HEIGHT = 1080;
const FPS = 30;
const SERVER_PORT = 3461;
const CDP_PORT = 9225;
const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const FFMPEG_PATH = 'C:\\Program Files\\ffmpeg\\bin\\ffmpeg.exe';
const AUDIO_FILE = process.env.AUDIO_FILE || process.argv[2] || 'track.mp3';
const OUTPUT_FILE = process.env.OUTPUT_FILE || process.argv[3] || 'output-pv.mp4';
const AUDIO_PATH = path.isAbsolute(AUDIO_FILE) ? AUDIO_FILE : path.join(__dirname, AUDIO_FILE);
const TEMP_MASTER = path.join(__dirname, '_temp_master.mkv');
const PASS_LOG = path.join(__dirname, '_temp_2pass');
const OUTPUT_MP4 = path.isAbsolute(OUTPUT_FILE) ? OUTPUT_FILE : path.join(__dirname, OUTPUT_FILE);

function runProc(bin, args, opts = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(bin, args, { stdio: ['ignore', 'pipe', 'pipe'], ...opts });
    let stderr = '';
    p.stderr.on('data', (d) => { stderr += d.toString(); });
    p.on('error', reject);
    p.on('close', (code) => {
      if (code === 0) resolve(stderr);
      else reject(new Error(`${path.basename(bin)} exited with ${code}:\n${stderr.slice(-1000)}`));
    });
  });
}

async function getAudioDuration() {
  const out = await new Promise((resolve) => {
    const p = spawn(FFMPEG_PATH, ['-i', AUDIO_PATH], { stdio: ['ignore', 'pipe', 'pipe'] });
    let buf = '';
    p.stderr.on('data', (d) => (buf += d.toString()));
    p.on('close', () => resolve(buf));
  });
  const m = /Duration:\s*(\d+):(\d+):([\d.]+)/.exec(out);
  if (!m) return 160.2;
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

async function waitForCdpTarget() {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`);
      if (res.ok) {
        const list = await res.json();
        const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
        if (page) return page.webSocketDebuggerUrl;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Edge CDP debugger did not become ready');
}

function createCdpClient(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let nextId = 1;
    const pending = new Map();

    ws.addEventListener('open', () => {
      resolve({
        send(method, params = {}) {
          const id = nextId++;
          return new Promise((res, rej) => {
            pending.set(id, { res, rej });
            ws.send(JSON.stringify({ id, method, params }));
          });
        },
        close() {
          ws.close();
        },
      });
    });

    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data.toString());
      if (msg.id && pending.has(msg.id)) {
        const { res, rej } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) rej(new Error(`CDP ${msg.error.message}`));
        else res(msg.result);
      }
    });

    ws.addEventListener('error', (err) => reject(err));
  });
}

async function main() {
  const duration = await getAudioDuration();
  const totalFrames = Math.ceil(duration * FPS);
  console.log(`[Export] Track duration: ${duration.toFixed(2)}s | Target: ${WIDTH}x${HEIGHT} @ ${FPS}fps (${totalFrames} frames)`);

  // 1. 启动临时静态服务器
  const server = spawn('node', [path.join(__dirname, 'serve.mjs'), String(SERVER_PORT)], { stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 600));

  // 2. 启动 Headless Edge
  const userDataDir = path.join(__dirname, '_temp_edge_profile');
  const edge = spawn(EDGE_PATH, [
    '--headless=new',
    `--remote-debugging-port=${CDP_PORT}`,
    `--window-size=${WIDTH},${HEIGHT}`,
    '--force-device-scale-factor=1',
    '--disable-gpu-sandbox',
    '--disable-extensions',
    '--mute-audio',
    '--autoplay-policy=no-user-gesture-required',
    `--user-data-dir=${userDataDir}`,
    `http://127.0.0.1:${SERVER_PORT}/?export=1&audio=${encodeURIComponent(path.basename(AUDIO_PATH))}`,
  ], { stdio: 'ignore' });

  let cdp = null;
  try {
    const wsUrl = await waitForCdpTarget();
    cdp = await createCdpClient(wsUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: WIDTH,
      height: HEIGHT,
      deviceScaleFactor: 1,
      mobile: false,
    });

    // 等待页面与 9 张插画、字体、音频包络加载完毕
    for (let i = 0; i < 40; i++) {
      const check = await cdp.send('Runtime.evaluate', { expression: 'typeof window.__pvReady === "function"' });
      if (check.result?.value === true) break;
      await new Promise((r) => setTimeout(r, 200));
    }
    const readyRes = await cdp.send('Runtime.evaluate', {
      expression: 'window.__pvReady()',
      awaitPromise: true,
      returnByValue: true,
    });
    console.log('[Export] Page ready:', readyRes.result?.value);

    // 3. 逐帧截图并实时管道送入 FFmpeg 生成高质量临时母带
    const ffMaster = spawn(FFMPEG_PATH, [
      '-y',
      '-loglevel', 'error',
      '-f', 'image2pipe',
      '-vcodec', 'mjpeg',
      '-framerate', String(FPS),
      '-i', '-',
      '-c:v', 'libx264',
      '-preset', 'ultrafast',
      '-crf', '14',
      '-pix_fmt', 'yuv420p',
      TEMP_MASTER,
    ], { stdio: ['pipe', 'ignore', 'pipe'] });

    let ffErr = '';
    ffMaster.stderr.on('data', (d) => {
      if (ffErr.length < 4000) ffErr += d.toString();
    });

    const startTime = Date.now();
    for (let f = 0; f < totalFrames; f++) {
      const t = f / FPS;
      await cdp.send('Runtime.evaluate', {
        expression: `window.__renderAt(${t.toFixed(5)}, ${(1 / FPS).toFixed(6)})`,
      });
      const shot = await cdp.send('Page.captureScreenshot', {
        format: 'jpeg',
        quality: 90,
        optimizeForSpeed: true,
      });
      const buf = Buffer.from(shot.data, 'base64');
      if (!ffMaster.stdin.write(buf)) {
        await new Promise((r) => ffMaster.stdin.once('drain', r));
      }

      if (f % 240 === 0 || f === totalFrames - 1) {
        const pct = (((f + 1) / totalFrames) * 100).toFixed(1);
        const sec = ((Date.now() - startTime) / 1000).toFixed(1);
        console.log(`[Render] Frame ${f + 1}/${totalFrames} (${pct}%) - ${sec}s elapsed`);
      }
    }

    ffMaster.stdin.end();
    await new Promise((resolve, reject) => {
      ffMaster.on('close', (code) => {
        if (code === 0) resolve();
        else reject(new Error(`FFmpeg master failed (${code}): ${ffErr.slice(-800)}`));
      });
    });

    cdp.close();
    cdp = null;
    edge.kill();
    server.kill();

    // 4. H.264 2-Pass（二压）精确控体积 ≤ 50MB（目标 ~46.5MB，画质最大化）
    const audioBitrateK = 192;
    const targetMB = 46.5;
    const videoBitrateK = Math.floor(((targetMB * 8 * 1024) / duration) - audioBitrateK);
    console.log(`[Encode] Running H.264 2-pass at ${videoBitrateK}k video + ${audioBitrateK}k AAC audio...`);

    await runProc(FFMPEG_PATH, [
      '-y', '-i', TEMP_MASTER,
      '-c:v', 'libx264',
      '-b:v', `${videoBitrateK}k`,
      '-maxrate', `${Math.round(videoBitrateK * 1.45)}k`,
      '-bufsize', `${Math.round(videoBitrateK * 2.5)}k`,
      '-preset', 'medium',
      '-profile:v', 'high',
      '-level', '4.1',
      '-pix_fmt', 'yuv420p',
      '-pass', '1',
      '-passlogfile', PASS_LOG,
      '-an',
      '-f', 'null',
      'NUL',
    ]);

    await runProc(FFMPEG_PATH, [
      '-y', '-i', TEMP_MASTER, '-i', AUDIO_PATH,
      '-map', '0:v:0', '-map', '1:a:0',
      '-c:v', 'libx264',
      '-b:v', `${videoBitrateK}k`,
      '-maxrate', `${Math.round(videoBitrateK * 1.45)}k`,
      '-bufsize', `${Math.round(videoBitrateK * 2.5)}k`,
      '-preset', 'medium',
      '-profile:v', 'high',
      '-level', '4.1',
      '-pix_fmt', 'yuv420p',
      '-pass', '2',
      '-passlogfile', PASS_LOG,
      '-c:a', 'aac',
      '-b:a', `${audioBitrateK}k`,
      '-movflags', '+faststart',
      '-shortest',
      OUTPUT_MP4,
    ]);

    const finalStat = fs.statSync(OUTPUT_MP4);
    const finalMB = (finalStat.size / (1024 * 1024)).toFixed(2);
    console.log(`\n[DONE] Exported: ${OUTPUT_MP4}`);
    console.log(`[DONE] File size: ${finalMB} MB (${finalStat.size} bytes)`);
  } finally {
    try { cdp?.close(); } catch {}
    try { edge.kill(); } catch {}
    try { server.kill(); } catch {}
    // 清理临时母带、2-pass 日志与临时 Edge Profile
    for (const f of [TEMP_MASTER, `${PASS_LOG}-0.log`, `${PASS_LOG}-0.log.mbtree`]) {
      try { if (fs.existsSync(f)) fs.unlinkSync(f); } catch {}
    }
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  }
}

main().catch((err) => {
  console.error('[Export Error]', err);
  process.exit(1);
});
