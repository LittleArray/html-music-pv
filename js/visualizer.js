// 145 BPM 确定性时间纯函数导演渲染引擎
// - 彻底删除刺眼的反色乱闪（invert_flash）与盲猜随机切镜，06 段（DROP 01）严格卡 145 BPM 拍点干净利落切换！
// - 支持 9 张剧场版高清插画精准焦点运镜 + 7 种炫酷转场（斜切刀锋、极速甩镜、百叶窗、光圈绽放、漫画三分格、极速推镜、柔光叠化）
// - 零背景弹幕墙、零边缘闪动白线，保留干净的流光频谱丝带、翻滚花瓣、切镜刀锋光带与卡点星芒爆破

import { ART, BPM, T0, BEAT, getShotAt } from './timeline.js';

function hexToRgba(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function easeOutExpo(t) {
  return t >= 1 ? 1 : 1 - Math.pow(2, -9 * t);
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

export class Visualizer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.mode = 'auto';
    this.time = 0;

    // 预加载全部 9 张高清剧场版插画
    this.images = {};
    for (const [k, info] of Object.entries(ART)) {
      const img = new Image();
      img.decoding = 'async';
      img.src = info.src;
      this.images[k] = img;
    }

    // 切镜触发瞬态（刀锋光带 & 星芒爆破）
    this.lastShotIdx = -1;
    this.lastBeatIndex = -1;
    this.slashLines = [];
    this.bursts = [];
    this.waveSmooth = new Float32Array(72);

    this.petals = Array.from({ length: 56 }, () => ({
      x: Math.random(),
      y: Math.random(),
      vx: -(0.07 + Math.random() * 0.12),
      vy: 0.035 + Math.random() * 0.08,
      size: 4 + Math.random() * 6.5,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 4.2,
    }));

    this.resize();
  }

  resize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  setMode(mode) {
    this.mode = mode;
  }

  _spawnSlash(palette, dir = 1) {
    this.slashLines.push({
      angle: dir * (0.28 + Math.random() * 0.25),
      offset: (Math.random() - 0.5) * this.height * 0.35,
      width: 5 + Math.random() * 9,
      alpha: 0.88,
      color: Math.random() > 0.5 ? palette.primary : palette.accent,
    });
    if (this.slashLines.length > 5) this.slashLines.shift();
  }

  _spawnBurst(cx, cy, count, palette) {
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const spd = 220 + Math.random() * 520;
      this.bursts.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 3 + Math.random() * 8,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 10,
        alpha: 0.9,
        shape: i % 3,
        color: i % 3 === 0 ? palette.accent : i % 2 === 0 ? palette.primary : palette.secondary,
      });
    }
    if (this.bursts.length > 110) this.bursts.splice(0, this.bursts.length - 110);
  }

  // 精准焦点构图绘制单镜画面（保证焦点始终在视觉黄金区域，绝不裁偏）
  _drawShotFrame(ctx, shot, progress, beatKick, shiftX = 0, shiftY = 0) {
    const artKey = this.mode === 'auto' ? shot.art : this.mode;
    const img = this.images[artKey];
    if (!img || !img.complete || img.naturalWidth === 0) return;

    const w = this.width;
    const h = this.height;
    const imgRatio = img.naturalWidth / img.naturalHeight;
    const viewRatio = w / h;
    let dw, dh;
    if (viewRatio > imgRatio) {
      dw = w;
      dh = w / imgRatio;
    } else {
      dh = h;
      dw = h * imgRatio;
    }

    const foci = ART[artKey]?.foci || [[0.5, 0.5]];
    const [fx, fy] = foci[shot.focus % foci.length] || [0.5, 0.5];
    const z = lerp(shot.z0, shot.z1, easeOutCubic(progress)) + beatKick;

    // 根据缩放自动限制焦点偏移，确保画面边缘永不露黑边
    const maxOffX = Math.max(0, (dw * z - w) * 0.48);
    const maxOffY = Math.max(0, (dh * z - h) * 0.48);
    const ox = Math.max(-maxOffX, Math.min(maxOffX, (0.5 - fx) * dw * z));
    const oy = Math.max(-maxOffY, Math.min(maxOffY, (0.5 - fy) * dh * z));

    ctx.save();
    ctx.translate(w * 0.5 + ox + shiftX, h * 0.5 + oy + shiftY);
    ctx.rotate(shot.rot * (1 - progress * 0.45));
    ctx.scale(z * (shot.flip || 1), z);
    ctx.drawImage(img, -dw * 0.5, -dh * 0.5, dw, dh);
    ctx.restore();
  }

  // 漫画斜向三分格同时特写
  _drawSplitPanels(ctx, shot, progress, beatKick, palette) {
    const w = this.width;
    const h = this.height;
    const skew = w * 0.11;
    const x1 = w * 0.333;
    const x2 = w * 0.666;
    const arts = shot.splitArts || ['dusk', shot.art, 'starlight'];
    const panels = [
      [[0, 0], [x1 + skew, 0], [x1 - skew, h], [0, h]],
      [[x1 + skew, 0], [x2 + skew, 0], [x2 - skew, h], [x1 - skew, h]],
      [[x2 + skew, 0], [w, 0], [w, h], [x2 - skew, h]],
    ];

    panels.forEach((poly, idx) => {
      ctx.save();
      ctx.beginPath();
      poly.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.closePath();
      ctx.clip();

      const subShot = {
        art: arts[idx % arts.length],
        focus: idx === 1 ? 1 : 0,
        z0: 1.16 + idx * 0.04,
        z1: 1.32 + idx * 0.04,
        rot: 0,
        flip: idx === 1 ? -1 : 1,
      };
      const slide = (idx - 1) * (1 - easeOutExpo(Math.min(1, progress * 3))) * 45;
      this._drawShotFrame(ctx, subShot, progress, beatKick, slide, 0);
      ctx.restore();
    });

    // 干净的高光斜切漫画分格线
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.5;
    ctx.shadowColor = palette.primary;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(x1 + skew, 0);
    ctx.lineTo(x1 - skew, h);
    ctx.moveTo(x2 + skew, 0);
    ctx.lineTo(x2 - skew, h);
    ctx.stroke();
    ctx.restore();
  }

  render(metrics, scene, dt) {
    const safeDt = Math.min(dt, 0.05);
    this.time += safeDt;

    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const t = metrics.currentTime;
    const { palette, intensity, beatPunch } = scene;

    // 1. 纯函数查表获取当前确定性分镜与 145 BPM 精确拍点相位
    const { shot, prevShot, idx, elapsed, progress } = getShotAt(t);
    const beatFloat = Math.max(0, (t - T0) / BEAT);
    const beatIdx = Math.floor(beatFloat);
    const beatFrac = beatFloat - beatIdx;

    // 严格锁定在 145 BPM 每一拍的干净阻尼脉冲（绝不乱闪，卡点极爽！）
    const beatKick = metrics.isPlaying && beatPunch > 0.01
      ? Math.exp(-beatFrac * 7.5) * 0.068 * beatPunch
      : 0;

    // 切镜瞬间发射一次干脆的刀锋光带 + 星芒爆破（无刺眼全屏反色乱闪）
    if (idx !== this.lastShotIdx) {
      this.lastShotIdx = idx;
      if (intensity > 0.35 && shot.trans !== 'crossfade') {
        this._spawnSlash(palette, idx % 2 === 0 ? 1 : -1);
      }
      if (intensity > 0.7) {
        this._spawnBurst(w * 0.5, h * 0.5, Math.round(12 + intensity * 14), palette);
      }
    }

    // Drop 高潮每 2 拍发射一次轻盈星芒，配合卡点爽感
    if (metrics.isPlaying && beatIdx !== this.lastBeatIndex) {
      this.lastBeatIndex = beatIdx;
      if (beatPunch >= 0.8 && beatIdx % 2 === 0) {
        this._spawnBurst(w * 0.5, h * 0.5, 12, palette);
      }
    }

    // 2. 基底背景色
    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, w, h);

    // 3. 确定性转场合成（转场时长精准贴合 1 拍 BEAT ≈ 0.414s）
    const transDur = shot.trans === 'crossfade' ? BEAT * 1.4 : BEAT * 0.85;
    const transP = elapsed < transDur ? easeOutExpo(elapsed / transDur) : 1;

    if (shot.trans === 'split_panels') {
      if (transP < 1) {
        this._drawShotFrame(ctx, prevShot, 1, 0);
        ctx.save();
        ctx.globalAlpha = transP;
        this._drawSplitPanels(ctx, shot, progress, beatKick, palette);
        ctx.restore();
      } else {
        this._drawSplitPanels(ctx, shot, progress, beatKick, palette);
      }
    } else if (transP < 1 && shot !== prevShot) {
      const oldShift = shot.trans === 'whip_left' ? -w * transP : shot.trans === 'whip_right' ? w * transP : 0;
      this._drawShotFrame(ctx, prevShot, 1, 0, oldShift, 0);

      ctx.save();
      if (shot.trans === 'diagonal_wipe') {
        const edge = (w + h * 0.65) * transP;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(edge, 0);
        ctx.lineTo(edge - h * 0.65, h);
        ctx.lineTo(0, h);
        ctx.closePath();
        ctx.clip();
        this._drawShotFrame(ctx, shot, progress, beatKick);
      } else if (shot.trans === 'shutter_blinds') {
        const stripes = 6;
        const sh = h / stripes;
        ctx.beginPath();
        for (let i = 0; i < stripes; i++) ctx.rect(0, i * sh, w, sh * transP);
        ctx.clip();
        this._drawShotFrame(ctx, shot, progress, beatKick);
      } else if (shot.trans === 'iris_open') {
        const maxR = Math.hypot(w, h) * 0.65;
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.5, maxR * transP, 0, Math.PI * 2);
        ctx.clip();
        this._drawShotFrame(ctx, shot, progress, beatKick);
      } else if (shot.trans === 'whip_left') {
        this._drawShotFrame(ctx, shot, progress, beatKick, w * (1 - transP), 0);
      } else if (shot.trans === 'whip_right') {
        this._drawShotFrame(ctx, shot, progress, beatKick, -w * (1 - transP), 0);
      } else if (shot.trans === 'zoom_warp') {
        ctx.globalAlpha = transP;
        this._drawShotFrame(ctx, shot, progress, beatKick + (1 - transP) * 0.36);
      } else {
        ctx.globalAlpha = transP;
        this._drawShotFrame(ctx, shot, progress, beatKick);
      }
      ctx.restore();
    } else {
      this._drawShotFrame(ctx, shot, progress, beatKick);
    }

    // 4. 克制的电影压片层，让动态艺术字清晰立体又不遮盖插画美感
    ctx.fillStyle = `rgba(6, 9, 22, ${0.26 + intensity * 0.14})`;
    ctx.fillRect(0, 0, w, h);

    // 5. 翻滚樱花/光羽粒子
    if (intensity > 0.38) {
      this._drawPetals(ctx, w, h, metrics, intensity, safeDt);
    }

    // 6. 切镜刀锋光带
    if (this.slashLines.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = this.slashLines.length - 1; i >= 0; i--) {
        const sl = this.slashLines[i];
        sl.alpha -= safeDt * 3.6;
        if (sl.alpha <= 0) {
          this.slashLines.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.translate(w * 0.5, h * 0.5 + sl.offset);
        ctx.rotate(sl.angle);
        ctx.fillStyle = hexToRgba(sl.color, sl.alpha * 0.72);
        ctx.fillRect(-w, -sl.width * 0.5, w * 2, sl.width * sl.alpha);
        ctx.restore();
      }
      ctx.restore();
    }

    // 7. 卡点星芒粒子
    if (this.bursts.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = this.bursts.length - 1; i >= 0; i--) {
        const b = this.bursts[i];
        b.x += b.vx * safeDt;
        b.y += b.vy * safeDt;
        b.vx *= Math.exp(-2.4 * safeDt);
        b.vy *= Math.exp(-2.4 * safeDt);
        b.rot += b.vrot * safeDt;
        b.alpha -= safeDt * 1.3;
        if (b.alpha <= 0) {
          this.bursts.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.rot);
        ctx.fillStyle = hexToRgba(b.color, b.alpha);
        if (b.shape === 0) {
          ctx.beginPath();
          ctx.moveTo(0, -b.size);
          ctx.lineTo(b.size * 0.52, 0);
          ctx.lineTo(0, b.size);
          ctx.lineTo(-b.size * 0.52, 0);
          ctx.closePath();
          ctx.fill();
        } else if (b.shape === 1) {
          ctx.fillRect(-b.size * 2.0, -1.1, b.size * 4.0, 2.2);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, b.size * 0.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.restore();
    }

    // 8. 底部柔和流光频谱丝带（优雅退居背景板）
    this._drawHorizonWave(ctx, w, h, palette, metrics, 0.3 + intensity * 0.42);
  }

  _drawPetals(ctx, w, h, metrics, intensity, dt) {
    ctx.save();
    const boost = 0.9 + intensity * 1.1 + metrics.energy * 1.1;
    for (const p of this.petals) {
      p.x += p.vx * dt * boost;
      p.y += p.vy * dt * boost;
      p.rot += p.vrot * dt;
      if (p.x < -0.05) p.x = 1.05;
      if (p.y > 1.05) { p.y = -0.05; p.x = Math.random() * 1.15; }

      ctx.save();
      ctx.translate(p.x * w, p.y * h);
      ctx.rotate(p.rot);
      ctx.fillStyle = hexToRgba(p.size > 7 ? '#ffd2ea' : '#fff2f8', 0.62);
      ctx.beginPath();
      ctx.moveTo(0, -p.size);
      ctx.bezierCurveTo(p.size * 0.85, -p.size * 0.4, p.size * 0.85, p.size * 0.5, 0, p.size);
      ctx.bezierCurveTo(-p.size * 0.85, p.size * 0.5, -p.size * 0.85, -p.size * 0.4, 0, -p.size);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  _drawHorizonWave(ctx, w, h, palette, metrics, weight) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const count = this.waveSmooth.length;
    const baseY = h - (document.body.classList.contains('cinema-mode') ? h * 0.068 : 8);
    const maxH = h * (0.045 + weight * 0.08);
    const freq = metrics.freqData;

    const pts = [];
    for (let i = 0; i <= count; i++) {
      const mirror = i <= count / 2 ? i : count - i;
      const bin = Math.floor(Math.pow(mirror / (count / 2), 1.4) * 200) + 2;
      const raw = (freq[bin] || 0) / 255;
      const idx = Math.min(count - 1, i);
      this.waveSmooth[idx] += (raw - this.waveSmooth[idx]) * 0.25;
      const env = Math.sin((i / count) * Math.PI);
      pts.push({ x: (i / count) * w, y: baseY - Math.pow(this.waveSmooth[idx], 1.22) * maxH * env });
    }

    ctx.beginPath();
    ctx.moveTo(0, baseY);
    for (let i = 0; i < pts.length - 1; i++) {
      const mx = (pts[i].x + pts[i + 1].x) * 0.5;
      const my = (pts[i].y + pts[i + 1].y) * 0.5;
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
    }
    ctx.lineTo(w, baseY);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, baseY - maxH, 0, baseY);
    grad.addColorStop(0, hexToRgba(palette.primary, 0.28 * weight));
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 0; i < pts.length - 1; i++) {
      const mx = (pts[i].x + pts[i + 1].x) * 0.5;
      const my = (pts[i].y + pts[i + 1].y) * 0.5;
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
    }
    ctx.strokeStyle = hexToRgba(palette.accent, 0.58 * weight);
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();
  }
}
