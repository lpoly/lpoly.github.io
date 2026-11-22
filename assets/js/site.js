// Home page band graphic. Decorative only.
// Two graphics are available; choose one with data-graphic on the .band element:
//   data-graphic="orbits"    (default) tilted orbits with bodies moving along them
//   data-graphic="contours"  a contour map with a point descending to the nearest minimum
(function () {
  var band = document.querySelector('.band');
  if (!band) return;
  var mode = band.getAttribute('data-graphic') === 'contours' ? 'contours' : 'orbits';
  var canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  band.insertBefore(canvas, band.firstChild);
  var ctx = canvas.getContext('2d');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var INK = '#f4f1e8', BLUE = '132,166,255';
  var W = 0, H = 0, S = 170, dots = [], t = 40, last = 0, raf = 0, visible = true;
  var cache = null, ball = null, wells = [];

  // Stable pseudo-random value in [0, 1) for a number.
  function hash(k) { var x = Math.sin(k * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var strip = band.querySelector('.strip');
    W = band.clientWidth;
    H = band.clientHeight;
    S = strip ? strip.offsetHeight : 170;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var n = Math.max(14, Math.round(W * H / 26000));
    dots = [];
    for (var i = 0; i < n; i++) {
      dots.push({ x: Math.random() * W, y: Math.random() * H, r: 0.6 + Math.random() * 1.2,
        a: 0.12 + Math.random() * 0.25, v: 0.5 + Math.random() });
    }
    cache = null;
    ball = null;
    draw(0);
  }

  // Sparse field of slowly drifting particles.
  function drawDots(dt) {
    for (var i = 0; i < dots.length; i++) {
      var d = dots[i];
      d.x -= 5 * d.v * dt;
      if (d.x < -4) { d.x = W + 4; d.y = Math.random() * H; }
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, 6.2832);
      ctx.fillStyle = 'rgba(' + BLUE + ',' + d.a.toFixed(2) + ')';
      ctx.fill();
    }
  }

  // ---------- orbits ----------
  function orbits() {
    var cx = W * 0.5 + Math.min(W * 0.22, 300), cy = S * 0.62;
    var radii = [70, 130, 205, 300, 420, 570];
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.2);
    for (var i = 0; i < radii.length; i++) {
      var rx = radii[i], ry = rx * 0.24;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, 6.2832);
      ctx.strokeStyle = 'rgba(' + BLUE + ',' + (0.5 - i * 0.055).toFixed(2) + ')';
      ctx.lineWidth = 1;
      ctx.stroke();
      var ang = i * 2.1 + t * 9 / Math.pow(rx, 1.15);
      ctx.beginPath();
      ctx.arc(Math.cos(ang) * rx, Math.sin(ang) * ry, i % 2 ? 2.6 : 3.4, 0, 6.2832);
      ctx.fillStyle = INK;
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, 6.2832);
    ctx.fillStyle = INK;
    ctx.fill();
    ctx.restore();
    // Fade the orbits out below the strip so they do not run behind the text.
    ctx.globalCompositeOperation = 'destination-out';
    var m = ctx.createLinearGradient(0, S - 24, 0, S + 40);
    m.addColorStop(0, 'rgba(0,0,0,0)');
    m.addColorStop(1, 'rgba(0,0,0,0.88)');
    ctx.fillStyle = m;
    ctx.fillRect(0, S - 24, W, H);
    ctx.globalCompositeOperation = 'source-over';
  }

  // ---------- contours ----------
  function f(x, y) {
    var v = 0.0009 * (y - S * 0.5) * (y - S * 0.5) / S;
    for (var i = 0; i < wells.length; i++) {
      var w = wells[i], dx = (x - w.x) / w.sx, dy = (y - w.y) / w.sy;
      v += w.a * Math.exp(-0.5 * (dx * dx + dy * dy));
    }
    return v;
  }

  function buildContours() {
    wells = [];
    var n = Math.max(3, Math.round(W / 210)), i;
    for (i = 0; i < n; i++) {
      wells.push({ x: (i + 0.2 + 0.6 * hash(i + 1)) * W / n, y: S * (0.25 + 0.55 * hash(i + 9)),
        sx: 70 + 80 * hash(i + 21), sy: 34 + 30 * hash(i + 33),
        a: (hash(i + 47) < 0.68 ? -1 : 0.8) * (0.5 + 0.5 * hash(i + 55)) });
    }
    var c = 9, cols = Math.ceil(W / c) + 1, rows = Math.ceil((S + 30) / c) + 1, g = [], lo = 1e9, hi = -1e9, x, y;
    for (y = 0; y < rows; y++) {
      g.push([]);
      for (x = 0; x < cols; x++) { var v = f(x * c, y * c); g[y].push(v); if (v < lo) lo = v; if (v > hi) hi = v; }
    }
    var off = document.createElement('canvas'), dpr = Math.min(window.devicePixelRatio || 1, 2);
    off.width = canvas.width;
    off.height = canvas.height;
    var o = off.getContext('2d');
    o.setTransform(dpr, 0, 0, dpr, 0, 0);
    o.lineWidth = 1;
    function at(a, b, L) { return (L - a) / (b - a); }
    for (var k = 1; k < 12; k++) {
      var L = lo + (hi - lo) * k / 12;
      o.strokeStyle = 'rgba(' + BLUE + ',' + (0.2 + 0.3 * (1 - k / 12)).toFixed(2) + ')';
      o.beginPath();
      for (y = 0; y < rows - 1; y++) for (x = 0; x < cols - 1; x++) {
        var a = g[y][x], b = g[y][x + 1], d = g[y + 1][x + 1], e = g[y + 1][x], pts = [];
        if ((a < L) !== (b < L)) pts.push([x + at(a, b, L), y]);
        if ((b < L) !== (d < L)) pts.push([x + 1, y + at(b, d, L)]);
        if ((e < L) !== (d < L)) pts.push([x + at(e, d, L), y + 1]);
        if ((a < L) !== (e < L)) pts.push([x, y + at(a, e, L)]);
        for (var q = 0; q + 1 < pts.length; q += 2) {
          o.moveTo(pts[q][0] * c, pts[q][1] * c);
          o.lineTo(pts[q + 1][0] * c, pts[q + 1][1] * c);
        }
      }
      o.stroke();
    }
    // Fade the map out below the strip.
    o.globalCompositeOperation = 'destination-in';
    var gr = o.createLinearGradient(0, S - 30, 0, S + 26);
    gr.addColorStop(0, 'rgba(0,0,0,1)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    o.fillStyle = gr;
    o.fillRect(0, 0, W, H);
    cache = off;
  }

  function contours(dt) {
    if (!cache) buildContours();
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(cache, 0, 0);
    ctx.restore();
    if (reduce) return;
    if (!ball || ball.age > ball.life) {
      ball = { x: W * (0.08 + 0.84 * Math.random()), y: S * (0.12 + 0.7 * Math.random()), trail: [], age: 0, life: 16 };
    }
    ball.age += dt;
    var h = 2;
    var gx = (f(ball.x + h, ball.y) - f(ball.x - h, ball.y)) / (2 * h);
    var gy = (f(ball.x, ball.y + h) - f(ball.x, ball.y - h)) / (2 * h);
    var m = Math.sqrt(gx * gx + gy * gy) || 1e-9, sp = Math.min(34, m * 9000);
    ball.x -= gx / m * sp * dt;
    ball.y -= gy / m * sp * dt;
    ball.trail.push([ball.x, ball.y]);
    if (ball.trail.length > 400) ball.trail.shift();
    ctx.globalAlpha = Math.max(0, Math.min(1, ball.age / 0.6, (ball.life - ball.age) / 1.2));
    ctx.beginPath();
    for (var i = 0; i < ball.trail.length; i++) ctx[i ? 'lineTo' : 'moveTo'](ball.trail[i][0], ball.trail[i][1]);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 4.5, 0, 6.2832);
    ctx.fillStyle = INK;
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function draw(dt) {
    t += dt;
    ctx.clearRect(0, 0, W, H);
    if (mode === 'contours') { drawDots(dt); contours(dt); }
    else { orbits(); drawDots(dt); }
  }

  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000) || 0;
    last = now;
    draw(dt);
    raf = requestAnimationFrame(frame);
  }
  function start() { if (!reduce && !raf && visible && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  function stop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }

  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else start(); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      if (visible) start(); else stop();
    }).observe(band);
  }
  resize();
  start();
})();
