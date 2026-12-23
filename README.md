# HTML 音乐可视化 PV 引擎

基于 HTML5 Canvas、Web Audio API、CSS 动能排版与 Node.js 构建的浏览器端音乐 PV（Music Video）渲染引擎及确定性 16:9 H.264 视频导出工具。

## 简介

本项目提供一套纯前端音乐 PV 渲染与离线导出管线，可将多场景视觉运镜、拍点锁定转场、背景板氛围频谱、全屏动态艺术字与双语字幕和音频轨道进行高精度同步。

> **参考案例说明**：本引擎的默认示例配置、同步歌词样本及 [HTML_PV_PRODUCTION_GUIDE.md](./HTML_PV_PRODUCTION_GUIDE.md) 中的工程参数，均以 **《ナナツカゼ - 空耳》**（作词：なこたんまる / 作曲：PIKASONIC, nakotanmaru）作为开发参考案例验证。出于版权原因，本仓库不包含该曲的音频文件与导出成片；使用时请在本地自行提供音频文件（`.mp3` / `.wav` / `.flac` / `.ogg`）与同步歌词文件（`.lrc`）。

## 主要特性

- **确定性时间函数渲染（`Render = f(t)`）**：场景切换、构图焦点推拉、拍点脉冲与逐字歌词均直接由播放时间计算得出，拖拽进度条与离线逐帧导出均可保持音画一致。
- **多场景转场引擎**：支持在 16:9 焦点裁剪画面上运行 `crossfade`、`diagonal_wipe`、`whip_left`、`whip_right`、`shutter_blinds`、`iris_open`、`zoom_warp` 以及斜向三分格 `split_panels` 等转场效果。
- **动态艺术字与底部字幕**：内置多种全屏排版舞台（居中大字、斜向贯穿、竖排海报、双层空心残影）、关键字分级高亮规则，以及独立的底部固定中文字幕条。
- **音频分析与逐字对齐**：
  - 运行时通过 Web Audio API `AnalyserNode` 驱动背景氛围频谱，并支持基于 `AudioContext.decodeAudioData` 的带通能量包络动态对齐。
  - 支持接入离线深度音源分离（Demucs `htdemucs`）+ `librosa` 拍点网格拟合 + 动态规划（DP）逐字对齐生成的 `js/analysis.js`（数据结构见 `js/analysis.example.js`）。
- **确定性 16:9 视频导出**：零第三方依赖的 Node.js 导出脚本（`export-video.mjs`），通过 Headless Edge/Chromium CDP 逐帧步进渲染并调用 FFmpeg 执行 H.264 2-Pass（二压）压制，按目标体积自动计算码率。

## 目录结构

```text
.
├── index.html                    # 主视图、全屏艺术字舞台、底部字幕条与自动隐藏 HUD
├── styles.css                    # 多构图排版、逐字动效、宽银幕黑边与导出纯享样式
├── serve.mjs                     # 零依赖本地静态服务器（支持 UTF-8 路径解码与 HTTP Range 206）
├── export-video.mjs              # Headless Edge CDP 逐帧抓取 + FFmpeg H.264 2-Pass 导出脚本
├── HTML_PV_PRODUCTION_GUIDE.md   # 通用制作流程、曲风适配矩阵、参数区间与踩坑记录
├── assets/                       # 示例 16:9 背景插画素材
└── js/
    ├── analysis.example.js       # 可选离线音频分析数据 Schema 示例
    ├── audio-engine.js           # Web Audio FFT、离线带通包络与节拍检测
    ├── timeline.js               # 素材焦点配置、章节表、分镜表与 LRC 解析器
    ├── visualizer.js             # Canvas 2D 确定性分镜与转场渲染器
    └── main.js                   # 播放控制、拖放加载与 ?export=1 导出接口
```

## 快速开始

### 1. 本地运行

需要 Node.js 20+（执行视频导出建议使用 Node.js 22/24 以使用原生 `WebSocket`）。

```bash
node serve.mjs
```

在浏览器打开 `http://localhost:3456/`，将本地音频文件（`.mp3`/`.wav`/`.flac`）和可选的 `.lrc` 歌词文件直接拖入页面（或点击底部控制栏的文件图标）即可播放。

### 2. 可选：接入离线精确对齐数据

如需为特定曲目绑定精确的 `BPM`、第一拍偏移 `T0` 与人声分离逐字时间轴：

1. 将 `js/analysis.example.js` 复制为 `js/analysis.js`（已被 `.gitignore` 忽略）。
2. 参考 [HTML_PV_PRODUCTION_GUIDE.md](./HTML_PV_PRODUCTION_GUIDE.md) 中的 Demucs + librosa + DP 对齐流程填入 `BPM`、`T0`、`LYRIC_TIMING` 与 `VOCAL_ENV_25`。
3. 将音频文件放在项目根目录，播放或导出时传入文件名即可。

### 3. 导出 16:9 H.264 MP4

需要本机已安装 FFmpeg 与 Microsoft Edge（或 Chromium）：

```bash
AUDIO_FILE="your-track.mp3" OUTPUT_FILE="output.mp4" node export-video.mjs
```

脚本会以 `1920×1080 @ 30fps` 逐帧渲染画面、锁定 CSS 关键帧动画到虚拟帧时间轴、混流原始音频并执行 H.264 2-Pass 压制（默认目标体积控制在 50 MB 以内）。

## 快捷键

- `Space`：播放 / 暂停
- `←` / `→`：快退 / 快进 5 秒
- `C`：切换电影宽银幕黑边
- `F`：全屏切换
- `M`：静音切换

## 制作文档

完整的跨歌曲通用制作流程、美术与分镜适配参考矩阵、参数安全区间与常见问题排查，请参阅 [HTML_PV_PRODUCTION_GUIDE.md](./HTML_PV_PRODUCTION_GUIDE.md)。

## 许可证

本项目采用 **MIT + NO CLAUDE License (MITNC-1.0)** 协议发布，完整条款与排除声明请参阅 [LICENSE](./LICENSE)。
