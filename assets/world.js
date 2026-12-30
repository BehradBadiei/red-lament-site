/* The living world behind the page. Everything is drawn in the pixels of the game on one fixed canvas:
   sky, sun, clouds and three depths of the village, then the road with Aldric, then dark shapes close to the eye.
   Scrolling is running: he moves as fast as the page moves, and stands still when it does.
   When a chapter begins, its place burns into view out of the sun, along the same dither the game uses.

   What a chapter looks like is written in the page itself:
     data-mood     the place (a name of world.data.js)
     data-sun      where the sun stands: across (0 = where reading begins), down; data-sun-tall the same for upright screens
     data-hero     where Aldric runs, across;                                    data-hero-tall
     data-ground   how far down the road lies
     data-low      how much lower the far, middle and near rows stand, so that more of the sky is seen
     data-dim      how much the place steps back behind the text (0..1)
     data-cue      what he does when he has come to rest: "fight" or "kneel"  */
(function () {
  "use strict";
  var D = window.WORLD_DATA, html = document.documentElement, canvas = document.getElementById("world");
  if (!D || !canvas || !canvas.getContext) return;
  var out = canvas.getContext("2d", { alpha: false });
  function layer() { return document.createElement("canvas").getContext("2d"); }
  var A = layer(), B = layer(), F = layer(), T = layer(), M = layer(), R = layer();
  var W = 0, H = 0, U = 1;                                             // the picture in game pixels; one of them in css pixels
  var RUN = D.aldric.run.v || 215, WALK = D.aldric.walk.v || 60;

  // ---------------------------------------------------------------- pictures
  var pics = {};
  function pic(n) {
    if (!pics[n]) {
      var im = new Image();
      pics[n] = im;
      im.ready = new Promise(function (ok) { im.onload = function () { im.ok = true; ok(); }; im.onerror = function () { ok(); }; });
      im.src = "assets/world/" + n + ".webp";
    }
    return pics[n];
  }
  function partFile(m, p) { return D.moods[m][p].file || m + "_" + p; }
  function moodReady(m) { return Promise.all(Object.keys(D.moods[m]).map(function (p) { return pic(partFile(m, p)).ready; })); }

  var LOOK = {
    pyre_plaza: { tint: "96,14,18", much: 0.2, air: "ember", n: 46 },
    moon_ravine: { tint: "66,26,96", much: 0.34, air: "ember", n: 24 },
    cinderworks: { tint: "120,52,14", much: 0.18, air: "ember", n: 64 },
    pale_ash: { tint: "128,122,130", much: 0.24, air: "snow", n: 70 },
    eclipse: { tint: "26,5,12", much: 0.4, air: "ember", n: 30 },
    dawn_smoke: { tint: "132,92,96", much: 0.2, air: "ash", n: 40 }
  };

  // ---------------------------------------------------------------- small tools
  var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(function (v) { return (v + 0.5) / 16; });
  function mod(a, n) { return ((a % n) + n) % n; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function mix(a, b, k) { return a + (b - a) * k; }
  function toward(a, b, rate, s) { return b + (a - b) * Math.exp(-rate * s); }
  function hash(n) { var v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }
  function still() { return html.hasAttribute("data-still"); }
  function rtl() { return html.dir === "rtl"; }

  /** A round light in four dithered steps, drawn once. */
  function lamp(r, rgb, top) {
    var c = layer(), n = r * 2, im, x, y, i, v;
    c.canvas.width = c.canvas.height = n;
    im = c.createImageData(n, n);
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
      v = 1 - Math.sqrt((x - r + 0.5) * (x - r + 0.5) + (y - r + 0.5) * (y - r + 0.5)) / r;
      v = v <= 0 ? 0 : v * v * (3 - 2 * v) * 5;
      v = Math.min(4, Math.floor(v + BAYER[(x & 3) + 4 * (y & 3)])) / 4;
      i = (x + y * n) * 4;
      im.data[i] = rgb[0]; im.data[i + 1] = rgb[1]; im.data[i + 2] = rgb[2]; im.data[i + 3] = v * top * 255;
    }
    c.putImageData(im, 0, 0);
    return c.canvas;
  }
  var TORCH = lamp(92, [255, 255, 255], 0.86), WARM = lamp(74, [255, 132, 44], 0.2), FLAME = lamp(44, [255, 140, 50], 0.42), GLOOM = lamp(120, [255, 60, 34], 0.16);

  // ---------------------------------------------------------------- the chapters
  var stops = [], marks = [], cur = -1;
  function pair(v, d) { return v ? v.split(",").map(Number) : d; }
  function measure() {
    var vh = innerHeight, y0 = scrollY, tall = W < H * 0.95, r;
    stops = [];
    Array.prototype.forEach.call(document.querySelectorAll("[data-mood]"), function (e) {
      var d = e.dataset, box = e.closest("[data-journey]"), s = { el: e, mood: d.mood };
      s.sun = pair(tall && d.sunTall || d.sun, [0.6, 0.3]);
      s.hero = Number(tall && d.heroTall || d.hero || 0.6);
      s.ground = Number(d.ground || 0.84);
      s.dim = Number(tall && d.dimTall || d.dim || 0);
      s.low = pair(tall && d.lowTall || d.low, [0, 0, 0]);
      s.cue = d.cue || "";
      if (box && !still()) {
        var all = box.querySelectorAll("[data-mood]"), i = Array.prototype.indexOf.call(all, e);
        r = box.getBoundingClientRect();
        var way = r.height - vh, part = way / all.length;
        s.from = r.top + y0 + part * i - (i ? 0 : vh * 0.45);
        s.rest = r.top + y0 + part * (i + 0.5);
      } else {
        r = e.getBoundingClientRect();
        s.from = r.top + y0 - vh * 0.55;
        s.rest = r.top + y0;
      }
      stops.push(s);
    });
    if (stops.length) stops[0].from = -1e9;
    var logo = document.getElementById("logo");
    if (logo && stops.length) {                                        // on the first screen the sun stands behind the sword of the mark
      r = logo.getBoundingClientRect();
      stops[0].sun = [(r.left + r.width / 2) / innerWidth, (r.top + y0 + r.height * 84 / 236) / innerHeight];
      if (rtl()) stops[0].sun[0] = 1 - stops[0].sun[0];
    }
    // things that stand at one place of the way: [chapter, name, where on the picture when the chapter is at rest, in front of him?]
    marks = [];
    [[1, "hanging_cages", 0.98], [2, "arch_ruin", 1.08], [3, "statue_mourner", 0.86], [3, "candles_prop", 0.78], [3, "statue_angel", 1.5], [4, "spiked_fence", 0.6], [4, "spiked_fence", 0.88], [5, "village_gate", 0.7], [6, "shrine", 0.94]].forEach(function (m) {
      var s = stops[m[0]];
      if (s) marks.push({ n: m[1], x: s.rest * K() + m[2] * W, half: D.props[m[1]][2] / 2 });
    });
    crows.forEach(function (c, i) { var m = marks[[0, 2, 7][i % 3]]; if (m && c.s === 0) { c.x = m.x - 60 + (i * 37 % 90); c.y = 0; } });
  }
  function K() { return 0.9 / U; }                                      // the road goes by a little slower than the text
  function stopAt(y) { var i = 0; while (i + 1 < stops.length && y >= stops[i + 1].from) i++; return i; }

  // ---------------------------------------------------------------- state
  var X = 0, auto = 0, v = 0, t = 0, sunX = 0.5, sunY = 0.3, gy = 0.84, heroX = 0.2, dim = 0, low = [0, 0, 0], tint = [96, 14, 18, 0.2], look = LOOK.pyre_plaza;
  var mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, px: -999, py: -999, a: 0, ta: 0 };
  var him = { n: "run", f: 0, ms: 0, dir: 1, rest: 0, cue: "", done: "" };
  var now = null, burn = null, want = null, field = null, noise = null;
  var bits = [], sparks = [], crows = [], drops = [];
  for (var i = 0; i < 9; i++) crows.push({ x: -9999, y: 0, s: 0, t: hash(i) * 3, f: 0, vx: 0, vy: 0, i: i });

  // ---------------------------------------------------------------- size
  function size() {
    var dpr = window.devicePixelRatio || 1, w = html.clientWidth, h = canvas.parentNode.getBoundingClientRect().height || innerHeight;
    var s = Math.max(1, Math.ceil(Math.max(w * dpr / 560, h * dpr / 372)));
    var nw = Math.ceil(w * dpr / s), nh = Math.ceil(h * dpr / s);
    U = s / dpr;
    canvas.style.width = nw * U + "px";
    canvas.style.height = nh * U + "px";
    if (nw !== W || nh !== H) {
      W = nw; H = nh;
      canvas.width = W; canvas.height = H;
      [A, B, F, T, M, R].forEach(function (c) { c.canvas.width = W; c.canvas.height = H; c.imageSmoothingEnabled = false; });
      out.imageSmoothingEnabled = false;
      noise = null;
      if (burn) { now = burn.to; burn = null; }
      while (bits.length < 80) bits.push({ x: Math.random(), y: Math.random(), z: 0.4 + Math.random(), s: Math.random() });
    }
    measure();
  }

  // ---------------------------------------------------------------- one place
  /** The rows of a place are laid so that the sun stands in a gap between the houses when the chapter is at rest. */
  var laid = {};
  function lay(m) {
    var s = stops[cur] || stops[0], tall = cur > 0 && !still();
    laid[m] = { from: tall ? s.rest * K() + auto : X + auto, sun: s.sun[0] };
  }
  function loopRow(c, im, x, y) {
    var w = im.naturalWidth;
    for (x = -mod(Math.round(x), w); x < W; x += w) c.drawImage(im, x, y);
  }
  function drawPlace(c, m) {
    var d = D.moods[m], g = Math.round(gy * H), at = laid[m] || (lay(m), laid[m]), xw = X + auto - at.from, mx = (mouse.x - 0.5) * 26, my = (mouse.y - 0.5) * 10, im, p, y, o;
    c.globalAlpha = 1;
    c.fillStyle = "#0a0709";
    c.fillRect(0, 0, W, H);
    ["sky", "body", "clouds", "far", "mid", "near"].forEach(function (n) {
      p = d[n];
      if (!p) return;
      im = pic(partFile(m, n));
      if (!im.ok) return;
      if (n === "body") {
        var sx = Math.round(sunX * W - mx * 0.05), sy = Math.round(sunY * H - my * 0.1);
        c.globalAlpha = 0.6 + 0.4 * Math.sin(t * 0.9);
        c.drawImage(GLOOM, sx - 120, sy - 120);
        c.globalAlpha = 1;
        c.drawImage(im, sx - p.cx, sy - p.cy);
        return;
      }
      y = g + p.y - Math.round(my * p.k) + Math.round(n === "far" ? low[0] : n === "mid" ? low[1] : n === "near" ? low[2] : 0);
      o = xw * p.k + mx * p.k + (p.ax !== undefined ? p.ax - W * 0.62 : p.gap !== undefined ? p.gap - W * at.sun : 0) + (n === "clouds" ? t * 7 : 0);
      if (n === "sky" && y > 0) c.drawImage(im, 0, 0, im.naturalWidth, 1, 0, 0, W, y + 1);
      loopRow(c, im, o, y);
    });
  }

  // ---------------------------------------------------------------- the burning edge between two places
  function makeNoise() {
    var grid = [], cell = [26, 9], x, y, q, n = new Float32Array(W * H);
    function val(g, c, x, y) {
      var gx = Math.floor(x / c), gy2 = Math.floor(y / c), fx = x / c - gx, fy = y / c - gy2;
      fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
      function at(a, b) { return hash(a * 13.7 + b * 71.3 + g * 5.1); }
      return mix(mix(at(gx, gy2), at(gx + 1, gy2), fx), mix(at(gx, gy2 + 1), at(gx + 1, gy2 + 1), fx), fy);
    }
    for (q = 0; q < 2; q++) {                                          // on a coarse grid first: the hash is not cheap
      grid.push([]);
      var cw = Math.ceil(W / 3) + 2, ch = Math.ceil(H / 3) + 2;
      for (y = 0; y < ch; y++) for (x = 0; x < cw; x++) grid[q].push(val(q, cell[q], x * 3, y * 3));
    }
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      var i2 = ((y / 3) | 0) * (Math.ceil(W / 3) + 2) + ((x / 3) | 0);
      n[x + y * W] = grid[0][i2] * 0.68 + grid[1][i2] * 0.32;
    }
    return n;
  }
  function start(to, ms) {
    if (!noise) noise = makeNoise();
    if (!field || field.length !== W * H) field = new Float32Array(W * H);
    var sx = sunX * W, sy = sunY * H, far = Math.hypot(Math.max(sx, W - sx), Math.max(sy, H - sy)), x, y, i2;
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      i2 = x + y * W;
      field[i2] = Math.hypot(x - sx, y - sy) / far * 0.72 + noise[i2] * 0.24 + BAYER[(x & 3) + 4 * (y & 3)] * 0.04;
    }
    lay(to);
    burn = { to: to, k: 0, ms: ms };
  }
  var maskData = null, rimData = null;
  function burnMask(k) {
    if (!maskData || maskData.width !== W || maskData.height !== H) { maskData = M.createImageData(W, H); rimData = R.createImageData(W, H); }
    var m = maskData.data, r = rimData.data, n = W * H, a, i2, q;
    for (i2 = 0, q = 0; i2 < n; i2++, q += 4) {
      a = k - field[i2];
      m[q + 3] = a > 0 ? 255 : 0;
      if (a > 0 && a < 0.06) {
        r[q + 3] = 255;
        if (a < 0.014) { r[q] = 255; r[q + 1] = 232; r[q + 2] = 158; }
        else if (a < 0.032) { r[q] = 246; r[q + 1] = 128; r[q + 2] = 40; }
        else { r[q] = 122; r[q + 1] = 22; r[q + 2] = 16; }
      } else r[q + 3] = 0;
    }
    M.putImageData(maskData, 0, 0);
    R.putImageData(rimData, 0, 0);
  }

  // ---------------------------------------------------------------- the road
  var ROW = ["lantern_post", "grave_cross", "wall_ruin", "rubble", "dead_tree", "grave_cross_iron", "arch_ruin", "tombstone", "gallows", "rubble_large", "lantern_post", "column_broken"];
  var lights = [];
  function prop(n, x, g) {
    var a = D.props[n], im = pic("props"), l = D.light[n], q = D.props[n + "_glow"];
    var left = Math.round(x - a[2] / 2), top = g + 3 - a[3];
    if (left > W || left + a[2] < 0) return;
    F.drawImage(im, a[0], a[1], a[2], a[3], left, top, a[2], a[3]);
    if (q || l) lights.push([left, top, q, l, x]);
  }
  function road() {
    var g = Math.round(gy * H), im = pic("ground"), d = D.ground, mx = (mouse.x - 0.5) * 26, off = X + auto + mx, n, x, sx, ok;
    F.globalCompositeOperation = "source-over";
    F.clearRect(0, 0, W, H);
    lights.length = 0;
    if (pic("props").ok) {
      for (n = Math.floor((off - 160) / 232); n < (off + W + 160) / 232; n++) {
        x = n * 232 + hash(n) * 96;
        ok = marks.every(function (m) { return Math.abs(x - auto - m.x) > m.half + 128; });
        if (ok) prop(ROW[mod(n, ROW.length)], x - off, g);
      }
      marks.forEach(function (m) { prop(m.n, m.x - X - mx, g); });
    }
    if (im.ok) {
      for (sx = -mod(Math.round(off), d.w); sx < W; sx += d.w) F.drawImage(im, sx, g - d.line);
      F.fillStyle = "#0a0709";
      F.fillRect(0, g - d.line + d.h, W, H);
    }
    birds(g, off);
    aldric(g);
    F.globalCompositeOperation = "source-atop";
    F.fillStyle = "rgba(" + tint.slice(0, 3).map(Math.round).join() + "," + tint[3].toFixed(3) + ")";
    F.fillRect(0, 0, W, H);
  }
  function aldric(g) {
    var a = D.aldric[him.n], im = pic("aldric"), x = Math.round(heroX * W);
    if (!im.ok) return;
    F.fillStyle = "rgba(4,2,4,0.5)";
    F.fillRect(x - 20, g, 40, 2);
    F.fillRect(x - 14, g + 2, 28, 1);
    F.save();
    F.translate(x, g + 1);
    if (him.dir < 0) F.scale(-1, 1);
    F.drawImage(im, him.f * a.w, a.y, a.w, a.h, -a.ax, -a.ay, a.w, a.h);
    F.restore();
  }
  function birds(g, off) {
    var im = pic("crow"), x;
    if (!im.ok) return;
    crows.forEach(function (c) {
      x = Math.round(c.x - X - (mouse.x - 0.5) * 26);
      if (x < -20 || x > W + 20 || c.y < -H) return;
      F.save();
      F.translate(x, Math.round(g + c.y));
      if (c.vx < 0 || (!c.s && c.i % 2)) F.scale(-1, 1);
      F.drawImage(im, c.f * 16, 0, 16, 12, -8, -11, 16, 12);
      F.restore();
    });
  }

  // ---------------------------------------------------------------- what he does
  function pose(n) { him.n = n; him.f = 0; him.ms = 0; }
  function moveHim(s) {
    var a = D.aldric[him.n], sp = Math.abs(v), dt = s * 1000, moving = sp > (him.n === "run" || him.n === "walk" ? 9 : 16);
    if (moving) {
      him.rest = 0;
      him.dir = v > 0 ? 1 : -1;
      var gait = sp > 96 ? "run" : "walk";
      if (him.n !== gait) { var f = him.n === "run" || him.n === "walk" ? him.f % D.aldric[gait].ms.length : 0; pose(gait); him.f = f; }
      dt *= clamp(sp / (gait === "run" ? RUN : WALK), 0.55, 1.9);
    } else {
      him.rest += s;
      if (him.n === "run") pose("run_stop");
      else if (him.n === "walk") pose("idle");
      if (him.n === "idle" && him.rest > 0.45 && him.cue && him.done !== him.cue) {
        him.done = him.cue;
        him.dir = 1;
        pose(him.cue === "fight" ? "attack1" : "pray");
      }
    }
    a = D.aldric[him.n];
    him.ms += dt;
    while (him.ms >= a.ms[him.f]) {
      him.ms -= a.ms[him.f];
      if (him.n === "pray") {                                          // down, and then he breathes until the page moves again
        if (him.f < 3) him.f++;
        else { him.breath = (him.breath || 0) + 1; var q = him.breath % 14; him.f = 3 + (q < 7 ? q : 14 - q); him.ms -= 60; }
        continue;
      }
      him.f++;
      if (him.f >= a.ms.length) {
        him.f = 0;
        if (him.n === "attack1") pose("attack2");
        else if (him.n === "attack2") pose("attack3");
        else if (him.n !== "run" && him.n !== "walk" && him.n !== "idle") pose("idle");
        a = D.aldric[him.n];
      }
    }
  }
  function moveBirds(s) {
    var hx = X + heroX * W;
    crows.forEach(function (c) {
      c.t += s;
      if (c.s === 0) {
        c.f = c.t % 3.1 < 0.25 ? 1 : c.t % 5.3 < 0.2 ? 2 : 0;
        if (Math.abs(c.x - hx) < 88 && Math.abs(v) > 20) { c.s = 1; c.vx = (v > 0 ? 1 : -1) * (50 + hash(c.i) * 70); c.vy = -46 - hash(c.i + 4) * 40; c.t = hash(c.i + 9); }
      } else {
        c.f = 3 + Math.floor(c.t * 11) % 4;
        c.x += c.vx * s;
        c.y += c.vy * s;
        c.vy -= 14 * s;
        if (c.y < -H - 30) { c.s = 0; measure(); }
      }
    });
  }

  // ---------------------------------------------------------------- the air
  function air(s) {
    var kind = look.air, n = Math.min(bits.length, look.n), i2, b, x, y, life, a;
    for (i2 = 0; i2 < n; i2++) {
      b = bits[i2];
      b.x -= (v * 0.7 * b.z + (kind === "snow" ? 14 : -6)) * s / W;
      b.y += (kind === "ember" ? -(12 + 26 * b.s) : kind === "snow" ? 16 + 20 * b.z : 7 + 8 * b.z) * s / H;
      b.x = mod(b.x + Math.sin(t * 1.3 + i2) * 0.0004, 1);
      b.y = mod(b.y, 1);
      x = Math.round(b.x * W);
      y = Math.round(b.y * H);
      if (kind === "ember") {
        life = 1 - b.y;
        a = Math.min(1, b.y * 1.5, life * 6) * (0.55 + 0.45 * Math.sin(t * (3 + b.s * 5) + i2));
        if (a < 0.16) continue;
        out.fillStyle = "rgba(255," + Math.round(90 + 130 * b.s) + ",46," + a.toFixed(2) + ")";
      } else out.fillStyle = kind === "snow" ? "rgba(226,222,230," + (0.35 + 0.5 * b.s).toFixed(2) + ")" : "rgba(170,146,146,0.55)";
      out.fillRect(x, y, b.z > 1.15 ? 2 : 1, b.z > 1.15 && kind !== "ash" ? 2 : 1);
    }
    for (i2 = sparks.length - 1; i2 >= 0; i2--) {
      b = sparks[i2];
      b.l -= s;
      if (b.l <= 0) { sparks.splice(i2, 1); continue; }
      b.vy += 30 * s;
      b.vx *= 1 - 1.4 * s;
      b.x += (b.vx + Math.sin(t * 9 + i2) * 8) * s;
      b.y += b.vy * s;
      a = b.l / b.m;
      out.fillStyle = a > 0.66 ? "#ffe7a6" : a > 0.33 ? "#f58a2c" : "#8f1f16";
      out.fillRect(Math.round(b.x), Math.round(b.y), a > 0.5 ? 2 : 1, a > 0.5 ? 2 : 1);
    }
  }

  // ---------------------------------------------------------------- dark shapes close to the eye
  var NEAR = [["branch", 0], ["crosses", 86], ["chains", 0], ["railing", 82], ["branch", 0], ["rocks", 96], ["chains", 0], ["crosses", 74], ["railing", 70]];
  function front() {
    var im = pic("front"), off = X * 1.5 + auto * 1.5 + (mouse.x - 0.5) * 60, n, x, a, q;
    if (!im.ok) return;
    for (n = Math.floor((off - 300) / 430); n < (off + W + 40) / 430; n++) {
      q = NEAR[mod(n, NEAR.length)];
      a = D.front[q[0]];
      x = Math.round(n * 430 + hash(n + 40) * 120 - off);
      if (q[1]) out.drawImage(im, a[0], a[1], a[2], a[3], x, H - q[1] + Math.round((mouse.y - 0.5) * 8), a[2], a[3]);
      else out.drawImage(im, a[0], a[1], a[2], a[3], x, (q[0] === "chains" ? -110 : -64) + Math.round(Math.sin(t * 0.8 + n) * 2), a[2], a[3]);
    }
  }

  // ---------------------------------------------------------------- one picture
  function step(s) {
    var y = scrollY, calm = still(), n = stopAt(y), st = stops[n], k, x, dx, g;
    if (!st) return;
    t += calm ? 0 : s;
    if (n !== cur) { cur = n; him.cue = st.cue; him.done = ""; }
    if (st.mood !== want) { want = st.mood; choose(); }
    // the way
    x = (calm ? st.rest : y) * K();
    if (calm || Math.abs(x - X) > 2600) { dx = 0; X = x; } else { dx = X; X = toward(X, x, 10, s); if (Math.abs(x - X) < 0.02) X = x; dx = X - dx; }
    k = calm ? 0 : RUN * clamp(1 - y / (innerHeight * 0.4), 0, 1);
    auto += k * s;
    v = calm ? 0 : toward(v, s > 0 ? clamp(dx / s + k, -900, 900) : 0, 14, s);
    // the picture settles into the new chapter
    g = calm ? 99 : 1.9;
    sunX = toward(sunX, st.sun[0], g, s || 1); sunY = toward(sunY, st.sun[1], g, s || 1);
    gy = toward(gy, st.ground, g, s || 1); heroX = toward(heroX, st.hero, g, s || 1); dim = toward(dim, st.dim, calm ? 99 : 3.2, s || 1);
    for (x = 0; x < 3; x++) low[x] = toward(low[x], st.low[x], g, s || 1);
    look = LOOK[st.mood];
    k = look.tint.split(",");
    for (x = 0; x < 3; x++) tint[x] = toward(tint[x], Number(k[x]), calm ? 99 : 3, s || 1);
    tint[3] = toward(tint[3], look.much, calm ? 99 : 3, s || 1);
    mouse.x = toward(mouse.x, calm ? 0.5 : mouse.tx, 4, s); mouse.y = toward(mouse.y, calm ? 0.5 : mouse.ty, 4, s); mouse.a = toward(mouse.a, calm ? 0 : mouse.ta, 6, s);
    if (calm) { if (him.n !== "idle") pose("idle"); him.dir = 1; } else { moveHim(s); moveBirds(s); }

    out.setTransform(1, 0, 0, 1, 0, 0);
    out.globalAlpha = 1;
    out.globalCompositeOperation = "source-over";
    if (rtl()) out.setTransform(-1, 0, 0, 1, W, 0);                    // he runs in the direction in which one reads
    if (now) { drawPlace(A, now); out.drawImage(A.canvas, 0, 0); } else { out.fillStyle = "#0a0709"; out.fillRect(0, 0, W, H); }
    if (burn) {
      burn.k += s * 1000 / burn.ms;
      k = clamp(burn.k, 0, 1);
      drawPlace(B, burn.to);
      burnMask((k * k * 0.35 + k * 0.65) * 1.08);
      B.globalCompositeOperation = "destination-in";
      B.drawImage(M.canvas, 0, 0);
      B.globalCompositeOperation = "source-over";
      out.drawImage(B.canvas, 0, 0);
      out.drawImage(R.canvas, 0, 0);
      if (burn.k >= 1) { now = burn.to; burn = null; choose(); }
    }
    var px = mouse.px / U, py = mouse.py / U;
    if (rtl()) px = W - px;
    if (dim > 0.01) {                                                  // the place steps back behind the text; the torch in the hand of the reader shows it
      T.globalCompositeOperation = "copy";
      T.fillStyle = "rgba(10,7,9," + dim.toFixed(3) + ")";
      T.fillRect(0, 0, W, H);
      if (mouse.a > 0.02) { T.globalCompositeOperation = "destination-out"; T.globalAlpha = mouse.a; T.drawImage(TORCH, Math.round(px) - 92, Math.round(py) - 92); T.globalAlpha = 1; }
      out.drawImage(T.canvas, 0, 0);
    }
    road();
    k = now || burn ? 1 : 0;
    if (!now && burn) k = clamp((burn.k - 0.35) * 2, 0, 1);
    out.globalAlpha = k;
    out.drawImage(F.canvas, 0, 0);
    if (dim > 0.01) { out.globalAlpha = 0.55; out.drawImage(T.canvas, 0, 0); }
    out.globalCompositeOperation = "lighter";
    lights.forEach(function (l) {
      var f = calm ? 0.9 : 0.74 + 0.2 * Math.sin(t * 7.3 + l[4] * 0.1) * Math.sin(t * 4.1 + 1) + 0.06 * Math.sin(t * 23), q = l[2];
      out.globalAlpha = k * f * (1 - dim * 0.4);
      if (l[3]) out.drawImage(FLAME, l[0] + l[3][0] - 44, l[1] + l[3][1] - 44);
      out.globalAlpha *= 0.8;
      if (q) out.drawImage(pic("props"), q[0], q[1], q[2], q[3], l[0], l[1], q[2], q[3]);
    });
    if (mouse.a > 0.02) { out.globalAlpha = mouse.a; out.drawImage(WARM, Math.round(px) - 74, Math.round(py) - 74); }
    out.globalCompositeOperation = "source-over";
    out.globalAlpha = k;
    if (!calm) air(s);
    front();
    out.globalAlpha = 1;
  }

  /** The next place, as soon as its pictures are here. */
  function choose() {
    var m = want;
    if (burn) { if (burn.to !== m) burn.ms = Math.min(burn.ms, 420); return; }
    if (now === m) return;
    moodReady(m).then(function () {
      if (want !== m || burn || now === m) return;
      if (still()) { now = m; lay(m); once(); } else start(m, now ? 1250 : 1700);
    });
  }

  // ---------------------------------------------------------------- time
  var on = 0, last = 0;
  function tick(ms) {
    on = 0;
    var s = last ? Math.min(0.05, (ms - last) / 1000) : 0.016;
    last = ms;
    step(s);
    go();
  }
  function go() { if (!on && !document.hidden && !still()) on = requestAnimationFrame(tick); else if (!on) last = 0; }
  function once() { if (still()) requestAnimationFrame(function () { step(0); }); }

  addEventListener("scroll", once, { passive: true });
  document.addEventListener("visibilitychange", go);
  addEventListener("trl-still", function () { measure(); if (burn) { now = burn.to; burn = null; } choose(); once(); go(); });
  addEventListener("trl-lang", function () { measure(); once(); });
  if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
    addEventListener("pointermove", function (e) { mouse.tx = e.clientX / innerWidth; if (rtl()) mouse.tx = 1 - mouse.tx; mouse.ty = e.clientY / innerHeight; mouse.px = e.clientX; mouse.py = e.clientY; mouse.ta = 1; }, { passive: true });
    document.addEventListener("pointerleave", function () { mouse.ta = 0; });
  }

  window.WORLD = {
    /** Embers from a place of the window (css pixels). */
    burst: function (x, y, n, wide) {
      if (still()) return;
      for (var i2 = 0; i2 < n && sparks.length < 260; i2++) {
        var m = 0.5 + Math.random() * 0.9, q = (x + (Math.random() - 0.5) * (wide || 0)) / U;
        sparks.push({ x: rtl() ? W - q : q, y: y / U, vx: (Math.random() - 0.5) * 70, vy: -30 - Math.random() * 80, l: m, m: m });
      }
    },
    measure: function () { measure(); once(); },
    state: function () { return { W: W, H: H, U: U, X: X, auto: auto, v: v, now: now, burn: burn && burn.to, stop: cur, him: him.n, stops: stops.map(function (s) { return [s.mood, Math.round(s.from), Math.round(s.rest)]; }) }; },
    step: step
  };

  size();
  new ResizeObserver(size).observe(html);
  addEventListener("resize", size);
  addEventListener("load", function () { measure(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { measure(); });
  heroX = stops.length ? stops[0].hero : 0.2;
  if (stops.length) { sunX = stops[0].sun[0]; sunY = stops[0].sun[1]; gy = stops[0].ground; low = stops[0].low.slice(); X = scrollY * K(); }
  ["ground", "aldric", "props"].forEach(pic);
  Promise.all([pic("ground").ready, pic("aldric").ready]).then(function () {
    go();
    once();
    pic("front"); pic("crow");
    // the other places are fetched one after the other, in the order in which they come
    stops.reduce(function (p, s) { return p.then(function () { return moodReady(s.mood); }); }, Promise.resolve());
  });
})();
