(() => {
  'use strict';

  // =========================================================================
  // DOOM — CONTINUOUS NON-SCROLLABLE GREEN / PURE-WHITE CHARCOAL EXPERIENCE
  // - Act 1 (111 frames @ 12 FPS) dead-centered across every shot on mobile & desktop
  // - Continuous looping with Charcoal Play/Pause + Tap-to-Pause
  // - Charcoal Switch (Green #0E3803 <-> Pure White #FFFFFF) + Charcoal Speaker
  // - Hand-Sketched Charcoal Countdown to Dec 17, 2027 (days / hh / mm / ss)
  // =========================================================================

  const FPS = 12;
  const PASS_FRAMES = 111;
  const GREEN_BG = '#0e3803';
  const WHITE_BG = '#ffffff';
  const TARGET_DATE = new Date(2027, 11, 17, 0, 0, 0, 0);

  // Measured per-shot visual centers inside 1028x718 so Doom ALWAYS sits dead-center on every screen!
  function getShotMetrics(frameIdx) {
    if (frameIdx <= 15) {
      // Shot 1: Full-body standing up
      return { cx: 503, cy: 384, minY: 197, bottomCropped: false, desktopBoost: 1.06, mobileBoost: 1.56 };
    }
    if (frameIdx <= 33) {
      // Shot 2: Distant levitating silhouette
      return { cx: 513, cy: 423, minY: 358, bottomCropped: false, desktopBoost: 1.12, mobileBoost: 1.82 };
    }
    if (frameIdx <= 59) {
      // Shot 3: Iconic close-up bust (bottom cropped at y=717)
      return { cx: 522, cy: 453, minY: 152, bottomCropped: true, desktopBoost: 1.06, mobileBoost: 1.24 };
    }
    if (frameIdx <= 89) {
      // Shot 4: Back-view cloak spreading arms
      return { cx: 536, cy: 426, minY: 284, bottomCropped: false, desktopBoost: 1.08, mobileBoost: 1.62 };
    }
    // Shot 5 (90..110): Low-angle front arms wide (bottom cropped at y=717)
    return { cx: 529, cy: 505, minY: 293, bottomCropped: true, desktopBoost: 1.06, mobileBoost: 1.06 };
  }

  // DOM Elements
  const doomCanvas = document.getElementById('doomCanvas');
  const doomCtx = doomCanvas.getContext('2d', { alpha: false });
  const timerCanvas = document.getElementById('timerCanvas');
  const timerCtx = timerCanvas.getContext('2d');
  const switchCanvas = document.getElementById('switchCanvas');
  const switchCtx = switchCanvas.getContext('2d');
  const speakerCanvas = document.getElementById('speakerCanvas');
  const speakerCtx = speakerCanvas.getContext('2d');
  const themeSwitch = document.getElementById('themeSwitch');
  const audioToggle = document.getElementById('audioToggle');
  const faviconLink = document.getElementById('favicon');

  // =========================================================================
  // PRELOAD ALL 222 ACT 1 FRAMES (111 GREEN + 111 PURE WHITE)
  // =========================================================================

  const greenFrames = new Array(PASS_FRAMES);
  const whiteFrames = new Array(PASS_FRAMES);

  function loadImg(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function preloadFrames() {
    for (let i = 0; i < PASS_FRAMES; i++) {
      const idx = String(i).padStart(3, '0');
      loadImg(`assets/frames/green/frame_${idx}.webp`).then((img) => {
        greenFrames[i] = img;
        if (i === 0) renderDoomFrame(true);
      });
      loadImg(`assets/frames/white/frame_${idx}.webp`).then((img) => {
        whiteFrames[i] = img;
      });
    }
  }

  // =========================================================================
  // SHARED HAND-SKETCHED CHARCOAL BRUSH ENGINE
  // =========================================================================

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function getCharcoalPalette(isWhiteTheme) {
    return isWhiteTheme
      ? { core: '#0d0d0d', mid: '#262626', dust: '#464646', paper: '#ffffff' }
      : { core: '#f0f0f0', mid: '#c6c6c6', dust: '#8e8e8e', paper: '#0e3803' };
  }

  function strokeCharcoalPoints(ctx, rawPts, baseW, palette, rng, opts = {}) {
    const passes = opts.passes ?? 5;
    const jitter = opts.jitter ?? 1.65;
    const stipple = opts.stipple ?? 1.05;
    const smooth = opts.smooth ?? true;
    const alphaScale = opts.alpha ?? 1.0;

    let pxPts = rawPts;
    if (smooth && rawPts.length > 2) {
      pxPts = [rawPts[0]];
      for (let i = 1; i < rawPts.length - 1; i++) {
        const [xPrev, yPrev] = i === 1 ? rawPts[0] : [
          (rawPts[i - 1][0] + rawPts[i][0]) * 0.5,
          (rawPts[i - 1][1] + rawPts[i][1]) * 0.5,
        ];
        const [cx, cy] = rawPts[i];
        const [xNext, yNext] = i === rawPts.length - 2 ? rawPts[rawPts.length - 1] : [
          (rawPts[i][0] + rawPts[i + 1][0]) * 0.5,
          (rawPts[i][1] + rawPts[i + 1][1]) * 0.5,
        ];
        for (let s = 1; s <= 4; s++) {
          const t = s / 4;
          const u = 1 - t;
          pxPts.push([
            u * u * xPrev + 2 * u * t * cx + t * t * xNext,
            u * u * yPrev + 2 * u * t * cy + t * t * yNext,
          ]);
        }
      }
    }

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let p = 0; p < passes; p++) {
      ctx.beginPath();
      if (p === 0) {
        ctx.strokeStyle = palette.dust;
        ctx.globalAlpha = 0.24 * alphaScale;
        ctx.lineWidth = Math.max(1.1, baseW * 1.48);
      } else if (p === 1) {
        ctx.strokeStyle = palette.core;
        ctx.globalAlpha = 0.92 * alphaScale;
        ctx.lineWidth = Math.max(0.85, baseW * 0.88);
      } else {
        ctx.strokeStyle = p % 2 === 0 ? palette.mid : palette.dust;
        ctx.globalAlpha = (0.26 + rng() * 0.34) * alphaScale;
        ctx.lineWidth = Math.max(0.6, baseW * (0.28 + rng() * 0.56));
      }

      for (let i = 0; i < pxPts.length; i++) {
        const [bx, by] = pxPts[i];
        const jScale = p === 1 ? 0.55 : 1.35;
        const x = bx + (rng() - 0.5) * jitter * jScale;
        const y = by + (rng() - 0.5) * jitter * jScale;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    ctx.fillStyle = palette.dust;
    for (let i = 0; i < pxPts.length - 1; i++) {
      const [ax, ay] = pxPts[i];
      const [bx, by] = pxPts[i + 1];
      const segLen = Math.hypot(bx - ax, by - ay);
      const grains = Math.max(1, Math.floor(segLen * stipple));
      for (let g = 0; g < grains; g++) {
        const t = rng();
        const spread = baseW * (0.55 + rng() * 0.85);
        const gx = ax + (bx - ax) * t + (rng() - 0.5) * spread * 2;
        const gy = ay + (by - ay) * t + (rng() - 0.5) * spread * 2;
        const gs = 0.65 + rng() * 1.15;
        ctx.globalAlpha = (0.14 + rng() * 0.42) * alphaScale;
        ctx.fillRect(gx, gy, gs, gs);
      }
    }
    ctx.globalAlpha = 1;
  }

  function arcPoints(cx, cy, rx, ry, a0, a1, steps = 14) {
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const a = a0 + ((a1 - a0) * i) / steps;
      pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
    }
    return pts;
  }

  function pillPoints(x, y, w, h) {
    const r = h * 0.5;
    const leftCx = x + r;
    const rightCx = x + w - r;
    const cy = y + r;
    return [
      ...arcPoints(rightCx, cy, r, r, -Math.PI * 0.5, Math.PI * 0.5, 10),
      ...arcPoints(leftCx, cy, r, r, Math.PI * 0.5, Math.PI * 1.5, 10),
      [rightCx, y],
    ];
  }

  // =========================================================================
  // 1. CHARCOAL COUNTDOWN TIMER (DEC 17, 2027)
  // =========================================================================

  const GLYPHS = {
    '0': [
      [[0.52, 0.04], [0.22, 0.14], [0.12, 0.46], [0.16, 0.84], [0.46, 0.96], [0.78, 0.85], [0.87, 0.48], [0.78, 0.13], [0.48, 0.05]],
      [[0.26, 0.78], [0.73, 0.22]],
    ],
    '1': [
      [[0.26, 0.24], [0.54, 0.05], [0.50, 0.94]],
      [[0.24, 0.95], [0.78, 0.93]],
    ],
    '2': [
      [[0.18, 0.26], [0.34, 0.08], [0.64, 0.06], [0.82, 0.22], [0.76, 0.45], [0.44, 0.70], [0.15, 0.94], [0.86, 0.92]],
    ],
    '3': [
      [[0.20, 0.14], [0.52, 0.05], [0.79, 0.18], [0.72, 0.40], [0.44, 0.48]],
      [[0.48, 0.48], [0.79, 0.58], [0.82, 0.82], [0.56, 0.96], [0.20, 0.88]],
    ],
    '4': [
      [[0.66, 0.06], [0.14, 0.64]],
      [[0.14, 0.64], [0.88, 0.62]],
      [[0.66, 0.06], [0.64, 0.95]],
    ],
    '5': [
      [[0.80, 0.08], [0.24, 0.09], [0.20, 0.46], [0.54, 0.42], [0.80, 0.56], [0.78, 0.84], [0.50, 0.96], [0.18, 0.87]],
    ],
    '6': [
      [[0.74, 0.10], [0.44, 0.08], [0.20, 0.34], [0.16, 0.74], [0.38, 0.95], [0.74, 0.88], [0.82, 0.62], [0.58, 0.48], [0.22, 0.56]],
    ],
    '7': [
      [[0.15, 0.11], [0.85, 0.08], [0.48, 0.55], [0.34, 0.95]],
      [[0.36, 0.52], [0.68, 0.50]],
    ],
    '8': [
      [[0.48, 0.47], [0.22, 0.36], [0.24, 0.13], [0.52, 0.05], [0.78, 0.16], [0.74, 0.38], [0.48, 0.47]],
      [[0.48, 0.47], [0.18, 0.64], [0.20, 0.88], [0.50, 0.96], [0.80, 0.85], [0.78, 0.60], [0.48, 0.47]],
    ],
    '9': [
      [[0.78, 0.42], [0.52, 0.52], [0.22, 0.42], [0.20, 0.16], [0.48, 0.05], [0.78, 0.16], [0.80, 0.56], [0.64, 0.86], [0.30, 0.95]],
    ],
    '/': [
      [[0.76, 0.08], [0.24, 0.94]],
    ],
    'D': [
      [[0.22, 0.08], [0.20, 0.92]],
      [[0.20, 0.10], [0.64, 0.16], [0.82, 0.48], [0.66, 0.86], [0.20, 0.92]],
    ],
    'A': [
      [[0.16, 0.94], [0.50, 0.08]],
      [[0.50, 0.08], [0.84, 0.94]],
      [[0.26, 0.64], [0.74, 0.62]],
    ],
    'Y': [
      [[0.18, 0.10], [0.50, 0.52]],
      [[0.82, 0.10], [0.50, 0.52]],
      [[0.50, 0.52], [0.48, 0.94]],
    ],
    'S': [
      [[0.78, 0.18], [0.48, 0.06], [0.22, 0.22], [0.32, 0.46], [0.72, 0.58], [0.78, 0.82], [0.48, 0.95], [0.18, 0.84]],
    ],
    'H': [
      [[0.20, 0.08], [0.18, 0.93]],
      [[0.80, 0.08], [0.78, 0.93]],
      [[0.20, 0.50], [0.80, 0.48]],
    ],
    'R': [
      [[0.20, 0.08], [0.18, 0.93]],
      [[0.20, 0.10], [0.68, 0.12], [0.76, 0.34], [0.56, 0.52], [0.20, 0.52]],
      [[0.48, 0.52], [0.80, 0.93]],
    ],
    'M': [
      [[0.14, 0.94], [0.18, 0.09]],
      [[0.18, 0.09], [0.50, 0.58]],
      [[0.50, 0.58], [0.80, 0.09]],
      [[0.80, 0.09], [0.84, 0.94]],
    ],
    'I': [
      [[0.50, 0.09], [0.48, 0.93]],
    ],
    'N': [
      [[0.20, 0.93], [0.20, 0.09]],
      [[0.20, 0.09], [0.78, 0.92]],
      [[0.78, 0.92], [0.80, 0.09]],
    ],
    'E': [
      [[0.22, 0.10], [0.20, 0.92]],
      [[0.22, 0.10], [0.78, 0.10]],
      [[0.22, 0.50], [0.66, 0.49]],
      [[0.20, 0.92], [0.80, 0.91]],
    ],
    'C': [
      [[0.78, 0.20], [0.48, 0.07], [0.20, 0.28], [0.18, 0.72], [0.46, 0.94], [0.78, 0.82]],
    ],
  };

  function drawCharcoalGlyph(ctx, ch, x0, y0, gw, gh, baseW, palette, rng, isLabel = false) {
    const strokes = GLYPHS[ch];
    if (!strokes) return;
    const italic = -0.10;
    for (const poly of strokes) {
      const rawPts = poly.map(([nx, ny]) => [
        x0 + (nx + (0.5 - ny) * italic) * gw,
        y0 + ny * gh,
      ]);
      strokeCharcoalPoints(ctx, rawPts, baseW, palette, rng, {
        passes: isLabel ? 3 : 6,
        jitter: isLabel ? 0.85 : 1.85,
        stipple: isLabel ? 0.42 : 1.25,
        smooth: true,
      });
    }
  }

  function drawCharcoalWord(ctx, word, centerX, y, gw, gh, gap, baseW, palette, rng) {
    const totalW = word.length * gw + Math.max(0, word.length - 1) * gap;
    let curX = centerX - totalW * 0.5;
    for (const ch of word) {
      drawCharcoalGlyph(ctx, ch, curX, y, gw, gh, baseW, palette, rng, true);
      curX += gw + gap;
    }
  }

  let lastTimerKey = '';
  let uiBoilTick = 0;

  function computeCountdown() {
    const diff = Math.max(0, TARGET_DATE.getTime() - Date.now());
    const totalSec = Math.floor(diff / 1000);
    return {
      d: String(Math.floor(totalSec / 86400)).padStart(3, '0'),
      h: String(Math.floor((totalSec % 86400) / 3600)).padStart(2, '0'),
      m: String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0'),
      s: String(totalSec % 60).padStart(2, '0'),
    };
  }

  function renderCharcoalTimer(isWhiteTheme, boilPhase, force = false) {
    const t = computeCountdown();
    const key = `${t.d}/${t.h}/${t.m}/${t.s}|${isWhiteTheme ? 'W' : 'G'}|${boilPhase}`;
    if (!force && key === lastTimerKey) return;
    lastTimerKey = key;

    const w = timerCanvas.width;
    const h = timerCanvas.height;
    timerCtx.clearRect(0, 0, w, h);

    const palette = getCharcoalPalette(isWhiteTheme);
    const rng = mulberry32(4217 + boilPhase * 997);

    const groups = [
      { text: t.d, label: 'DAYS' },
      { text: t.h, label: 'HRS' },
      { text: t.m, label: 'MIN' },
      { text: t.s, label: 'SEC' },
    ];

    const padX = w * 0.03;
    const digitH = h * 0.56;
    const digitY = h * 0.08;
    const labelH = h * 0.16;
    const labelY = digitY + digitH + h * 0.13;

    const totalDigitChars = groups.reduce((acc, g) => acc + g.text.length, 0);
    const usableW = w - padX * 2;
    const unitW = usableW / (totalDigitChars * 1.12 + 3 * 0.95);
    const digitW = unitW * 0.94;
    const digitGap = unitW * 0.16;
    const slashW = unitW * 0.62;
    const slashPad = unitW * 0.22;
    const strokeW = Math.max(1.5, digitH * 0.068);
    const labelW = Math.max(5, digitW * 0.34);
    const labelGap = labelW * 0.28;
    const labelStroke = Math.max(0.95, labelH * 0.095);

    strokeCharcoalPoints(
      timerCtx,
      [
        [padX + usableW * 0.02, h * 0.72],
        [padX + usableW * 0.35, h * 0.715],
        [padX + usableW * 0.68, h * 0.725],
        [padX + usableW * 0.98, h * 0.718],
      ],
      Math.max(0.8, strokeW * 0.34),
      { core: palette.dust, mid: palette.dust, dust: palette.dust },
      rng,
      { passes: 3, jitter: 0.9, stipple: 0.45, smooth: true }
    );

    let curX = padX;
    groups.forEach((g, gi) => {
      const gStartX = curX;
      for (let ci = 0; ci < g.text.length; ci++) {
        drawCharcoalGlyph(timerCtx, g.text[ci], curX, digitY, digitW, digitH, strokeW, palette, rng, false);
        curX += digitW + (ci < g.text.length - 1 ? digitGap : 0);
      }
      const gCenterX = (gStartX + curX) * 0.5;
      drawCharcoalWord(timerCtx, g.label, gCenterX, labelY, labelW, labelH, labelGap, labelStroke, palette, rng);

      if (gi < groups.length - 1) {
        curX += slashPad;
        drawCharcoalGlyph(timerCtx, '/', curX, digitY + digitH * 0.06, slashW, digitH * 0.88, strokeW * 0.78, palette, rng, false);
        curX += slashW + slashPad;
      }
    });
  }

  // =========================================================================
  // 2. CHARCOAL GREEN / WHITE SWITCH
  // =========================================================================

  let switchAnimPos = 0;

  function renderCharcoalSwitch(isWhiteTheme, boilPhase, pos = switchAnimPos) {
    const w = switchCanvas.width;
    const h = switchCanvas.height;
    if (!w || !h) return;
    switchCtx.clearRect(0, 0, w, h);

    const palette = getCharcoalPalette(isWhiteTheme);
    const rng = mulberry32(7103 + boilPhase * 613);

    const pad = h * 0.14;
    const pw = w - pad * 2;
    const ph = h - pad * 2;
    const baseW = Math.max(1.5, ph * 0.095);

    if (pos > 0.15) {
      switchCtx.save();
      switchCtx.beginPath();
      const r = ph * 0.5;
      switchCtx.roundRect(pad + 1, pad + 1, pw - 2, ph - 2, r);
      switchCtx.clip();

      const hatchStep = Math.max(5, ph * 0.24);
      for (let hx = pad - ph; hx < pad + pw + ph; hx += hatchStep) {
        strokeCharcoalPoints(
          switchCtx,
          [[hx, pad + ph], [hx + ph * 0.75, pad]],
          baseW * 0.55,
          palette,
          rng,
          { passes: 2, jitter: 0.9, stipple: 0.35, smooth: false, alpha: 0.38 * pos }
        );
      }
      switchCtx.restore();
    }

    const outline = pillPoints(pad, pad, pw, ph);
    strokeCharcoalPoints(switchCtx, outline, baseW, palette, rng, {
      passes: 5,
      jitter: 1.4,
      stipple: 1.1,
      smooth: false,
    });

    const thumbR = ph * 0.34;
    const leftX = pad + ph * 0.5;
    const rightX = pad + pw - ph * 0.5;
    const thumbX = leftX + (rightX - leftX) * pos;
    const thumbY = pad + ph * 0.5;

    switchCtx.save();
    switchCtx.beginPath();
    switchCtx.arc(thumbX, thumbY, thumbR, 0, Math.PI * 2);
    switchCtx.fillStyle = isWhiteTheme ? '#ffffff' : '#1b5f08';
    switchCtx.fill();

    if (!isWhiteTheme) {
      switchCtx.clip();
      for (let d = -thumbR; d <= thumbR; d += Math.max(4, thumbR * 0.48)) {
        strokeCharcoalPoints(
          switchCtx,
          [[thumbX - thumbR, thumbY + d + thumbR * 0.5], [thumbX + thumbR, thumbY + d - thumbR * 0.5]],
          baseW * 0.5,
          palette,
          rng,
          { passes: 2, jitter: 0.7, stipple: 0.3, smooth: false, alpha: 0.35 }
        );
      }
    }
    switchCtx.restore();

    const thumbRing = arcPoints(thumbX, thumbY, thumbR, thumbR, 0, Math.PI * 2.08, 16);
    strokeCharcoalPoints(switchCtx, thumbRing, baseW * 1.05, palette, rng, {
      passes: 5,
      jitter: 1.25,
      stipple: 1.05,
      smooth: false,
    });
  }

  // =========================================================================
  // 4. CHARCOAL SPEAKER (PLAYING WAVES & MUTED X)
  // =========================================================================

  function renderCharcoalSpeaker(isWhiteTheme, isPlaying, boilPhase) {
    const w = speakerCanvas.width;
    const h = speakerCanvas.height;
    if (!w || !h) return;
    speakerCtx.clearRect(0, 0, w, h);

    const palette = getCharcoalPalette(isWhiteTheme);
    const rng = mulberry32(8831 + boilPhase * 733);
    const baseW = Math.max(1.5, h * 0.058);

    const conePts = [
      [w * 0.14, h * 0.39],
      [w * 0.31, h * 0.38],
      [w * 0.54, h * 0.21],
      [w * 0.53, h * 0.79],
      [w * 0.30, h * 0.62],
      [w * 0.15, h * 0.61],
      [w * 0.14, h * 0.39],
    ];

    speakerCtx.save();
    speakerCtx.beginPath();
    speakerCtx.moveTo(conePts[0][0], conePts[0][1]);
    for (let i = 1; i < conePts.length; i++) speakerCtx.lineTo(conePts[i][0], conePts[i][1]);
    speakerCtx.closePath();
    speakerCtx.clip();
    const hStep = Math.max(4, h * 0.11);
    for (let hy = h * 0.15; hy <= h * 0.9; hy += hStep) {
      strokeCharcoalPoints(
        speakerCtx,
        [[w * 0.1, hy + h * 0.12], [w * 0.6, hy - h * 0.12]],
        baseW * 0.55,
        palette,
        rng,
        { passes: 2, jitter: 0.9, stipple: 0.35, smooth: false, alpha: isPlaying ? 0.52 : 0.28 }
      );
    }
    speakerCtx.restore();

    strokeCharcoalPoints(speakerCtx, conePts, baseW, palette, rng, {
      passes: 5,
      jitter: 1.35,
      stipple: 1.05,
      smooth: false,
      alpha: isPlaying ? 1.0 : 0.76,
    });

    if (isPlaying) {
      const pulse = 1 + (boilPhase === 1 ? 0.08 : (boilPhase === 2 ? -0.04 : 0));
      const wave1 = arcPoints(w * 0.55, h * 0.50, w * 0.14 * pulse, h * 0.18 * pulse, -0.78, 0.78, 10);
      const wave2 = arcPoints(w * 0.55, h * 0.50, w * 0.27 * pulse, h * 0.31 * pulse, -0.82, 0.82, 12);
      strokeCharcoalPoints(speakerCtx, wave1, baseW * 0.92, palette, rng, {
        passes: 5,
        jitter: 1.25,
        stipple: 1.0,
        smooth: true,
      });
      strokeCharcoalPoints(speakerCtx, wave2, baseW * 0.82, palette, rng, {
        passes: 4,
        jitter: 1.35,
        stipple: 0.95,
        smooth: true,
        alpha: boilPhase === 2 ? 0.68 : 0.92,
      });
    } else {
      strokeCharcoalPoints(
        speakerCtx,
        [[w * 0.66, h * 0.37], [w * 0.87, h * 0.63]],
        baseW * 0.95,
        palette,
        rng,
        { passes: 5, jitter: 1.3, stipple: 1.0, smooth: false }
      );
      strokeCharcoalPoints(
        speakerCtx,
        [[w * 0.87, h * 0.37], [w * 0.66, h * 0.63]],
        baseW * 0.95,
        palette,
        rng,
        { passes: 5, jitter: 1.3, stipple: 1.0, smooth: false }
      );
    }
  }

  function resizeCharcoalControls() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    for (const c of [timerCanvas, switchCanvas, speakerCanvas]) {
      const rect = c.getBoundingClientRect();
      const w = Math.max(28, Math.round(rect.width * dpr));
      const h = Math.max(24, Math.round(rect.height * dpr));
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
      }
    }
    lastTimerKey = '';
  }

  // =========================================================================
  // MF DOOM "ALL CAPS" AUTO-STARTING SEAMLESS AUDIO ENGINE
  // =========================================================================

  const audioEngine = {
    mode: 'webaudio',
    ctx: null,
    gainNode: null,
    introBuf: null,
    loopBuf: null,
    customBuf: null,
    useCustom: false,
    sources: [],
    playing: false,
    userMuted: false,
    initPromise: null,
    htmlIntro: null,
    htmlLoop: null,
    htmlCustom: null,

    init() {
      if (this.initPromise) return this.initPromise;
      this.initPromise = (async () => {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx && window.location.protocol !== 'file:') {
          try {
            this.ctx = new AudioCtx();
            this.gainNode = this.ctx.createGain();
            this.gainNode.connect(this.ctx.destination);
            this.mode = 'webaudio';

            const [introBuf, loopBuf] = await Promise.all([
              this.fetchDecode('assets/audio/all-caps-intro.wav').catch(() => null),
              this.fetchDecode('assets/audio/all-caps-loop.wav').catch(() => null),
            ]);
            this.introBuf = introBuf;
            this.loopBuf = loopBuf;

            // Only check local dev server custom-audio endpoint when running locally (avoids 404 on Vercel static hosting)
            const host = window.location.hostname;
            const isLocalHost = host === 'localhost' || host === '127.0.0.1' || /^(\d{1,3}\.){3}\d{1,3}$/.test(host);
            if (isLocalHost) {
              try {
                const res = await fetch('/api/custom-audio');
                if (res.ok) {
                  const data = await res.json();
                  if (data && data.url) {
                    const full = await this.fetchDecode(data.url);
                    if (full) {
                      this.customBuf = full;
                      this.useCustom = true;
                    }
                  }
                }
              } catch (_) {}
            }
            return;
          } catch (_) {}
        }

        this.mode = 'htmlaudio';
        this.htmlIntro = new Audio('assets/audio/all-caps-intro.wav');
        this.htmlLoop = new Audio('assets/audio/all-caps-loop.wav');
        this.htmlIntro.preload = 'auto';
        this.htmlLoop.preload = 'auto';
        this.htmlLoop.loop = true;
        this.htmlIntro.addEventListener('ended', () => {
          if (this.playing && !this.useCustom) {
            this.htmlLoop.currentTime = 0;
            this.htmlLoop.play().catch(() => {});
          }
        });
      })();
      return this.initPromise;
    },

    async fetchDecode(url) {
      const r = await fetch(url);
      if (!r.ok) return null;
      return await this.ctx.decodeAudioData(await r.arrayBuffer());
    },

    stopSources() {
      for (const s of this.sources) {
        try { s.stop(); s.disconnect(); } catch (_) {}
      }
      this.sources = [];
      if (this.htmlIntro) this.htmlIntro.pause();
      if (this.htmlLoop) this.htmlLoop.pause();
      if (this.htmlCustom) this.htmlCustom.pause();
    },

    async startPlayback(fromGesture = false) {
      await this.init();
      if (this.userMuted && !fromGesture) return false;

      if (this.mode === 'webaudio' && this.ctx) {
        if (this.ctx.state === 'suspended') {
          try { await this.ctx.resume(); } catch (_) {}
        }
        if (this.ctx.state !== 'running') {
          this.playing = false;
          syncSpeakerUi();
          return false;
        }

        this.stopSources();
        const now = this.ctx.currentTime + 0.015;
        if (this.useCustom && this.customBuf) {
          const s = this.ctx.createBufferSource();
          s.buffer = this.customBuf;
          s.loop = true;
          s.connect(this.gainNode);
          s.start(now);
          this.sources.push(s);
          this.playing = true;
          this.userMuted = false;
          syncSpeakerUi();
          return true;
        }
        if (this.introBuf && this.loopBuf) {
          const introSrc = this.ctx.createBufferSource();
          introSrc.buffer = this.introBuf;
          introSrc.connect(this.gainNode);
          introSrc.start(now, 0);

          const loopSrc = this.ctx.createBufferSource();
          loopSrc.buffer = this.loopBuf;
          loopSrc.loop = true;
          loopSrc.connect(this.gainNode);
          loopSrc.start(now + this.introBuf.duration, 0);

          this.sources.push(introSrc, loopSrc);
          this.playing = true;
          this.userMuted = false;
          syncSpeakerUi();
          return true;
        }
        return false;
      } else if (this.mode === 'htmlaudio') {
        try {
          this.stopSources();
          if (this.useCustom && this.htmlCustom) {
            await this.htmlCustom.play();
          } else if (this.htmlIntro) {
            this.htmlIntro.currentTime = 0;
            await this.htmlIntro.play();
          }
          this.playing = true;
          this.userMuted = false;
          syncSpeakerUi();
          return true;
        } catch (_) {
          this.playing = false;
          syncSpeakerUi();
          return false;
        }
      }
      return false;
    },

    mute() {
      this.userMuted = true;
      this.playing = false;
      this.stopSources();
      syncSpeakerUi();
    },

    async toggle() {
      if (this.playing) {
        this.mute();
      } else {
        this.userMuted = false;
        await this.startPlayback(true);
      }
    },

    async loadDroppedFile(file) {
      await this.init();
      if (this.mode === 'webaudio' && this.ctx) {
        this.customBuf = await this.ctx.decodeAudioData(await file.arrayBuffer());
        this.useCustom = true;
      } else {
        if (this.htmlCustom) URL.revokeObjectURL(this.htmlCustom.src);
        this.htmlCustom = new Audio(URL.createObjectURL(file));
        this.htmlCustom.loop = true;
        this.useCustom = true;
      }
      this.userMuted = false;
      await this.startPlayback(true);
    },
  };

  function syncSpeakerUi() {
    audioToggle.setAttribute('aria-pressed', String(audioEngine.playing));
    renderCharcoalSpeaker(state.isWhite, audioEngine.playing, uiBoilTick);
  }

  // =========================================================================
  // CONTINUOUS DEAD-CENTERED FRAME ENGINE (ZERO SCROLL, ALWAYS PLAYING)
  // =========================================================================

  const state = {
    virtualFrame: 0,
    renderedFrameIdx: -1,
    isWhite: false,
    currentTheme: 'green',
    lastRafTs: 0,
    boilAccum: 0,
  };

  function mod(n, m) {
    return ((n % m) + m) % m;
  }

  function applyTheme(isWhite) {
    const next = isWhite ? 'white' : 'green';
    themeSwitch.setAttribute('aria-checked', String(isWhite));
    if (next === state.currentTheme) return;
    state.currentTheme = next;
    document.documentElement.classList.toggle('theme-white', isWhite);
    document.documentElement.classList.toggle('theme-green', !isWhite);
    document.body.classList.toggle('theme-white', isWhite);
    document.body.classList.toggle('theme-green', !isWhite);
    if (faviconLink) {
      faviconLink.href = isWhite ? 'assets/favicon-white.png' : 'assets/favicon-green.png';
    }
  }

  function toggleTheme() {
    state.isWhite = !state.isWhite;
    applyTheme(state.isWhite);
    renderDoomFrame(true);
    renderCharcoalTimer(state.isWhite, uiBoilTick, true);
    renderCharcoalSwitch(state.isWhite, uiBoilTick, switchAnimPos);
    renderCharcoalSpeaker(state.isWhite, audioEngine.playing, uiBoilTick);
  }

  function resizeAll() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    doomCanvas.width = Math.round(window.innerWidth * dpr);
    doomCanvas.height = Math.round(window.innerHeight * dpr);
    resizeCharcoalControls();
    renderDoomFrame(true);
    renderCharcoalTimer(state.isWhite, uiBoilTick, true);
    renderCharcoalSwitch(state.isWhite, uiBoilTick, switchAnimPos);
    renderCharcoalSpeaker(state.isWhite, audioEngine.playing, uiBoilTick);
  }

  function renderDoomFrame(force = false) {
    const localIdx = mod(Math.floor(state.virtualFrame), PASS_FRAMES);
    if (!force && localIdx === state.renderedFrameIdx) return;
    state.renderedFrameIdx = localIdx;

    const isWhite = state.isWhite;
    const bgHex = isWhite ? WHITE_BG : GREEN_BG;
    const img = isWhite ? whiteFrames[localIdx] : greenFrames[localIdx];

    applyTheme(isWhite);

    const cw = doomCanvas.width;
    const ch = doomCanvas.height;
    doomCtx.fillStyle = bgHex;
    doomCtx.fillRect(0, 0, cw, ch);

    if (img) {
      const iw = img.naturalWidth || 1028;
      const ih = img.naturalHeight || 718;
      const m = getShotMetrics(localIdx);
      const isPortrait = ch > cw * 1.1;

      const containScale = Math.min(cw / iw, ch / ih);
      let scale;
      if (isPortrait) {
        scale = containScale * m.mobileBoost;
      } else if (m.bottomCropped) {
        // Landscape laptop/monitor close-ups: scale up cleanly so Doom fills center without clipping outstretched hands
        const visibleH = ih - m.minY;
        const targetByH = (ch * 0.78) / visibleH;
        const maxByW = (cw * 0.98) / iw;
        scale = Math.min(maxByW, Math.max(containScale, targetByH));
      } else {
        scale = containScale * m.desktopBoost;
      }

      const drawW = iw * scale;
      const drawH = ih * scale;

      // Always keep Doom's measured visual center (cx, cy) DEAD IN THE MIDDLE of BOTH laptop & mobile!
      const dx = cw * 0.5 - m.cx * scale;
      let dy = ch * 0.5 - m.cy * scale;

      // Keep top of hood comfortably below the top-left charcoal timer on short/tight screens
      const topSafe = ch * (isPortrait ? 0.14 : 0.11);
      if (dy + m.minY * scale < topSafe) {
        dy = topSafe - m.minY * scale;
      }

      doomCtx.drawImage(img, dx, dy, drawW, drawH);

      // For bottom-cropped close-up shots (3 & 5), if centered bust floats above bottom edge,
      // softly dissolve the cropped lower edge into the exact background so there is ZERO harsh cut line!
      const bottomEdgeY = dy + drawH;
      if (m.bottomCropped && bottomEdgeY < ch - 2) {
        const fadeH = Math.max(24, Math.min(drawH * 0.18, ch * 0.11));
        const fadeStartY = bottomEdgeY - fadeH;
        const grad = doomCtx.createLinearGradient(0, fadeStartY, 0, bottomEdgeY + 2);
        if (isWhite) {
          grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
          grad.addColorStop(0.75, 'rgba(255, 255, 255, 0.92)');
          grad.addColorStop(1, 'rgba(255, 255, 255, 1)');
        } else {
          grad.addColorStop(0, 'rgba(14, 56, 3, 0)');
          grad.addColorStop(0.75, 'rgba(14, 56, 3, 0.92)');
          grad.addColorStop(1, 'rgba(14, 56, 3, 1)');
        }
        doomCtx.fillStyle = grad;
        doomCtx.fillRect(Math.floor(dx) - 2, Math.floor(fadeStartY), Math.ceil(drawW) + 4, Math.ceil(fadeH) + 6);
      }
    }
  }

  function tick(ts) {
    if (!state.lastRafTs) state.lastRafTs = ts;
    const dt = Math.min(0.1, (ts - state.lastRafTs) / 1000);
    state.lastRafTs = ts;

    state.virtualFrame = mod(state.virtualFrame + FPS * dt, PASS_FRAMES);
    renderDoomFrame(false);

    const targetPos = state.isWhite ? 1 : 0;
    if (Math.abs(switchAnimPos - targetPos) > 0.005) {
      switchAnimPos += (targetPos - switchAnimPos) * Math.min(1, dt * 18);
      if (Math.abs(switchAnimPos - targetPos) <= 0.005) switchAnimPos = targetPos;
      renderCharcoalSwitch(state.isWhite, uiBoilTick, switchAnimPos);
    }

    state.boilAccum += dt;
    if (state.boilAccum >= 0.18) {
      state.boilAccum = 0;
      uiBoilTick = (uiBoilTick + 1) % 3;
      renderCharcoalTimer(state.isWhite, uiBoilTick, false);
      renderCharcoalSwitch(state.isWhite, uiBoilTick, switchAnimPos);
      renderCharcoalSpeaker(state.isWhite, audioEngine.playing, uiBoilTick);
    }

    requestAnimationFrame(tick);
  }

  // =========================================================================
  // INTERACTIONS (SWITCH + SPEAKER + AUTO AUDIO UNLOCK)
  // =========================================================================

  function tryUnlockOnFirstGesture(e) {
    if (audioEngine.playing || audioEngine.userMuted) return;
    if (e && e.target && audioToggle.contains(e.target)) return;
    audioEngine.startPlayback(false);
  }

  window.addEventListener('pointerdown', tryUnlockOnFirstGesture, { passive: true });
  window.addEventListener('touchstart', tryUnlockOnFirstGesture, { passive: true });
  window.addEventListener('keydown', tryUnlockOnFirstGesture, { passive: true });

  themeSwitch.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleTheme();
  });

  audioToggle.addEventListener('click', (e) => {
    e.stopPropagation();
    audioEngine.toggle();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'm' || e.key === 'M') {
      audioEngine.toggle();
    }
  });

  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('drop', (e) => {
    e.preventDefault();
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (file && file.type.startsWith('audio/')) {
      audioEngine.loadDroppedFile(file);
    }
  });

  window.addEventListener('resize', resizeAll);

  // Boot!
  resizeAll();
  preloadFrames();
  audioEngine.startPlayback(false);
  requestAnimationFrame(tick);
})();
