# HTML 音乐可视化 PV（Music Video）通用制作指南与工程手册

> 本文档总结自《ナナツカゼ - 空耳》HTML 交互式 PV 及 16:9 H.264 成片导出的完整实战经验，面向**任何 AI Agent、任何模型与任何歌曲**设计。遵循本手册可一次性交付具备剧场版美术质感、高燃卡点转场、毫秒级逐字同步与 ≤50MB 高清成片的专业级音乐 PV，避免常见视觉与工程返工。

---

## 1. 核心设计哲学、口语翻译与防走偏红线

### 1.1 五大铁律
1. **频谱只是氛围背景板，不是主角**：绝不要把 PV 做成「屏幕正中间一个大圆环 + 底部一排柱子」的传统音乐播放器。真正的主角是**叙事插画镜头语言**与**全屏动态艺术字（Kinetic Typography）**。
2. **拒绝 Galgame 慢蠕动**：不要把几张静态图放着慢慢从 `1.02` 缩放到 `1.10`。必须通过**焦点特写运镜、景别切换、斜切刀锋、甩镜、漫画三分格、百叶窗快门**制造清晰可见的高密度动态剪辑。
3. **确定性时间纯函数原则（`Render = f(t)`）**：所有镜头切换、转场进度、节拍脉冲、逐字歌词都必须由音频时间 `t` 确定性计算得出，绝不依赖 `Math.random()` 瞎抖或不可控的 `setTimeout`。这样拖动进度条、暂停、以及离线逐帧导出都能 100% 音画严丝合缝。
4. **深度学习音源分离 + 物理信号对齐，拒绝模型听觉幻觉**：不要凭模型听感估算节奏，也不要在混音上只做简单傅里叶变换（伴奏鼓点与合成器会严重淹没人声起音），更不要写死 `i * 24ms` 逐字延迟。正确做法是用 **Demucs (`htdemucs`)** 把人声干声独立剥离出来，再结合 **`librosa` STFT 拍点网格拟合 + 音拍（Mora/Syllable）动态规划（DP）对齐**算出每个字/词的毫秒级发声时间。
5. **审美与克制红线**：
   - 美术风格必须**严格匹配歌曲气质与用户偏好**，不要擅自套用与歌曲无关的赛博朋克/蒸汽波/塑料矩形框/杂乱 HUD。
   - **非高潮段（Intro / Verse / Interlude / Outro）镜头必须绝对沉稳（0 抖动、0 乱闪）**；高潮/Drop 段用干净的拍点阻尼推镜与硬切，**禁止**刺眼的全屏反色乱闪（`invert_flash`）、背景滚动弹幕墙、屏幕边缘高频闪动白线。

### 1.2 「用户口语 → 无歧义视觉实现」翻译表（消除模型理解偏差）
用户往往只给感性描述，不同模型极易理解跑偏。遇到以下诉求时，必须按右列精确落地：

| 用户常见口语 | 模型容易误解的错误做法（禁止） | 正确的无歧义工程实现 |
| :--- | :--- | :--- |
| 「要有音乐可视化 / 频谱只是背景板」 | 屏幕正中大圆环频谱 + 底部 64 根高饱和柱子 | 底部极柔和半透明贝塞尔流光丝带（高度 ≤ 屏幕 12%），叠加音频能量驱动的文字微光 `--audio-glow` |
| 「像 Galgame 一样太静了 / 画面大胆动起来」 | 全程 `Math.random()` 乱抖、全屏 RGB 故障闪烁 | 多焦点大幅推拉（`1.05→1.38`）+ 拍点强转场（斜切/甩镜/百叶窗/漫画三分格），**非高潮段依然 0 抖动** |
| 「要很炫酷的转场 / 换到看不清」 | 频繁 `invert_flash` 黑白反色闪瞎眼、乱飞边缘白线 | 严格锁死在 `BPM` 2 拍/4 拍的 7 大干净转场 + 切镜刀锋光带 + 星芒爆破，**零刺眼反色乱闪** |
| 「文字要有艺术字 / 关键字突出」 | 全行加粗套土味霓虹发光或彩虹渐变 | 7 大全屏舞台构图轮换 + 背景超大水印单字 + 双层空心残影字 + 关键字 `1.38x` 反色块/烫金流光 |
| 「要配得上高水准的美术」 | 用 Canvas 2D 画简陋矩形/几何线条凑场景 | 调用生图工具产出 6–9 张统一画风锚点的 16:9 高清图（或使用用户原图）+ 焦点裁剪运镜 |

