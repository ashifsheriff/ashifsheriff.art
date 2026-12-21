// Lobby: one journey along one axis (scroll, swipe, drag or arrow keys).
//
//   P = 0  the line   – a spectrum band, inlaid in brushed aluminium
//   P = 1  the form   – the band has liquified into the vessel (passed through)
//   P = 2  the rooms  – inside the form: four doorways stand on a ring
//   P > 2  turning    – each further step turns the ring to the next doorway
//
// One scroll carries you from the line into the rooms; scrolling back returns.

(() => {
  const metal = document.getElementById('metal');
  const mctx = metal.getContext('2d');
  const canvas = document.getElementById('lobby');
  const ctx = canvas.getContext('2d');
  const sheen = document.getElementById('sheen');
  const body = document.body;
  const hint = document.getElementById('hint');
  const doorLinks = [...document.querySelectorAll('#doors a')];

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeSoft = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ── The spectrum ──────────────────────────────────────────────────────────
  // One smooth spectrum across the width of the band, in the warm, slightly
  // muted colours of early electronics. The band is set into the metal like an
  // enamel inlay, and thickens and thins with its direction like a broad pen.
  // Where the line turns hard it folds over: it narrows to a crease and its
  // colours change sides.
  const SPECTRUM = ['#2f6fb8', '#1c9ad6', '#4bae5a', '#b9c23a', '#f3b72b',
                    '#f08a24', '#e2523a', '#c23b5a', '#8e3f8f'];

  function palette(k) {
    return Array.from({ length: k }, (_, j) => {
      const f = (j / (k - 1)) * (SPECTRUM.length - 1);
      const i = Math.min(Math.floor(f), SPECTRUM.length - 2), u = f - i;
      const a = parseInt(SPECTRUM[i].slice(1), 16), b = parseInt(SPECTRUM[i + 1].slice(1), 16);
      const mix = (sh) => Math.round(((a >> sh) & 255) * (1 - u) + ((b >> sh) & 255) * u);
      return `rgb(${mix(16)},${mix(8)},${mix(0)})`;
    });
  }
  const BANDS = 30;
  const COLORS = palette(BANDS);
  const NIB = -0.9;                                         // angle of the "pen", radians

  const NX = new Float32Array(1024), NY = new Float32Array(1024), SW = new Float32Array(1024);

  // Draw one band. cmd: { X, Y, n, w (number or array), phi (fold angles or null), alpha, closed }
  function drawBand(c, cmd) {
    const { X, Y, n, w, phi, alpha, closed } = cmd;
    let wMax = 0;
    for (let i = 0; i < n; i++) {
      const p = i === 0 ? (closed ? n - 2 : 0) : i - 1;
      const q = i === n - 1 ? (closed ? 1 : n - 1) : i + 1;
      const dx = X[q] - X[p], dy = Y[q] - Y[p];
      const l = Math.hypot(dx, dy) || 1;
      NX[i] = -dy / l; NY[i] = dx / l;
      const nib = 0.5 + 0.5 * Math.abs(Math.sin(Math.atan2(dy, dx) - NIB));
      const wi = (typeof w === 'number' ? w : w[i]) * nib;
      SW[i] = wi * (phi ? Math.cos(phi[i]) : 1);   // signed: negative = folded over
      if (wi > wMax) wMax = wi;
    }
    const path = (off, dy) => {
      c.beginPath();
      for (let i = 0; i < n; i++) {
        const d = SW[i] * off;
        const x = X[i] + NX[i] * d, y = Y[i] + NY[i] * d + dy;
        if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
    };
    c.globalAlpha = alpha;
    // the channel the inlay sits in
    c.lineWidth = wMax * 0.35 + 2;
    c.strokeStyle = 'rgba(38, 44, 52, .16)';
    for (const off of [-0.32, 0, 0.32]) { path(off, Math.max(1.2, wMax * 0.07)); c.stroke(); }
    // the spectrum, in fine overlapping bands so it reads as one gradient
    c.lineWidth = (wMax / BANDS) * 2.2 + 0.6;
    for (let j = 0; j < BANDS; j++) {
      c.strokeStyle = COLORS[j];
      path(j / (BANDS - 1) - 0.5, 0);
      c.stroke();
    }
    // a hairline of light along one edge, like enamel catching the light
    c.lineWidth = Math.max(0.6, wMax * 0.035);
    c.strokeStyle = 'rgba(255, 255, 255, .5)';
    path(-0.5, 0);
    c.stroke();
    c.globalAlpha = 1;
  }

  // Fold angle along a line from how much it has turned so far: flat along the
  // straights, a half twist through each hard turn.
  const FOLD_EVERY = 1.5;   // radians of turning per fold
  function foldAngles(X, Y, n, out) {
    let turned = 0, prev = null;
    out[0] = 0;
    for (let i = 1; i < n; i++) {
      const h = Math.atan2(Y[i] - Y[i - 1], X[i] - X[i - 1]);
      if (prev !== null) {
        let d = h - prev;
        while (d > Math.PI) d -= 2 * Math.PI;
        while (d < -Math.PI) d += 2 * Math.PI;
        turned += Math.abs(d);
      }
      prev = h;
      const x = turned / FOLD_EVERY, k = Math.floor(x);
      out[i] = Math.PI * (k + smooth(0.3, 0.7, x - k));
    }
    // spread each fold along the line, so a sharp corner twists rather than snaps
    const R = Math.max(2, Math.round(n / 28));
    for (let pass = 0; pass < 2; pass++) {
      let sum = 0;
      const src = Float32Array.from(out.subarray ? out.subarray(0, n) : out.slice(0, n));
      for (let i = 0; i < n; i++) {
        const a = Math.max(0, i - R), b = Math.min(n - 1, i + R);
        sum = 0;
        for (let j = a; j <= b; j++) sum += src[j];
        out[i] = sum / (b - a + 1);
      }
    }
  }

  // ── The line's shapes ─────────────────────────────────────────────────────
  // On a 2000 × 1400 sheet like the sketches: the LEFT half as cubic Bézier
  // segments from its top end to the edge; the right half mirrors it.
  const W = 2000, H = 1400;
  const SHAPES = [
    [[420, -12], [700, 190], [902, 330], [905, 440],
                 [908, 545], [690, 720], [-14, 1205]],
    [[488, -12], [760, 220], [952, 520], [946, 760],
                 [942, 900], [862, 936], [800, 932],
                 [650, 922], [520, 806], [400, 808],
                 [262, 812], [118, 902], [-14, 1002]],
    [[255, -8], [330, 40], [420, 62], [520, 46],
                [650, 25], [760, -18], [860, 6],
                [935, 26], [935, 115], [906, 205],
                [862, 382], [790, 560], [640, 722],
                [482, 892], [350, 1100], [196, 1222],
                [130, 1226], [60, 1227], [-14, 1228]],
  ];
  const N = 240;

  function cubic(p0, p1, p2, p3, t) {
    const u = 1 - t;
    return [
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ];
  }

  function resample(pts) {
    const dense = [pts[0]];
    for (let i = 0; i + 3 < pts.length; i += 3) {
      for (let k = 1; k <= 120; k++) dense.push(cubic(pts[i], pts[i + 1], pts[i + 2], pts[i + 3], k / 120));
    }
    const len = [0];
    for (let i = 1; i < dense.length; i++) {
      len.push(len[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
    }
    const total = len[len.length - 1];
    const out = [];
    let j = 0;
    for (let i = 0; i < N; i++) {
      const target = (total * i) / (N - 1);
      while (j < len.length - 2 && len[j + 1] < target) j++;
      const f = (target - len[j]) / (len[j + 1] - len[j] || 1);
      out.push([dense[j][0] + (dense[j + 1][0] - dense[j][0]) * f,
                dense[j][1] + (dense[j + 1][1] - dense[j][1]) * f]);
    }
    return out;
  }
  const KEYS = SHAPES.map(resample);

  const LAG = 0.55;          // the liquid wave trails from the top of the line to its ends
  const SPAN = 2 + LAG;

  function pointAt(i, T, out) {
    const s = i / (N - 1);
    const p = clamp(T - LAG * s, 0, 2);
    const seg = p >= 2 ? 1 : Math.floor(p);
    const f = ease(p - seg);
    const a = KEYS[seg][i], b = KEYS[Math.min(seg + 1, 2)][i];
    out[0] = a[0] + (b[0] - a[0]) * f;
    out[1] = a[1] + (b[1] - a[1]) * f;
    if (p >= 2 || p <= 0) return 0;
    return 0.65 * Math.sin((Math.PI * p) / 2) + 0.35 * Math.sin(Math.PI * (p - seg));
  }

  // ── The rooms ─────────────────────────────────────────────────────────────
  const DOOR_STEP = 0.6;
  const DOORS = doorLinks.map((a, k) => {
    let img = null;
    if (a.dataset.img) { img = new Image(); img.src = a.dataset.img; }
    return { k, a, img };
  });
  const MAXP = 2 + (DOORS.length - 1) * DOOR_STEP;
  const STOPS = [0, ...DOORS.map((d) => 2 + d.k * DOOR_STEP)];
  const RING_R = 0.95;

  // ── State ─────────────────────────────────────────────────────────────────
  let P = 0, target = 0, tween = null, leaving = null;
  let px = 0, py = 0, pxS = 0, pyS = 0;
  let vw = 0, vh = 0, dpr = 1, xs = 1, ys = 1, strip = 20;
  let doorRects = [];

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    vw = window.innerWidth;
    vh = window.innerHeight;
    for (const c of [canvas, metal]) {
      c.width = Math.round(vw * dpr);
      c.height = Math.round(vh * dpr);
    }
    ys = vh / H;
    xs = (vw / W) * clamp(1.25 / (vw / vh), 1, 1.9);
    strip = clamp(Math.min(vw, vh) * 0.03, 12, 30);
    drawMetal();
  }

  // ── Brushed aluminium ─────────────────────────────────────────────────────
  // Random grey noise stretched along the grain: each row of pixels gets its own
  // long, soft variation, the way a brushed plate scatters light. Three scales
  // of streak plus a faint grain, all low contrast.
  function noise(w, h, seed) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    const im = g.createImageData(w, h);
    let s = seed;
    for (let i = 0; i < im.data.length; i += 4) {
      s = (s * 16807) % 2147483647;
      const v = 128 + ((s / 2147483647) - 0.5) * 255;
      im.data[i] = im.data[i + 1] = im.data[i + 2] = v;
      im.data[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    return c;
  }

  function drawMetal() {
    const w = metal.width, h = metal.height;
    mctx.globalCompositeOperation = 'source-over';
    mctx.globalAlpha = 1;
    const base = mctx.createLinearGradient(0, 0, w * 0.25, h);
    base.addColorStop(0, '#d3d6da');
    base.addColorStop(0.5, '#c8ccd0');
    base.addColorStop(1, '#bbc0c5');
    mctx.fillStyle = base;
    mctx.fillRect(0, 0, w, h);

    mctx.imageSmoothingEnabled = true;
    mctx.imageSmoothingQuality = 'high';
    mctx.globalCompositeOperation = 'overlay';
    const layers = [[320, 0.13, 11], [70, 0.09, 23], [14, 0.06, 37]];
    for (const [stretch, alpha, seed] of layers) {
      const nw = Math.ceil(w / stretch) + 3;
      const nc = noise(nw, h, seed);
      mctx.globalAlpha = alpha;
      mctx.drawImage(nc, 0, 0, nw, h, -stretch * 1.5, 0, nw * stretch, h);
    }
    // a very fine grain
    const gw = Math.ceil(w / 2), gh = Math.ceil(h / 2);
    mctx.globalAlpha = 0.035;
    mctx.drawImage(noise(gw, gh, 53), 0, 0, w, h);

    // a little darker towards the edges, as if lit from above
    mctx.globalCompositeOperation = 'source-over';
    mctx.globalAlpha = 1;
    const v = mctx.createRadialGradient(w * 0.46, h * 0.38, Math.min(w, h) * 0.15, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
    v.addColorStop(0, 'rgba(255,255,255,0.06)');
    v.addColorStop(1, 'rgba(36,42,50,0.16)');
    mctx.fillStyle = v;
    mctx.fillRect(0, 0, w, h);
  }

  const tx = (x) => vw / 2 + (x - W / 2) * xs;
  const ty = (y) => y * ys;

  // ── Building the scene ────────────────────────────────────────────────────
  // Each frame collects the bands (and the doorway interiors between them) into
  // a list, drawn back to front.
  let scene = [];

  const left = new Float32Array(N * 2);
  const base = new Float32Array(N * 2);
  const wet = new Float32Array(N);
  const LX = new Float32Array(N), LY = new Float32Array(N);
  const RX = new Float32Array(N), RY = new Float32Array(N);
  const BX = new Float32Array(N), BY = new Float32Array(N);
  const WID = new Float32Array(N), PHI = new Float32Array(N);
  const tmp = [0, 0];

  function buildLine(t, alpha, zoom, extraWet, spill) {
    if (alpha <= 0.002) return;
    const M = clamp(P, 0, 1) * SPAN;
    const fx = vw / 2, fy = ty(860);           // we dive in through the belly of the form

    for (let i = 0; i < N; i++) {
      wet[i] = pointAt(i, M, tmp);
      left[i * 2] = tmp[0];
      left[i * 2 + 1] = tmp[1];
      BX[i] = tx(tmp[0]); BY[i] = ty(tmp[1]);
    }
    // folds follow the shape itself, not its ripples, so they stay put
    foldAngles(BX, BY, N, PHI);

    for (const side of [1, -1]) {
      const X = side > 0 ? LX : RX, Y = side > 0 ? LY : RY;
      for (let i = 0; i < N; i++) {
        const s = i / (N - 1);
        let x = left[i * 2], y = left[i * 2 + 1];
        if (side < 0) x = W - x;
        const pi = Math.max(0, i - 1), ni = Math.min(N - 1, i + 1);
        let nx = -(left[ni * 2 + 1] - left[pi * 2 + 1]);
        let ny = left[ni * 2] - left[pi * 2];
        const nl = Math.hypot(nx, ny) || 1;
        nx /= nl; ny /= nl;
        const w = Math.min(1, wet[i] + extraWet);
        const amp = reduceMotion ? 0 : 34 * w + 2.5;
        const r = amp * Math.sin(s * Math.PI * 7 - t * (2.2 + 4 * w) + side * 0.6)
                + amp * 0.35 * Math.sin(s * Math.PI * 17 + t * 3.1);
        x += nx * r * side;
        y += ny * r + 22 * w * Math.sin(Math.PI * s);

        const sx = tx(x) - pxS * 14, sy = ty(y) - pyS * 9;
        X[i] = fx + (sx - fx) * zoom;
        Y[i] = fy + (sy - fy) * zoom;
        WID[i] = strip * Math.min(zoom, 5) * (1 + 0.9 * wet[i] + spill);
      }
    }
    scene.push({ X: LX, Y: LY, n: N, w: WID, phi: PHI, alpha });
    scene.push({ X: RX, Y: RY, n: N, w: WID, phi: PHI, alpha });
  }

  function project(theta, grow) {
    const sin = Math.sin(theta), cos = Math.cos(theta);
    const z = 1 + RING_R * (1 - cos);
    const s = 1 / z;
    const spread = Math.min(vw * (vw < vh ? 0.62 : 0.46), 720);
    const cx = vw / 2, cy = vh * 0.5;
    const x0 = cx + RING_R * sin * s * spread - pxS * 46 * s;
    const b0 = vh * 0.40 + vh * 0.34 * s - pyS * 18 * s;
    return { x: cx + (x0 - cx) * grow, base: cy + (b0 - cy) * grow, s, k: s * grow, z, cos };
  }

  function archPoints(x, base, w, h) {
    const r = w / 2, spring = base - h + r;
    const X = [], Y = [];
    for (let i = 0; i <= 12; i++) { X.push(x - r); Y.push(base - (base - spring) * (i / 12)); }
    for (let i = 1; i <= 40; i++) {
      const a = Math.PI + (Math.PI * i) / 40;
      X.push(x + Math.cos(a) * r); Y.push(spring + Math.sin(a) * r);
    }
    for (let i = 1; i <= 12; i++) { X.push(x + r); Y.push(spring + (base - spring) * (i / 12)); }
    const n = X.length;
    // one fold, at the top of the arch
    const phi = new Float32Array(n);
    for (let i = 0; i < n; i++) phi[i] = Math.PI * smooth(0.42, 0.58, i / (n - 1));
    return { X: Float32Array.from(X), Y: Float32Array.from(Y), n, phi };
  }

  function archPath(c, x, base, w, h) {
    const r = w / 2;
    c.moveTo(x - r, base);
    c.lineTo(x - r, base - h + r);
    c.arc(x, base - h + r, r, Math.PI, 0);
    c.lineTo(x + r, base);
    c.closePath();
  }

  function buildRing(t, alpha, grow, rot) {
    doorRects = [];
    if (alpha <= 0.002) return;

    // the floor: a ring of the same light, slowly twisting
    const FN = 97, FX = new Float32Array(FN), FY = new Float32Array(FN), FP = new Float32Array(FN);
    for (let a = 0; a < FN; a++) {
      const ang = (a / (FN - 1)) * Math.PI * 2;
      const q = project(ang, grow);
      FX[a] = q.x; FY[a] = q.base;
      FP[a] = reduceMotion ? 0 : 0.5 * Math.sin(ang * 2 + t * 0.6);
    }
    scene.push({ X: FX, Y: FY, n: FN, w: strip * 0.4 * grow, phi: FP, alpha: alpha * 0.9, closed: true });

    const doorH = Math.min(vh * 0.5, vw * 0.68, 500);
    const doorW = doorH * 0.6;
    const placed = DOORS.map((d) => ({ d, ...project((d.k - rot) * (Math.PI / 2), grow) }))
      .sort((a, b) => b.z - a.z);

    for (const q of placed) {
      const depthA = 0.3 + 0.7 * smooth(0.33, 1, q.s);
      const turn = 0.55 + 0.45 * Math.abs(q.cos);
      const w = doorW * q.k * turn, h = doorH * q.k;
      const top = q.base - h;
      const a = alpha * depthA;

      scene.push({ fn: () => drawInterior(q, w, h, top, a, t) });
      const arch = archPoints(q.x, q.base, w, h);
      scene.push({ ...arch, w: Math.max(3, strip * 0.6 * q.k), alpha: a });

      doorRects.push({ k: q.d.k, x0: q.x - w / 2, x1: q.x + w / 2, y0: top, y1: q.base, z: q.z });
      placeLabel(q.d.a, q.x, q.base, q, a);
    }
  }

  function drawInterior(q, w, h, top, a, t) {
    ctx.save();
    ctx.globalAlpha = a;
    ctx.beginPath();
    archPath(ctx, q.x, q.base, w, h);
    ctx.clip();
    const img = q.d.img;
    if (img) {
      ctx.fillStyle = '#2c3036';
      ctx.fill();
      if (img.complete && img.naturalWidth) {
        const sc = Math.max(w / img.naturalWidth, h / img.naturalHeight);
        const iw = img.naturalWidth * sc, ih = img.naturalHeight * sc;
        ctx.drawImage(img, q.x - iw / 2, top + (h - ih) / 2, iw, ih);
      }
    } else {
      // Writing: a little LCD of text, with a blinking cursor
      const lcd = ctx.createLinearGradient(0, top, 0, q.base);
      lcd.addColorStop(0, '#b4bda4');
      lcd.addColorStop(1, '#9ea88d');
      ctx.fillStyle = lcd;
      ctx.fill();
      ctx.fillStyle = 'rgba(38, 46, 34, .72)';
      const lh = Math.max(3, 15 * q.k), gap = lh * 0.42;
      let y = top + w * 0.62, n = 0;
      for (; y < q.base - lh * 1.5; y += lh, n++) {
        const lw = w * (n % 4 === 3 ? 0.32 : 0.58 + 0.1 * Math.sin(n * 2.3));
        ctx.fillRect(q.x - w * 0.34, y, lw, lh - gap);
      }
      if (Math.sin(t * 6) > 0) ctx.fillRect(q.x - w * 0.34, y, lh * 0.6, lh - gap);
    }
    // inset edge, so the doorway reads as cut into the metal
    ctx.lineWidth = Math.max(2, 10 * q.k);
    ctx.strokeStyle = 'rgba(0, 0, 0, .28)';
    ctx.beginPath();
    archPath(ctx, q.x, q.base, w, h);
    ctx.stroke();
    ctx.restore();
  }

  function placeLabel(a, x, y, q, opacity) {
    const front = Math.pow(clamp(q.cos, 0, 1), 6);
    const scale = 0.5 * (q.k / q.s) + 0.5 * q.k;
    a.style.transform = `translate(${x.toFixed(1)}px, ${(y + 18 * q.k).toFixed(1)}px) translateX(-50%) scale(${scale.toFixed(3)})`;
    // the far doorway's name would show through the nearer doorways: let it fade
    a.style.opacity = (opacity * smooth(-0.55, 0.1, q.cos)).toFixed(3);
    a.style.zIndex = String(Math.round(100 - q.z * 10));
    a.style.setProperty('--front', front.toFixed(3));
  }

  function hideLabels() { for (const d of DOORS) d.a.style.opacity = '0'; }

  function render() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, vw, vh);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const cmd of scene) {
      if (cmd.fn) cmd.fn();
      else drawBand(ctx, cmd);
    }
  }

  // ── Movement ──────────────────────────────────────────────────────────────
  // Moves between stops are timed tweens, in one continuous sweep: from the line
  // the band liquifies into the form and carries straight on into the rooms.
  function go(p) {
    p = clamp(p, 0, MAXP);
    target = p;
    if (reduceMotion) { P = p; tween = null; return; }
    const inLine = Math.abs(clamp(p, 0, 2) - clamp(P, 0, 2));
    const inRing = Math.abs(p - P) - inLine;
    tween = { from: P, to: p, dur: Math.max(0.3, inLine * 1.1 + inRing * 1.2), start: performance.now() };
  }

  function stepTween(now) {
    const e = (now - tween.start) / 1000 / tween.dur;
    if (e >= 1) { P = target; tween = null; return; }
    P = tween.from + (tween.to - tween.from) * easeSoft(e);
  }

  function nudge(d) {
    if (tween) { target = P; tween = null; }
    target = clamp(target + d, 0, MAXP);
  }

  // come to rest at a stop, leaning the way you were going
  function snap(dir) {
    let lo = 0, hi = MAXP;
    for (const s of STOPS) { if (s <= target) lo = s; if (s >= target) { hi = s; break; } }
    if (hi === lo) { go(lo); return; }
    const f = (target - lo) / (hi - lo);
    const lean = lo === 0 ? 0.03 : 0.12;   // into the rooms takes the lightest touch
    go(dir > 0 ? (f > lean ? hi : lo) : dir < 0 ? (f < 1 - lean ? lo : hi) : (f < 0.5 ? lo : hi));
  }

  function nextStop(dir) {
    const eps = 0.02;
    if (dir > 0) return STOPS.find((s) => s > target + eps) ?? MAXP;
    return [...STOPS].reverse().find((s) => s < target - eps) ?? 0;
  }

  const frontDoor = () => Math.round(clamp(target - 2, 0, MAXP - 2) / DOOR_STEP);

  function enter(k) {
    if (leaving) return;
    const href = DOORS[k].a.href;
    try { sessionStorage.setItem('lobby-door', String(k)); } catch (e) { /* storage unavailable */ }
    if (reduceMotion) { window.location.href = href; return; }
    tween = null;
    P = target = 2 + k * DOOR_STEP;
    leaving = { k, start: performance.now() };
    body.classList.add('leaving');
    setTimeout(() => { window.location.href = href; }, 640);
  }

  function chooseDoor(k) {
    if (P >= 1.9 && k === frontDoor() && !tween && Math.abs(P - target) < 0.1) enter(k);
    else go(2 + k * DOOR_STEP);
  }

  function tap(x, y) {
    if (target < 2) { go(2); return; }
    const hit = doorRects.filter((r) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1)
      .sort((a, b) => a.z - b.z)[0];
    if (hit) chooseDoor(hit.k);
  }

  // ── Frame ─────────────────────────────────────────────────────────────────
  let last = performance.now();
  let lastStage = -1;

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!leaving) {
      if (tween) stepTween(now);
      else {
        P += (target - P) * (1 - Math.exp(-dt * 7));
        if (Math.abs(target - P) < 0.0005) P = target;
      }
    }
    pxS += (px - pxS) * (1 - Math.exp(-dt * 3));
    pyS += (py - pyS) * (1 - Math.exp(-dt * 3));
    sheen.style.transform = `translateX(${(-pxS * 4).toFixed(2)}%)`;

    const t = now / 1000;
    const D = clamp(P - 1, 0, 1);
    const zoom = Math.pow(16, ease(D));
    const rot = clamp(P - 2, 0, MAXP - 2) / DOOR_STEP;
    let ringA = smooth(0.35, 0.9, D), grow = 0.55 + 0.45 * ease(D);
    if (leaving) {
      const l = clamp((now - leaving.start) / 700, 0, 1);
      grow *= Math.pow(9, ease(l));
      ringA *= 1 - smooth(0.55, 1, l);
    }

    scene = [];
    buildLine(t, 1 - smooth(0.45, 0.9, D), zoom, D * 0.8, D * 0.6);
    if (ringA > 0.002) buildRing(t, ringA, grow, rot); else { doorRects = []; hideLabels(); }
    render();

    body.classList.toggle('in-rooms', D > 0.6);
    const stage = P < 1.5 ? 0 : 1;
    if (stage !== lastStage) {
      lastStage = stage;
      hint.textContent = stage === 0
        ? 'Scroll, swipe or tap to enter'
        : 'Scroll or drag to turn · tap a doorway to enter';
      doorLinks.forEach((a) => { a.tabIndex = stage === 1 ? 0 : -1; });
    }
    requestAnimationFrame(frame);
  }

  // ── Input ─────────────────────────────────────────────────────────────────
  // One scroll gesture = one move. A mouse wheel or trackpad flick sends a
  // stream of events; the first decides where to go, the rest are absorbed
  // until the stream goes quiet.
  let wheelQuietTimer = 0, inGesture = false;
  window.addEventListener('wheel', (e) => {
    if (leaving) return;
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? vh : 1;
    const d = (Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * unit;
    clearTimeout(wheelQuietTimer);
    wheelQuietTimer = setTimeout(() => { inGesture = false; }, 220);
    if (inGesture || Math.abs(d) < 1) return;
    inGesture = true;
    // carry on from wherever the journey is heading
    const from = target;
    const dir = Math.sign(d);
    go(dir > 0 ? (STOPS.find((s) => s > from + 0.02) ?? MAXP)
               : ([...STOPS].reverse().find((s) => s < from - 0.02) ?? 0));
  }, { passive: true });

  let drag = null, lastDir = 0;
  window.addEventListener('pointerdown', (e) => {
    if (leaving || e.button !== 0 || e.target.closest('a, button')) return;
    drag = { x: e.clientX, y: e.clientY, start: tween ? P : target, moved: false };
  });
  window.addEventListener('pointermove', (e) => {
    px = (e.clientX / vw) * 2 - 1;
    py = (e.clientY / vh) * 2 - 1;
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) > 8) { drag.moved = true; tween = null; }
    if (drag.moved) {
      const d = Math.abs(dy) >= Math.abs(dx) ? -dy : -dx;   // swipe up or left = forward
      nudge(0);
      target = clamp(drag.start + (d / Math.min(vw, vh)) * 2.2, 0, MAXP);
      lastDir = Math.sign(d);
    }
  });
  window.addEventListener('pointerup', (e) => {
    if (!drag) return;
    if (!drag.moved) tap(e.clientX, e.clientY); else snap(lastDir);
    drag = null;
  });
  window.addEventListener('pointercancel', () => { if (drag) snap(lastDir); drag = null; });

  window.addEventListener('keydown', (e) => {
    if (leaving || e.metaKey || e.ctrlKey || e.altKey) return;
    switch (e.key) {
      case 'ArrowDown': case 'PageDown': case ' ': case 'ArrowRight':
        go(nextStop(1)); break;
      case 'ArrowUp': case 'PageUp': case 'ArrowLeft':
        go(nextStop(-1)); break;
      case 'Escape': case 'Home':
        go(0); break;
      case 'End':
        go(MAXP); break;
      case 'Enter':
        if (document.activeElement && document.activeElement.closest('a, button')) return;
        if (target >= 2) enter(frontDoor()); else go(2);
        break;
      default: return;
    }
    e.preventDefault();
  });

  // doorway names are real links: the front one opens its room, any other turns to face it
  doorLinks.forEach((a, k) => {
    a.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      chooseDoor(k);
    });
    a.addEventListener('focus', () => { if (target >= 1.5) go(2 + k * DOOR_STEP); });
  });

  // coming back from a room: stand in front of the doorway you left through
  function restore() {
    let k = null;
    try { k = sessionStorage.getItem('lobby-door'); } catch (e) { /* storage unavailable */ }
    if (k !== null && DOORS[Number(k)]) { tween = null; P = target = 2 + Number(k) * DOOR_STEP; }
  }
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) { leaving = null; body.classList.remove('leaving'); restore(); }
  });

  let resizeTimer = 0;
  window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(resize, 80); });
  resize();
  restore();
  requestAnimationFrame(frame);
})();
