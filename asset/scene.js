// ============================================================================
// scene.js — Vẽ Canvas pixel art Giáng Sinh & quản lý vòng đời RAF
// ============================================================================
(function (global) {
  "use strict";

  const SCENE_CORE_W = 300;
  const WALL_Y = 148;
  const TIMELINE_DURATION_MS = 6800;

  const PIXEL_FONT = {
    M: ["101", "111", "101", "101", "101"],
    E: ["111", "100", "110", "100", "111"],
    R: ["110", "101", "110", "101", "101"],
    Y: ["101", "101", "010", "010", "010"],
    C: ["011", "100", "100", "100", "011"],
    H: ["101", "101", "111", "101", "101"],
    I: ["111", "010", "010", "010", "111"],
    S: ["011", "100", "010", "001", "110"],
    T: ["111", "010", "010", "010", "010"],
    A: ["010", "101", "111", "101", "101"],
    " ": ["00", "00", "00", "00", "00"]
  };

  const stars = Array.from({ length: 28 }, (_, i) => ({
    x: 18 + ((i * 37) % 84),
    y: 34 + ((i * 23) % 58),
    phase: i * 0.7
  }));

  const windowSnow = Array.from({ length: 24 }, (_, i) => ({
    x: 16 + ((i * 19) % 86),
    y: 32 + ((i * 13) % 66),
    speed: 7 + (i % 4) * 3
  }));

  const roomSnowLayers = [
    ...Array.from({ length: 34 }, (_, i) => ({
      rx: ((i * 41) % 100) / 100,
      ry: ((i * 29) % 100) / 100,
      size: 1,
      speed: 7 + (i % 3) * 2,
      amp: 4,
      alpha: 0.26,
      phase: i * 0.6
    })),
    ...Array.from({ length: 20 }, (_, i) => ({
      rx: ((i * 53 + 17) % 100) / 100,
      ry: ((i * 37 + 11) % 100) / 100,
      size: 2,
      speed: 13 + (i % 3) * 3,
      amp: 6,
      alpha: 0.36,
      phase: i * 1.1
    }))
  ];

  const embers = Array.from({ length: 10 }, (_, i) => ({
    offset: i * 0.45,
    xShift: ((i % 5) - 2) * 3
  }));

  const bulbColors = ["#ff4f5e", "#ffd166", "#5eead4", "#fff3b0", "#ff8fab"];
  const treeBulbs = [
    { x: 256, y: 80, c: 0 },
    { x: 266, y: 88, c: 1 },
    { x: 246, y: 95, c: 2 },
    { x: 260, y: 100, c: 3 },
    { x: 273, y: 105, c: 0 },
    { x: 241, y: 113, c: 1 },
    { x: 255, y: 116, c: 4 },
    { x: 270, y: 119, c: 2 },
    { x: 282, y: 123, c: 3 },
    { x: 236, y: 132, c: 0 },
    { x: 252, y: 135, c: 2 },
    { x: 268, y: 136, c: 1 },
    { x: 284, y: 138, c: 4 }
  ];

  function clamp01(v) {
    return Math.max(0, Math.min(1, v));
  }

  function easeOutCubic(t) {
    const x = clamp01(t);
    return 1 - Math.pow(1 - x, 3);
  }

  function progressBetween(ms, start, end) {
    return clamp01((ms - start) / (end - start));
  }

  const NoelScene = {
    canvas: null,
    ctx: null,
    W: 320,
    H: 188,
    isPortrait: false,
    rafId: null,
    startTime: 0,
    timelineDone: false,
    reducedMotion: false,
    onProgress: null,
    onTimelineComplete: null,

    init({ canvas, onProgress, onTimelineComplete }) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.onProgress = onProgress || null;
      this.onTimelineComplete = onTimelineComplete || null;
      this.reducedMotion = global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches;

      this.handleResize = this.updateResolution.bind(this);
      global.addEventListener("resize", this.handleResize);
      this.updateResolution();
    },

    updateResolution() {
      const vw = Math.max(1, global.innerWidth);
      const vh = Math.max(1, global.innerHeight);
      this.isPortrait = vw < vh || vw <= 767;

      if (!this.isPortrait) {
        this.H = 188;
        this.W = Math.max(304, Math.round(this.H * (vw / vh)));
      } else {
        this.W = 310;
        this.H = Math.max(260, Math.round(this.W * (vh / vw)));
      }

      if (this.canvas.width !== this.W || this.canvas.height !== this.H) {
        this.canvas.width = this.W;
        this.canvas.height = this.H;
      }
    },

    px(x, y, w, h, color) {
      this.ctx.fillStyle = color;
      this.ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    },

    drawPixelText(text, startX, startY, scale, color, revealRatio) {
      const upper = text.toUpperCase();
      const visibleChars = Math.floor(upper.length * clamp01(revealRatio));
      let cursorX = startX;

      this.ctx.fillStyle = color;
      for (let i = 0; i < visibleChars; i++) {
        const glyph = PIXEL_FONT[upper[i]] || PIXEL_FONT[" "];
        for (let row = 0; row < glyph.length; row++) {
          for (let col = 0; col < glyph[row].length; col++) {
            if (glyph[row][col] === "1") {
              this.ctx.fillRect(
                Math.round(cursorX + col * scale),
                Math.round(startY + row * scale),
                scale,
                scale
              );
            }
          }
        }
        cursorX += (glyph[0].length + 1) * scale;
      }
    },

    drawRoomBase(alpha, oy) {
      const ctx = this.ctx;
      ctx.save();
      ctx.globalAlpha = alpha;

      const wallBottom = oy + WALL_Y;
      this.px(0, 0, this.W, wallBottom, "#241626");
      for (let x = 0; x < this.W; x += 16) {
        this.px(x, 0, 2, wallBottom, "#2a1a2c");
      }

      this.px(0, wallBottom - 6, this.W, 6, "#3c2330");
      this.px(0, wallBottom - 7, this.W, 1, "#593545");

      this.px(0, wallBottom, this.W, this.H - wallBottom, "#3b231d");
      for (let y = wallBottom; y < this.H; y += 8) {
        this.px(0, y, this.W, 1, "#2a1713");
        const offset = ((y - wallBottom) % 16 === 0) ? 0 : 20;
        for (let x = offset; x < this.W; x += 40) {
          this.px(x, y, 1, 8, "#2a1713");
        }
      }
      ctx.restore();
    },

    drawRedWindow(tSec, appear, ox, oy) {
      if (appear <= 0) return;
      const ctx = this.ctx;
      ctx.save();
      ctx.globalAlpha = appear;

      const wx = ox + 16;
      const wy = oy + 32;
      const ww = 88;
      const wh = 68;

      this.px(wx - 4, wy - 4, ww + 8, wh + 8, "#7e1d24");
      this.px(wx - 3, wy - 3, ww + 6, wh + 6, "#b82934");
      this.px(wx - 7, wy + wh + 2, ww + 14, 6, "#9c222b");
      this.px(wx - 7, wy + wh + 2, ww + 14, 1, "#d94b56");

      this.px(wx, wy, ww, wh, "#0f1730");
      this.px(wx, wy + 40, ww, wh - 40, "#182447");

      // Trăng khuyết
      this.px(wx + 66, wy + 10, 10, 10, "#fde68a");
      this.px(wx + 69, wy + 10, 8, 8, "#0f1730");

      // Sao
      for (const s of stars) {
        const twinkle = Math.sin(tSec * 2.5 + s.phase) > 0.2 ? 0.9 : 0.35;
        ctx.fillStyle = `rgba(255, 248, 210, ${twinkle})`;
        ctx.fillRect(Math.round(ox + s.x), Math.round(oy + s.y), 1, 1);
      }

      // Tuyết ngoài cửa sổ
      ctx.save();
      ctx.beginPath();
      ctx.rect(wx, wy, ww, wh);
      ctx.clip();
      ctx.fillStyle = "rgba(235, 244, 255, 0.85)";
      for (const f of windowSnow) {
        const fy = wy + ((f.y - 32 + tSec * f.speed) % wh);
        const fx = wx + ((f.x - 16 + Math.sin(tSec + f.y) * 3 + ww) % ww);
        ctx.fillRect(Math.round(fx), Math.round(fy), 1, 1);
      }
      this.px(wx, wy + wh - 4, ww, 4, "#dbeafe");
      this.px(wx, wy + wh - 6, 18, 2, "#eff6ff");
      this.px(wx + 56, wy + wh - 5, 32, 2, "#eff6ff");
      ctx.restore();

      // Song cửa sổ đỏ
      this.px(wx + ww / 2 - 2, wy, 4, wh, "#b82934");
      this.px(wx, wy + wh / 2 - 2, ww, 4, "#b82934");
      this.px(wx + ww / 2 - 1, wy, 1, wh, "#d94b56");
      this.px(wx, wy + wh / 2 - 1, ww, 1, "#d94b56");

      ctx.restore();
    },

    drawWreath(appear, ox, oy) {
      if (appear <= 0) return;
      const ctx = this.ctx;
      ctx.save();
      ctx.globalAlpha = appear;

      // Vòng nguyệt quế góc trên bên trái
      const cx = ox + 36;
      const cy = oy + 14;
      const pixels = [
        [-4, -7], [-3, -7], [-2, -7], [2, -7], [3, -7], [4, -7],
        [-6, -5], [-5, -6], [-1, -6], [0, -6], [1, -6], [5, -6], [6, -5],
        [-7, -3], [-7, -2], [-6, -4], [6, -4], [7, -3], [7, -2],
        [-7, -1], [-7, 0], [-7, 1], [7, -1], [7, 0], [7, 1],
        [-6, 2], [-6, 3], [-5, 4], [5, 4], [6, 3], [6, 2],
        [-4, 5], [-3, 6], [-2, 6], [-1, 6], [0, 6], [1, 6], [2, 6], [3, 6], [4, 5]
      ];
      for (const [dx, dy] of pixels) {
        this.px(cx + dx, cy + dy, 2, 2, (dx + dy) % 2 === 0 ? "#2d6a4f" : "#40916c");
      }
      this.px(cx - 5, cy - 2, 2, 2, "#e63946");
      this.px(cx + 4, cy + 2, 2, 2, "#e63946");
      this.px(cx - 2, cy + 5, 2, 2, "#e63946");
      this.px(cx - 3, cy - 8, 2, 2, "#d94343");
      this.px(cx + 2, cy - 8, 2, 2, "#d94343");
      this.px(cx - 1, cy - 7, 3, 2, "#ff5c5c");

      ctx.restore();
    },

    drawFireplaceAndGifts(tSec, appear, ox, oy) {
      if (appear <= 0) return;
      const ctx = this.ctx;
      ctx.save();
      ctx.globalAlpha = appear;

      const fx = ox + 124;
      const fy = oy + 84;

      // Thảm ấm trước lò sưởi
      this.px(ox + 98, oy + 158, 126, 24, "#7b242c");
      this.px(ox + 102, oy + 161, 118, 18, "#9b2e38");
      this.px(ox + 106, oy + 164, 110, 12, "#5c1b22");
      for (let y = oy + 160; y < oy + 181; y += 3) {
        this.px(ox + 95, y, 3, 2, "#e5d3b3");
        this.px(ox + 224, y, 3, 2, "#e5d3b3");
      }

      // Ánh hắt lửa ấm
      const glowPulse = 0.22 + Math.sin(tSec * 7.5) * 0.05 + Math.cos(tSec * 13) * 0.03;
      ctx.fillStyle = `rgba(255, 148, 56, ${glowPulse})`;
      ctx.fillRect(Math.round(ox + 114), Math.round(oy + 146), 92, 34);
      ctx.fillStyle = `rgba(255, 200, 95, ${glowPulse * 0.7})`;
      ctx.fillRect(Math.round(ox + 132), Math.round(oy + 148), 56, 22);

      // Lò sưởi gạch
      this.px(fx, fy, 72, 64, "#6f332c");
      for (let row = 0; row < 8; row++) {
        const y = fy + row * 8;
        this.px(fx, y, 72, 1, "#4e221d");
        const shift = row % 2 === 0 ? 0 : 6;
        for (let x = fx + shift; x < fx + 72; x += 12) {
          this.px(x, y, 1, 8, "#4e221d");
        }
      }

      this.px(fx - 6, fy - 5, 84, 7, "#5a3222");
      this.px(fx - 6, fy - 5, 84, 2, "#874e36");

      this.px(fx + 14, fy + 22, 44, 42, "#170d10");
      this.px(fx + 12, fy + 20, 48, 2, "#3a1b18");
      this.px(fx + 22, fy + 56, 28, 4, "#4b2b1d");
      this.px(fx + 26, fy + 53, 20, 3, "#613928");

      // Lửa động
      const flicker1 = Math.round(Math.sin(tSec * 12) * 2);
      const flicker2 = Math.round(Math.cos(tSec * 16) * 2);
      this.px(fx + 24, fy + 40 + flicker1, 24, 16 - flicker1, "#e85d04");
      this.px(fx + 27, fy + 34 + flicker2, 18, 22 - flicker2, "#f48c06");
      this.px(fx + 30, fy + 42 - flicker1, 12, 14 + flicker1, "#ffba08");
      this.px(fx + 33, fy + 48, 6, 8, "#fff3b0");

      for (const e of embers) {
        const life = (tSec * 0.9 + e.offset) % 1;
        const ex = fx + 35 + e.xShift + Math.sin(tSec * 4 + e.offset) * 2;
        const ey = fy + 48 - life * 22;
        ctx.fillStyle = `rgba(255, 210, 100, ${1 - life})`;
        ctx.fillRect(Math.round(ex), Math.round(ey), 1, 1);
      }

      // Tất Giáng Sinh
      const stockings = [
        { x: fx + 6, color: "#d94343" },
        { x: fx + 24, color: "#3c8d5a" },
        { x: fx + 42, color: "#d94343" }
      ];
      for (const st of stockings) {
        this.px(st.x, fy + 2, 7, 3, "#f8f4e8");
        this.px(st.x + 1, fy + 5, 5, 8, st.color);
        this.px(st.x + 1, fy + 11, 8, 4, st.color);
      }

      // Nến trên bệ lò sưởi
      const candles = [fx + 4, fx + 62];
      for (let i = 0; i < candles.length; i++) {
        const cx = candles[i];
        this.px(cx, fy - 12, 4, 7, "#f4ebd9");
        const flameY = fy - 15 + (Math.sin(tSec * 14 + i * 2) > 0 ? 0 : 1);
        this.px(cx + 1, flameY, 2, 3, "#ffd166");
        this.px(cx + 1, flameY - 1, 1, 1, "#fff8d6");
      }

      // Quà bố trí cân đối 2 bên chân lò sưởi
      // Quà trái chân lò sưởi
      this.px(fx - 18, oy + 138, 16, 12, "#2f7a53");
      this.px(fx - 11, oy + 138, 2, 12, "#f4c95d");
      this.px(fx - 18, oy + 143, 16, 2, "#f4c95d");

      // Quà phải chân lò sưởi
      this.px(fx + 74, oy + 140, 14, 11, "#c9353b");
      this.px(fx + 80, oy + 140, 2, 11, "#fff8eb");
      this.px(fx + 74, oy + 144, 14, 2, "#fff8eb");

      ctx.restore();
    },

    drawTreeAndGifts(tSec, appear, ox, oy) {
      if (appear <= 0) return;
      const ctx = this.ctx;
      ctx.save();
      ctx.globalAlpha = appear;

      const tx = ox + 260;
      const ty = oy + 60;

      this.px(tx - 5, ty + 84, 10, 16, "#5c331e");

      const layers = [
        { y: ty + 6, w: 16, h: 18 },
        { y: ty + 20, w: 30, h: 20 },
        { y: ty + 36, w: 46, h: 24 },
        { y: ty + 54, w: 62, h: 30 }
      ];
      for (const layer of layers) {
        for (let row = 0; row < layer.h; row++) {
          const ratio = row / layer.h;
          const curW = Math.max(4, Math.round(layer.w * ratio));
          const x = tx - Math.floor(curW / 2);
          this.px(x, layer.y + row, curW, 1, row % 4 === 0 ? "#245c3f" : "#2f7a53");
        }
      }

      const starPulse = Math.sin(tSec * 5) > 0 ? "#ffe066" : "#f4c95d";
      this.px(tx - 2, ty - 2, 4, 4, starPulse);
      this.px(tx - 4, ty, 8, 1, starPulse);
      this.px(tx, ty - 4, 1, 8, starPulse);

      treeBulbs.forEach((b, idx) => {
        const on = Math.sin(tSec * 4.5 + idx * 1.3) > -0.25;
        this.px(ox + b.x, oy + b.y, 2, 2, on ? bulbColors[b.c] : "#1d4430");
      });

      // Quà dưới gốc cây thông
      this.px(ox + 230, oy + 148, 18, 13, "#c9353b");
      this.px(ox + 238, oy + 148, 2, 13, "#f4c95d");
      this.px(ox + 230, oy + 153, 18, 2, "#f4c95d");

      this.px(ox + 252, oy + 151, 14, 11, "#2f7a53");
      this.px(ox + 258, oy + 151, 2, 11, "#e63946");
      this.px(ox + 252, oy + 155, 14, 2, "#e63946");

      this.px(ox + 270, oy + 149, 16, 13, "#e6a832");
      this.px(ox + 277, oy + 149, 2, 13, "#fff8eb");
      this.px(ox + 270, oy + 154, 16, 2, "#fff8eb");

      ctx.restore();
    },

    drawBannerTitle(tSec, appear, ox, oy) {
      if (appear <= 0) return;
      const ctx = this.ctx;
      ctx.save();
      ctx.globalAlpha = clamp01(appear * 1.2);
      this.drawPixelText("MERRY CHRISTMAS", ox + 124, oy + 16, 2, "#140b16", appear);
      const shimmer = Math.sin(tSec * 3) > 0 ? "#ffe07d" : "#f7c85c";
      this.drawPixelText("MERRY CHRISTMAS", ox + 123, oy + 15, 2, shimmer, appear);
      ctx.restore();
    },

    drawForegroundSnow(tSec, appear) {
      if (appear <= 0) return;
      const ctx = this.ctx;
      ctx.save();
      for (const s of roomSnowLayers) {
        const y = (s.ry * this.H + tSec * s.speed) % this.H;
        const x = (s.rx * this.W + Math.sin(tSec * 1.2 + s.phase) * s.amp + this.W) % this.W;
        ctx.fillStyle = `rgba(255, 250, 240, ${s.alpha * appear})`;
        ctx.fillRect(Math.round(x), Math.round(y), s.size, s.size);
      }
      ctx.restore();
    },

    renderFrame(now) {
      const motionScale = this.reducedMotion ? 0.25 : 1;
      const tSec = (now / 1000) * motionScale;
      const elapsed = this.timelineDone ? TIMELINE_DURATION_MS : now - this.startTime;

      const ox = Math.max(0, Math.round((this.W - SCENE_CORE_W) / 2));
      const oy = this.isPortrait ? Math.max(24, Math.round((this.H - 190) * 0.42)) : Math.max(0, Math.round((this.H - 188) / 2));

      this.ctx.clearRect(0, 0, this.W, this.H);

      const pRoom = easeOutCubic(progressBetween(elapsed, 0, 1200));
      const pWindow = easeOutCubic(progressBetween(elapsed, 600, 1900));
      const pFire = easeOutCubic(progressBetween(elapsed, 1600, 3200));
      const pTree = easeOutCubic(progressBetween(elapsed, 2900, 4400));
      const pWreath = easeOutCubic(progressBetween(elapsed, 3800, 4800));
      const pTitle = progressBetween(elapsed, 4500, 5800);
      const pSnow = easeOutCubic(progressBetween(elapsed, 1400, 3400));

      this.drawRoomBase(pRoom, oy);
      this.drawRedWindow(tSec, pWindow, ox, oy);
      this.drawWreath(pWreath, ox, oy);
      this.drawFireplaceAndGifts(tSec, pFire, ox, oy);
      this.drawTreeAndGifts(tSec, pTree, ox, oy);
      this.drawBannerTitle(tSec, pTitle, ox, oy);
      this.drawForegroundSnow(tSec, pSnow);

      if (!this.timelineDone && this.onProgress) {
        this.onProgress(elapsed);
      }

      if (!this.timelineDone && elapsed >= TIMELINE_DURATION_MS) {
        this.timelineDone = true;
        if (this.onTimelineComplete) {
          this.onTimelineComplete();
        }
      }

      this.rafId = global.requestAnimationFrame((ts) => this.renderFrame(ts));
    },

    stopRAF() {
      if (this.rafId !== null) {
        global.cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    },

    start() {
      this.stopRAF();
      this.startTime = this.reducedMotion ? performance.now() - TIMELINE_DURATION_MS : performance.now();
      this.timelineDone = false;
      this.rafId = global.requestAnimationFrame((ts) => this.renderFrame(ts));
    },

    jumpToReady() {
      this.timelineDone = true;
      if (this.rafId === null) {
        this.rafId = global.requestAnimationFrame((ts) => this.renderFrame(ts));
      }
    },

    destroy() {
      this.stopRAF();
      if (this.handleResize) {
        global.removeEventListener("resize", this.handleResize);
      }
    }
  };

  global.NoelScene = NoelScene;
})(window);