### 1.3 开拍前 10 秒对齐协议（Pre-Flight Alignment）
如果用户只丢了一首歌没有细说风格，Agent 动工前可快速确认（或给出默认推荐后执行）：
1. **画风锚点**：日系剧场版动画 / 新国风工笔水墨 / 35mm 复古电影胶片 / 暗黑高反差厚涂 / 用户自带素材？
2. **剪辑张力**：抒情电影长镜 / 动静结合高燃 AMV / 极速卡点硬切？
3. **字幕与输出**：是否需要底部双语中文字幕？是否最终导出 16:9 H.264 MP4（及目标体积上限，如 50MB）？

---

## 2. 端到端六阶段制作工作流

```mermaid
flowchart LR
    S1["1. Demucs音源分离与DP对齐\nhtdemucs + librosa -> analysis.js"] --> S2["2. 剧场版美术生图\n6-9张统一画风 + 焦点标注"]
    S2 --> S3["3. 导演分镜表\ntimeline.js (BPM网格)"]
    S3 --> S4["4. 渲染与艺术字引擎\nvisualizer.js + styles.css"]
    S4 --> S5["5. 本地服务实时调试\nserve.mjs (Range 206)"]
    S5 --> S6["6. 离线逐帧导出与二压\nEdge CDP -> FFmpeg H.264"]
```

### 阶段 1：输入素材与 Demucs 深度音源分离 + DP 逐字对齐（核心精度来源）

- **必备输入**：原始音频（`.mp3`/`.wav`/`.flac`）与带毫秒时间戳的歌词（`.lrc`）。
- **Python 离线分析环境**（建议独立 `venv`）：
  ```powershell
  pip install torch torchaudio demucs librosa soundfile numpy scipy
  ```
- **三步硬核物理分析流水线（最终产出 `js/analysis.js`）**：
  1. **Step 1 — Demucs (`htdemucs`) 人声干声分离**：
     - 为什么不能只对原曲做简单 FFT？因为 J-Pop / 电子乐高潮段（Drop / Chorus）的鼓点、贝斯与合成器能量远高于人声，直接做频带滤波会被伴奏严重污染。
     - 使用 Meta 的 **`htdemucs`** 深度学习模型剥离出纯净的 `vocals.wav`：
       ```python
       import subprocess, numpy as np, soundfile as sf, torch
       from demucs.pretrained import get_model
       from demucs.apply import apply_model

       raw = subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-f", "f32le", "-ac", "2", "-ar", "44100", "-"],
                            capture_output=True, check=True).stdout
       wav = np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).T.copy()
       model = get_model("htdemucs").eval()
       x = torch.from_numpy(wav)
       ref = x.mean(0)
       x = (x - ref.mean()) / ref.std()
       with torch.no_grad():
           sources = apply_model(model, x[None], device="cpu", split=True, overlap=0.25)[0]
       sources = sources * ref.std() + ref.mean()
       voc = sources[model.sources.index("vocals")].numpy().T
       sf.write("vocals.wav", voc, 44100)
       ```
  2. **Step 2 — `librosa` 精确 `BPM` 与第一拍偏移 `T0` 拟合**：
     - 在混音上用 `librosa` 计算 STFT 谱通量（Spectral Flux）并做多窗口梳状相位拟合，锁定精确 `BPM` 与 `T0`（如《空耳》实测 `BPM = 145.000`, `T0 = 0.412`，全曲相位漂移 `< 10ms`）。
  3. **Step 3 — 纯净人声干声 + 音拍权重（Mora）+ 32 分音符网格动态规划（DP）逐字对齐**：
     - 在纯净 `vocals.wav` 上以 ~10ms 帧长（`22050Hz, hop=220`）提取对数谱通量 `flux`（捕捉每个辅音/音节起音）与 `rms`（区分发声与换气静音）。
     - 为每个字符赋予音拍数（日文假名 `1` 拍、日文汉字按读音 `1–3` 拍、小假名与标点 `0` 拍；中文每字 `1` 拍、标点 `0` 拍）。
     - 在每句 `[lrc_start - 0.2s, lrc_end]` 内生成锁死在 `(BPM, T0)` 上的 32 分音符候选网格（对 16 分音符整拍加 `+0.25` 先验奖励），运行 **动态规划（DP）** 最大化「起音通量 + 响度 + 拍点先验 − 间隔跳变惩罚」，产出毫秒级 `LYRIC_TIMING[i].c` 及 25fps 人声包络 `VOCAL_ENV_25`：
       ```js
       export const BPM = 145;
       export const T0 = 0.412;
       export const LYRIC_TIMING = [
         { t: 6.505, text: "｢また明日ね｣は言いたくない", c: [6.619, 6.619, 6.826, ...] }
       ];
       export const VOCAL_ENV_25 = [0.001, 0.001, ...];
       ```
  4. **浏览器端轻量兜底**：仅当用户运行时手动拖入未预分析的新歌/新 `.lrc` 时，才退回浏览器端 `AudioContext.decodeAudioData()` + 双频段带通包络 CDF 动态估算。

---

### 阶段 2：美术概念设计与高清素材准备（按歌曲动态定制）

> [!IMPORTANT]
> **画风、场景意象与素材来源都不是固定的！** 不要把任何一首歌的视觉模板（如「新海诚风 + 天台/电车」）硬套到其他歌上。若用户已提供现成插画/摄影素材，可直接跳过生图进入焦点标注；需要 AI 生图时，必须按以下 4 步从歌曲本身推导视觉方案。

#### 2.1 通用四步美术策划法
1. **提取歌曲意象词**：通读歌词与听感，提炼出该曲独有的 **时间（黎明/黄昏/午夜）**、**天气（晴空/骤雨/飞雪/雾）**、**空间（室内/街道/海边/古阁/舞台）** 与 **核心道具/意象（耳机/书信/剑/老唱片/牵手等）**。
2. **锁定全片唯一「画风锚点（Style Anchor）」**：结合用户偏好与曲风，确定一套贯穿全片的统一画风描述与色调语言，**所有生成图片的 Prompt 必须共享同一段 Style Anchor**，防止切镜时出现画风割裂。
3. **规划情绪视觉弧线（灵活 4–10 张 16:9 高清图）**：
   - 覆盖 `静谧开场` → `主歌叙事` → `细节/道具特写` → `情绪转折/冲突` → `高潮大场景爆发` → `尾声呼应`。
   - 通用防穿帮负向约束：`NO text, NO watermark, NO subtitles, NO UI frames, 16:9 widescreen composition`。
4. **看图复核并标注构图焦点 `foci`（跨风格通用核心技巧）**：
   - 每张图落盘到 `assets/` 后，Agent 应以低分辨率快速 inspect 实际构图，为每张图记录 4 个归一化焦点坐标 `foci: [[fx, fy], ...]`（全景中心、主体特写、天空/留白区、次要细节），让 1 张高质量原图能切出多种景别与动态推拉：
     ```js
     export const ART = {
       sceneA: { src: './assets/scene-01.jpg', foci: [[0.50, 0.50], [0.52, 0.58], [0.66, 0.34], [0.28, 0.30]] },
       // ...
     };
     ```

#### 2.2 常见曲风美术方向参考（按需替换或由用户指定）

| 曲风 / 主题 | 可选画风锚点（Style Anchor） | 典型意象与景别设计 |
| :--- | :--- | :--- |
| **日系青春 / 动画曲** | 剧场版动画光影（通透云海、逆光剪影、细腻手绘背景） | 琴房、教室、黄昏铁道、天台、雨窗电车、星河花火 |
| **国风 / 古风 / 戏腔** | 新国风工笔重彩 / 写意水墨淡彩（宣纸肌理、留白意境） | 烟雨江南、飞檐月夜、竹林红绸、孤舟灯火、折扇特写 |
| **摇滚 / 暗黑 / 说唱** | 高反差美漫厚涂 / 电影冷峻胶片摄影 / 先锋波普拼贴 | 逆光剪影、破碎镜面、霓虹雨巷、聚光灯舞台、粗粝质感 |
| **民谣 / 抒情 / 港风** | 35mm 复古电影胶片（暖色光晕、自然景深 Bokeh） | 傍晚海堤、老式咖啡馆、暖黄路灯、翻飞书页、背影特写 |
| **童话 / 治愈 / 轻音乐** | 水彩手绘绘本 / 吉卜力温暖厚涂（柔和笔触） | 森林光斑、花海风车、漂浮云岛、星空草地 |
| **纯电子 / 实验音乐** | 极简超现实建筑 / 流体光影艺术 / 抽象几何雕塑 | 镜面荒漠、光柱大厅、极光折射空间、失重漂浮体 |

---

### 阶段 3：导演分镜表与字幕编排（`js/timeline.js`）

> [!IMPORTANT]
> **通用的是「分镜表数据结构（Schema）与生成方法论」，绝不是照搬《空耳》的固定时间点或 J-Pop/Drop 节奏！** 不同曲风、BPM 与情绪曲线的歌曲，必须先分析歌曲自身的结构与能量曲线，再按对应曲风策略生成专属分镜表。

#### 3.1 通用数据结构 Schema（跨歌曲不变）
1. **章节表 `SCENES`**：按歌曲真实段落划分，每段定义 `{ id, code, name, start, end, intensity, beatPunch, palette }`。
2. **分镜表 `SHOTS`**：每个镜头统一采用 `{ t, art, focus, z0, z1, rot, flip, trans, splitArts? }`，所有 `t` 锁定在该曲的 `BPM / T0` 拍点网格上。
3. **关键字与双语字幕**：`KEYWORD_RULES`（按情感与重音分级）+ 翻译字典（如外语歌的 `CN_TRANSLATIONS`）。

#### 3.2 如何为任意新歌动态编排分镜（先测结构，再选策略）
在写 `timeline.js` 之前，先用 `librosa` 计算整曲的 **短时能量曲线（RMS）与段落边界（Novelty / Self-Similarity）**，识别出该曲真实的静谧段、爬升段、高潮段、纯器乐段，再对照下表选择适配该曲风的导演语言：

| 曲风 / BPM 区间 | 单镜时长与切镜频率 | 推荐转场组合 | `beatPunch` 与动效 | 艺术字与字体策略 |
| :--- | :--- | :--- | :--- | :--- |
| **抒情慢歌 / 钢琴民谣 / R&B**（60–95 BPM） | 长镜头 **6–12 秒**（每 4–8 小节切镜） | `crossfade`、`iris_open` 为主，禁用高频甩镜与漫画三分格 | `beatPunch: 0.0–0.15`；光尘、柔光晕染、极慢焦点推拉 | 明朝/宋体柔和淡入，竖排与底部电影字幕为主，禁用 `slam` 砸落 |
| **J-Pop / 动画 OP / Future Bass**（125–155 BPM，如《空耳》） | 静谧段 3–5 秒；副歌/Drop **按 4 拍（1 小节）或 2 拍**卡点切镜 | 全套 7 种转场混搭，高潮穿插 `split_panels` 漫画三分格 | 静谧段 `0.0`，副歌 `0.55`，Drop `0.85–0.90` + 刀锋光带与星芒 | 7 大舞台轮换 + 关键字 1.38x 渐变/反色突出 |
| **摇滚 / 燃系 / 说唱 Rap**（快语速、强鼓点） | 强拍高频硬切（每 2 拍或每押韵句切换） | `diagonal_wipe`、`whip_left/right`、`zoom_warp`、干脆硬切 | 随底鼓/军鼓强拍 `beatPunch: 0.6–0.9`，减少花瓣改用光针爆破 | 粗黑体/斜体，`slam` + `slide-rush` 为主，**押韵词/重音词强制 `.kw-box` 反色炸屏** |
| **纯器乐 / EDM / Lo-Fi**（无歌词或极少人声） | 严格跟随 RMS 能量曲线：Breakdown 长镜、Build-up 加速、Drop 卡 2/4 拍 | Drop 用 `zoom_warp` + `split_panels`，Breakdown 用 `crossfade` | 强化底部频谱丝带高度与焦点蒙太奇，Build-up 逐步抬升 `intensity` | 仅在段落切换时显示极简英文/章节视觉卡片，画面 90% 交给美术与运镜 |
| **国风 / 古风 / 戏腔**（70–120 BPM） | 中长镜头 **4–8 秒**，随戏腔/副歌转折切镜 | `crossfade`、`iris_open`、`diagonal_wipe`（柔化边缘） | 柔和流光、飞花/萤火/金箔粒子，禁用强烈 `beatPunch` | 中文书法/宋体/思源宋体为主，多用**竖排大字 + 超大单字水印** |

> **实操原则**：Agent 拿到新歌后，先听/分析前 30 秒与能量峰值，明确归类到上表对应策略（或混合策略），再根据该歌真实的 `BPM`、`T0` 与段落时间点生成专属 `SCENES` 和 `SHOTS`，切忌硬套《空耳》的 13 段结构和 145 BPM 数值。

---

### 阶段 4：画面效果与动态文字系统详解

#### A. 镜头运动与 7 大确定性转场（`js/visualizer.js`）

| 效果名称 | 实现机制 | 适用段落 |
| :--- | :--- | :--- |
| **精准焦点推拉运镜** | 按 `easeOutCubic(progress)` 在 `z0 → z1` 间大幅推拉（如 `1.06 → 1.38`），焦点偏移自动按 `(dw*z - w)*0.48` 钳制，**永不露黑边** | 全曲所有单镜 |
| **拍点阻尼推镜 (`beatKick`)** | `Math.exp(-beatFrac * 7.5) * 0.068 * beatPunch`，严格锁死在 `BPM` 每一拍瞬间弹起并指数衰减，零随机抖动 | Chorus / Drop |
| **`diagonal_wipe` 斜切刀锋** | 45° 斜边多边形裁剪（`clip()`）快速划过全屏，伴随高光刀锋光带 | Verse / Chorus / Drop |
| **`whip_left` / `whip_right` 极速甩镜** | 旧画面沿 X 轴甩出 `-w * p`，新画面从 `w * (1-p)` 甩入，强动感 | Pre-Chorus / Drop |
| **`shutter_blinds` 百叶窗快门** | 画面水平等分为 6 条矩形裁剪带同步展开 | Verse 2 / Bridge / Drop |
| **`iris_open` 光圈绽放** | 从屏幕中心向外扩张的圆形裁剪蒙版 | Intro / Interlude / Climax |
| **`zoom_warp` 极速推进** | 新镜叠加 `(1 - transP) * 0.36` 额外推镜冲量并迅速回弹锁定 | 爆点句（如「再生」/ Drop 开场） |
| **`split_panels` 漫画斜向三分格** | 3 个带 11% 斜切倾角与白色发光边框的平行四边形裁剪区，同时展示 3 张不同插画的动态特写 | Chorus 高潮 / Drop 蒙太奇 |
| **`crossfade` 柔光叠化** | 纯净透明度过渡（持续 1.4 拍） | Intro / Verse 2 / Outro |

#### B. 克制的前景特效与背景板频谱
- **切镜刀锋光带（Slash Lines）**：切镜瞬间斜向划过的半透明发光切线，0.3 秒内淡出。
- **卡点星芒爆破（Bursts）**：高潮切镜与 Drop 每 2 拍从中心放射的菱形/光针/圆点粒子，指数减速消散。
- **翻滚樱花/光羽粒子（Petals）**：贝塞尔花瓣路径随音乐能量改变飘落速度。
- **底部流光频谱丝带（Horizon Wave）**：72 点镜像二次贝塞尔平滑曲线 + 两端 `sin(πx)` 归零包络，半透明叠加在电影黑边上方，作为低调优雅的音乐可视化背景板。

#### C. 全屏动态艺术字舞台与跨语种字体适配（`styles.css` + `js/main.js`）
- **跨语种字体与逐字/逐词拆分规范（严防字体错位与英文拆散）**：

| 歌曲语种 | 主艺术字字体栈 | 逐字/逐词粒度与 DP 音拍权重 | 底部固定字幕条处理 |
| :--- | :--- | :--- | :--- |
| **日文歌** | `'Shippori Mincho', 'Hiragino Mincho ProN', 'Yu Mincho', 'Noto Serif SC', serif` | **逐字**：假名 1 拍、汉字 1–3 拍、小假名/标点 0 拍 | 开启底部 `--font-cn` 简体中文翻译（`lang="zh-CN"`） |
| **中文歌** | `'Noto Serif SC', 'Songti SC', 'KaiTi', 'Noto Sans SC', serif` | **逐字**：每汉字 1 拍、标点 0 拍 | 不重复显示中文；可显示英文诗意副标或关闭底部条 |
| **英文歌** | `'Playfair Display', 'Cormorant Garamond', 'Montserrat', serif` | **必须按词（Word）或音节拆分，严禁按单个字母拆散乱飞**；按音节数赋权 | 开启底部 `--font-cn` 简体中文翻译（`lang="zh-CN"`） |
| **韩文歌** | `'Noto Serif KR', 'Noto Sans KR', 'Malgun Gothic', serif` | **逐音节块（Hangul Block）**：每块 1 拍、空格/标点 0 拍 | 开启底部 `--font-cn` 简体中文翻译（`lang="zh-CN"`） |

- **实战验证的视觉安全数值区间（防参数失控）**：
  - 压片暗化层透明度：`rgba(6, 9, 22, 0.24 ~ 0.42)`（低于 `0.20` 白色艺术字会糊在亮云里，高于 `0.55` 会毁掉插画通透度）。
  - 单镜缩放范围：`z0 / z1 ∈ [1.04, 1.44]`（低于 `1.02` 像静态图，高于 `1.55` 放大过度发虚）。
  - 转场持续时间：`BEAT * 0.75 ~ BEAT * 1.4`（约 `0.28s–0.58s`，太短像闪帧，太长拖泥带水）。
  - 拍点推镜峰值：`beatKick ≤ 0.07`（超过 `0.12` 容易晕镜头）。
  - 底部中文字幕安全区：字号 `clamp(16px, 1.65vw, 24px)`，固定在 `bottom: 1.4vh` 电影黑边内，与屏幕中央主艺术字完全物理隔离。

- **7 大全屏舞台构图轮换**：
  1. `layout-impact-full`：超巨型居中霸屏字 + 上下流光装饰细线。
  2. `layout-mega-center`：居中大字 + 装饰细线。
  3. `layout-diag-slash` / `layout-diag-slash-rev`：±7° 倾斜舞台 + 贯穿全屏的半透明深色高光边底条。
  4. `layout-split-giant`：巨型错位空心描边残影底层字（`#lyric-echo`）与实心主字强烈视觉对撞。
  5. `layout-vertical-mega-r` / `layout-vertical-mega-l`：撑满 76% 屏高的日系海报级竖排大字（`writing-mode: vertical-rl`）。
- **层次增强**：
  - **背景超大明朝单字水印（`#lyric-ghost`）**：220–480px 极淡描边水印单字，营造海报纵深感。
  - **关键字 1.38x 艺术突出**：命中词典的词自动放大并套用白底反色块（`.kw-box`）或暖金/樱粉/澄蓝金属渐变光晕，光晕强度由 CSS 变量 `--audio-glow` 实时随音乐呼吸。
  - **4 种逐字动效**：`anim-slam`（缩放砸落）、`anim-slide-rush`（斜切急刹）、`anim-explode`（中心绽放）、`anim-drop-cascade`（瀑布砸落）。播放循环每帧比对 `currentTime >= charTimes[i] - 0.02` 精准增删 `.active`。

---

### 阶段 5：本地预览服务（`serve.mjs`）

- 必须使用零依赖本地 HTTP 服务（如 `node serve.mjs`）预览，严禁直接双击 `file://` 打开：
  1. `decodeURIComponent(urlPath)` 正确处理中文/日文文件名。
  2. 完整实现 **HTTP `Range`（`206 Partial Content` + `Accept-Ranges: bytes`）**，否则浏览器无法拖动 `<audio>` 进度条。
  3. 正确设置 `.jpg`、`.mp3`、`.lrc`、`.js` MIME 类型并防止目录穿越。

---

### 阶段 6：确定性 16:9 逐帧导出与 H.264 2-Pass 压制（`export-video.mjs`）

无需安装 Playwright/Puppeteer，直接利用 **Node 24 原生 `WebSocket` + Headless Edge/Chrome CDP + FFmpeg**：

1. **页面导出模式（`?export=1`）**：
   - 自动加 `body.export-mode` 隐藏所有 HUD、开场/尾帧浮层，保留纯享 16:9 宽银幕画面 + 底部中文字幕。
   - 暴露 `window.__pvReady()`：等待全部插画 `img.onload` + `document.fonts.ready` + 离线音频包络解析完成。
   - 暴露 `window.__renderAt(t, dt)`：同步推进 Canvas 渲染与歌词 DOM，**最关键一步——遍历每个激活字符的 `node.getAnimations()`，执行 `a.pause(); a.currentTime = (t - startT) * 1000`，将 CSS 关键帧动画 100% 锁死在虚拟视频帧时间轴上！**
2. **逐帧管道录制母带**：
   - 启动 Headless Edge（`--headless=new --remote-debugging-port=9225 --window-size=1920,1080 --force-device-scale-factor=1 --mute-audio`）。
   - 循环 `f = 0 .. Math.ceil(duration * FPS) - 1`，每帧调用 `window.__renderAt(f / FPS, 1 / FPS)` → `Page.captureScreenshot({ format: 'jpeg', quality: 90, optimizeForSpeed: true })` → 实时写入 FFmpeg `image2pipe` 生成高画质临时母带 `_temp_master.mkv`（`-loglevel error -c:v libx264 -preset ultrafast -crf 14`）。
3. **H.264 2-Pass（二压）精确控体积 ≤ 50MB**：
   - 码率计算公式（以目标 `46.5 MB`、音频 `192 kbps` 为例）：
     $$\text{videoBitrateK} = \left\lfloor \frac{46.5 \times 8 \times 1024}{\text{duration}} - 192 \right\rfloor$$
   - Pass 1 统计码率分布（输出到 `NUL`），Pass 2 合并原始音频轨（`-c:a aac -b:a 192k -movflags +faststart -shortest`）输出最终 MP4。
   - **可选 GPU 硬件加速提速方案**（当歌曲较长或需高频迭代导出时）：
     - 先用 `ffmpeg -hide_banner -encoders | Select-String 'h264_nvenc|h264_amf|h264_qsv'` 探测可用硬件编码器。
     - **NVIDIA GPU**：将 `-c:v libx264` 替换为 `-c:v h264_nvenc -rc vbr -multipass fullres -b:v <rate>k -maxrate <1.45*rate>k -preset p5`（硬件内置 fullres 二次分析，速度可提升 5–10 倍）。
     - **AMD / Intel GPU**：分别替换为 `h264_amf` / `h264_qsv` 并保留目标码率与 `maxrate` 约束。
     - 浏览器端保留 GPU 渲染（不要加 `--disable-gpu`），截图开启 `optimizeForSpeed: true`。
4. **验收命令**：
   ```powershell
   ffprobe -v error -show_entries format=duration,size,bit_rate:stream=codec_name,width,height,r_frame_rate,pix_fmt,sample_rate,channels -of default=noprint_wrappers=1 "output.mp4"
   ```
   确认：`h264`、`1920×1080`、`30/1`、`aac 44100Hz 2ch`、时长与原曲一致、体积 `≤ 50 MB`。

---

## 3. 实战踩坑与避坑记录（血泪经验）

| # | 踩坑现象 | 根本原因 | 正确解法 |
| :-: | :--- | :--- | :--- |
| 1 | 画面像普通音频播放器、单调乏味 | 屏幕中心一直放圆环频谱+底部柱状均衡器 | 频谱降级为底部柔和丝带，主角交给 6–9 张剧场版插画剪辑与全屏动态艺术字 |
| 2 | 非高潮段画面瞎抖、像帕金森颤抖 | 静谧段也开了 `shockwave`，且每帧用 `Math.random()` 随机偏移 | 改为确定性拍点阻尼推镜 `beatKick`，非高潮段 `beatPunch = 0` |
| 3 | 换成插画后像在玩 Galgame | 图片只做 `1.02→1.10` 缓慢缩放，缺乏切镜和构图变化 | 标注每张图 4 个焦点，结合大幅推拉、旋转镜像、漫画三分格与 7 大强转场 |
| 4 | 06 段（Drop）乱闪、视觉杂乱不爽 | 塞了背景黄色弹幕墙、边缘闪动白线，且在 Drop 用了全屏反色 `invert_flash` | 彻底删除弹幕墙、边缘白线与 `invert_flash`；Drop 严格按 `BPM` 4 拍干脆硬切 + 刀锋光带 |
| 5 | 逐字歌词和演唱节奏对不上 | 靠模型听歌估算、写死 `i * 24ms` 延迟，或只在混音上做简单 FFT（伴奏掩盖人声） | 用 **Demucs (`htdemucs`)** 剥离纯净人声干声 `vocals.wav`，再以 `librosa` 拍点网格 + 音拍（Mora）DP 对齐生成精确逐字时间戳 |
| 6 | 底部中文字幕字体怪异、笔画错位 | 中文字幕复用了日文优先字体栈（`Yu Gothic UI` 排在前面） | 独立声明 `--font-cn` 优先简体中文字体（`Noto Serif SC` / `Noto Sans SC` / `Microsoft YaHei UI`）并加 `lang="zh-CN"` |
| 7 | 生图并发 503 且文件没落到工作区 | 6 路并发触发模型限流；生图工具默认存 `.jpg` 到 artifact 目录 | 遇到 503 降并发重试或复用已有高清图；由主控显式拷贝到 `assets/` 并核对 `.jpg` 后缀 |
| 8 | 离线导出卡死或文字动画与画面不同步 | FFmpeg 未设 `-loglevel error` 导致 stderr 缓冲区压力；CSS `@keyframes` 按真实墙钟时间跑而非虚拟帧时间 | FFmpeg 加 `-loglevel error`；截图开 `optimizeForSpeed: true`；导出模式用 `el.getAnimations()` 强制 `pause()` 并设置 `currentTime` |
| 9 | 双击 `index.html` 没频谱、拖不了进度条 | `file://` 协议触发 Web Audio CORS 静音且不支持 HTTP Range | 提供零依赖 `serve.mjs` 支持 `Range 206` 与中文/日文路径解码，同时代码保留 `file://` 兜底提示 |

---

## 4. 通用项目目录模板与交付验收清单

### 标准目录结构
```text
project/
├── index.html                   # 宽银幕画布、全屏艺术字舞台、底部中文字幕条、自动隐藏 HUD
├── styles.css                   # 7 大动态字舞台、4 种逐字动效、独立中日双字体栈、导出纯享样式
├── serve.mjs                    # 零依赖本地静态服务器（中文/日文解码 + Range 206）
├── export-video.mjs             # 零依赖 Headless Edge CDP 逐帧渲染 + FFmpeg H.264 2-Pass 压制
├── assets/
│   └── scene-01..09.jpg         # 6–9 张画风统一的 16:9 剧场版高清插画
├── js/
│   ├── analysis.js              # 离线物理分析产物（BPM, T0, LYRIC_TIMING, VOCAL_ENV_25）
│   ├── audio-engine.js          # 实时 Web Audio FFT + 离线导出 getMetricsAt(t) + 自定义文件 CDF 对齐
│   ├── timeline.js              # 插画焦点 ART、章节 SCENES、BPM 分镜表 SHOTS、关键字词典与中译
│   ├── visualizer.js            # 确定性时间纯函数 Canvas 2D 导演渲染引擎
│   └── main.js                  # 实时播放循环、毫秒级逐字同步、?export=1 逐帧接口
└── <歌名> PV.mp4                 # 最终 1920x1080 16:9 ≤50MB H.264 2-Pass 成片
```

### Agent 交付前必检清单（Checklist）
- [ ] 所有 `.js` / `.mjs` 模块通过 `node --check` 零语法错误。
- [ ] `analysis.js` 中 `LYRIC_TIMING` 每一句 `c.length === text.length`（零逐字失配）。
- [ ] 全部插画经 `serve.mjs` 验证返回 `HTTP 200`，音频支持 `Range` 返回 `HTTP 206`。
- [ ] 静谧段 `beatPunch === 0`，Drop 段无 `invert_flash` 乱闪，画面干净无杂音元素。
- [ ] 底部中文字幕使用纯正简体中文字体且 `lang="zh-CN"`。
- [ ] 导出的 MP4 经 `ffprobe` 校验：`1920x1080`（16:9）、`h264`、`aac`、时长匹配原曲、体积 `≤ 50 MB`，临时缓存已清理。
