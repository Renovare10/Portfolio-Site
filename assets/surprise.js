/* Portfolio surprise (experiment, branch exp/surprise): "Fire toss".
   Tap the 火 in the "Chad 火" brand 3 times to drop the project icons into a
   tossable physics playground. Vanilla JS, no network calls, no storage. */
(function () {
  'use strict';
  var fire = document.querySelector('.nav-brand .fire');
  if (!fire) return;

  var PROJECTS = [
    { name: 'Duki', url: 'https://duki.chadmurchison.com/', color: '#c4452b', glyph: '\u8bfb' },
    { name: "Alexandrea's Library", url: 'https://library.chadmurchison.com/', color: '#1b1e23', book: true },
    { name: 'Life Wheel', url: 'https://lifewheel.chadmurchison.com/', color: '#1d6fa5', wheel: true }
  ];

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var taps = [];
  var overlay = null, cv = null, ctx = null, raf = 0, running = false;
  var W = 0, H = 0, floorY = 0, dpr = 1, icons = [], sparks = [], found = {};
  var drag = null, lastT = 0, prevFocus = null;

  // ---- trigger: 3 taps on 火 within 2.5 s ----
  fire.style.cursor = 'pointer';
  fire.addEventListener('click', function (e) {
    var now = Date.now();
    taps = taps.filter(function (t) { return now - t < 2500; });
    taps.push(now);
    if (taps.length >= 3) {
      e.preventDefault();
      e.stopPropagation();   // don't let the 3rd tap also "reset" via the brand link
      taps = [];
      open();
    }
  }, true);

  function open() {
    if (overlay) { overlay.hidden = false; } else { build(); }
    prevFocus = document.activeElement;
    found = {};
    spawn();
    overlay.querySelector('.fs-close').focus();
    running = true;
    lastT = performance.now();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
  }

  function close() {
    running = false;
    cancelAnimationFrame(raf);
    if (overlay) overlay.hidden = true;
    if (prevFocus && prevFocus.focus) prevFocus.focus();
  }

  function build() {
    var style = document.createElement('style');
    style.textContent =
      '#fs-overlay{position:fixed;inset:0;z-index:300;background:rgba(0,0,0,.95);font-family:system-ui,-apple-system,sans-serif;color:#ddd}' +
      '#fs-overlay[hidden]{display:none}' +
      '#fs-overlay canvas{display:block;width:100%;height:100%;touch-action:none}' +
      '#fs-overlay .fs-top{position:absolute;top:max(12px,env(safe-area-inset-top,0px));left:16px;right:16px;display:flex;justify-content:space-between;align-items:flex-start;gap:12px;pointer-events:none}' +
      '#fs-overlay .fs-title{font-size:14px;letter-spacing:2px;text-transform:uppercase;color:#e8744f}' +
      '#fs-overlay .fs-hint{font-size:12px;color:#999;margin-top:4px;letter-spacing:1px}' +
      '#fs-overlay button{pointer-events:auto;background:#1a1a1a;color:#ddd;border:1px solid #444;border-radius:8px;padding:10px 14px;min-height:44px;font-size:14px;cursor:pointer}' +
      '#fs-overlay .fs-btns{display:flex;gap:8px;pointer-events:auto;flex:none}' +
      '@media (max-width:600px){#fs-overlay .fs-top{flex-wrap:wrap}#fs-overlay .fs-top>div:first-child{flex:1 1 100%;order:2}#fs-overlay .fs-btns{margin-left:auto}}' +
      '#fs-overlay .fs-links{position:absolute;left:50%;transform:translateX(-50%);bottom:max(14px,env(safe-area-inset-bottom,0px));display:flex;gap:8px;flex-wrap:wrap;justify-content:center;width:max-content;max-width:96vw}' +
      '#fs-overlay .fs-links a{color:#bbb;text-decoration:none;font-size:13px;border:1px solid #333;border-radius:999px;padding:8px 12px;background:#111;min-height:36px;display:inline-flex;align-items:center}' +
      '#fs-overlay .fs-links a.found{color:#fff;border-color:#e8744f}' +
      '#fs-overlay .fs-msg{position:absolute;left:50%;top:22%;transform:translateX(-50%);font-size:18px;color:#ffb38a;opacity:0;transition:opacity .4s;pointer-events:none;text-align:center;width:90vw}' +
      '#fs-overlay .fs-msg.show{opacity:1}';
    document.head.appendChild(style);

    overlay = document.createElement('div');
    overlay.id = 'fs-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Fire toss: a hidden playground with the project icons');
    overlay.innerHTML =
      '<canvas id="fs-canvas"></canvas>' +
      '<div class="fs-top"><div><div class="fs-title">\u706b Fire toss</div>' +
      '<div class="fs-hint" id="fs-hint"></div></div>' +
      '<div class="fs-btns"><button type="button" class="fs-again">toss again</button>' +
      '<button type="button" class="fs-close" aria-label="Close fire toss">\u2715 close</button></div></div>' +
      '<div class="fs-msg" id="fs-msg" role="status"></div>' +
      '<div class="fs-links" id="fs-links"></div>';
    document.body.appendChild(overlay);
    cv = overlay.querySelector('canvas');
    ctx = cv.getContext('2d');

    var links = overlay.querySelector('#fs-links');
    PROJECTS.forEach(function (p) {
      var a = document.createElement('a');
      a.href = p.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.textContent = p.name; a.dataset.name = p.name;
      links.appendChild(a);
    });

    overlay.querySelector('.fs-close').addEventListener('click', close);
    overlay.querySelector('.fs-again').addEventListener('click', function () { found = {}; updateLinks(); spawn(); });
    window.addEventListener('keydown', function (e) {
      if (!running) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); }
      else if (e.key === ' ' || e.key.toLowerCase() === 'r' || e.key.toLowerCase() === 'd') { e.stopImmediatePropagation(); }
    }, true);
    window.addEventListener('resize', function () { if (overlay && !overlay.hidden) { resize(); } });

    cv.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    resize();
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = overlay.clientWidth; H = overlay.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var links = overlay.querySelector('#fs-links');
    floorY = H - (links ? links.offsetHeight + 14 : 60) - 30;   // keep icons and labels above the link chips
    icons.forEach(function (b) { b.x = Math.max(b.r, Math.min(W - b.r, b.x)); b.y = Math.min(floorY - b.r, b.y); });
    if (reduceMotion.matches) layoutStatic();
    draw();
  }

  function radius() { return Math.max(30, Math.min(52, Math.min(W, H) * 0.09)); }

  function spawn() {
    var r = radius();
    icons = [];
    var copies = W < 600 ? 1 : 2;   // a few more toys on wider screens
    for (var c = 0; c < copies; c++) {
      PROJECTS.forEach(function (p, i) {
        icons.push({ p: p, r: r, x: W * (0.2 + 0.6 * Math.random()), y: -r - i * r * 2.2 - c * r * 7,
          vx: (Math.random() - 0.5) * 300, vy: 0, a: 0, va: (Math.random() - 0.5) * 4 });
      });
    }
    sparks = [];
    overlay.querySelector('#fs-msg').classList.remove('show');
    updateLinks();
    var hint = overlay.querySelector('#fs-hint');
    if (reduceMotion.matches) {
      hint.textContent = 'Tap an icon to find it \u00b7 links below open each project';
      layoutStatic();
    } else {
      hint.textContent = 'Drag and fling the icons \u00b7 tap one to find it \u00b7 Esc closes';
    }
    draw();
  }

  function layoutStatic() {
    var r = radius();
    var perRow = Math.max(1, Math.floor(W / (r * 2.6)));
    icons.forEach(function (b, i) {
      var col = i % perRow, row = Math.floor(i / perRow);
      var n = Math.min(perRow, icons.length);
      b.x = W / 2 + (col - (n - 1) / 2) * r * 2.6;
      b.y = H / 2 + (row - (Math.ceil(icons.length / perRow) - 1) / 2) * r * 3;
      b.vx = b.vy = b.va = 0; b.a = 0;
    });
  }

  function updateLinks() {
    overlay.querySelectorAll('#fs-links a').forEach(function (a) {
      a.classList.toggle('found', !!found[a.dataset.name]);
    });
  }

  function discover(b) {
    found[b.p.name] = true;
    updateLinks();
    if (!reduceMotion.matches) {
      for (var i = 0; i < 14; i++) {
        var ang = Math.random() * Math.PI * 2, sp = 80 + Math.random() * 220;
        sparks.push({ x: b.x, y: b.y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 60, life: 0.7 + Math.random() * 0.4 });
      }
    }
    var n = Object.keys(found).length;
    if (n === PROJECTS.length) {
      var m = overlay.querySelector('#fs-msg');
      m.textContent = '\u706b You found all ' + PROJECTS.length + ' projects!';
      m.classList.add('show');
    }
  }

  function hit(x, y) {
    for (var i = icons.length - 1; i >= 0; i--) {
      var b = icons[i], dx = x - b.x, dy = y - b.y;
      if (dx * dx + dy * dy <= (b.r + 6) * (b.r + 6)) return b;
    }
    return null;
  }

  function onDown(e) {
    if (!running) return;
    var rect = cv.getBoundingClientRect();
    var x = e.clientX - rect.left, y = e.clientY - rect.top;
    var b = hit(x, y);
    drag = { b: b, sx: x, sy: y, moved: false, t: performance.now(), lx: x, ly: y, vx: 0, vy: 0 };
    if (b && !reduceMotion.matches) { b.vx = 0; b.vy = 0; try { cv.setPointerCapture(e.pointerId); } catch (_) {} }
  }
  function onMove(e) {
    if (!drag || !running) return;
    var rect = cv.getBoundingClientRect();
    var x = e.clientX - rect.left, y = e.clientY - rect.top;
    if (Math.hypot(x - drag.sx, y - drag.sy) > 8) drag.moved = true;
    if (drag.b && drag.moved && !reduceMotion.matches) {
      var now = performance.now(), dt = Math.max(1, now - drag.t) / 1000;
      drag.vx = (x - drag.lx) / dt; drag.vy = (y - drag.ly) / dt;
      drag.b.x = x; drag.b.y = y; drag.b.vx = drag.vx; drag.b.vy = drag.vy;
      drag.t = now; drag.lx = x; drag.ly = y;
    }
  }
  function onUp() {
    if (!drag || !running) return;
    if (drag.b && !drag.moved) discover(drag.b);
    if (drag.b && drag.moved && !reduceMotion.matches) {
      // if the pointer paused before release, don't keep stale velocity
      if (performance.now() - drag.t > 80) { drag.b.vx = 0; drag.b.vy = 0; }
      drag.b.va = drag.b.vx * 0.004;
    }
    drag = null;
  }

  function step(dt) {
    var G = 1500, held = drag && drag.moved ? drag.b : null;
    icons.forEach(function (b) {
      if (b === held) return;
      b.vy += G * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt;
      b.vx *= 0.999; b.va *= 0.995;
      if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * 0.75; b.va *= -0.8; }
      if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx) * 0.75; b.va *= -0.8; }
      if (b.y > floorY - b.r) { b.y = floorY - b.r; b.vy = -Math.abs(b.vy) * 0.62; b.vx *= 0.985;
        if (Math.abs(b.vy) < 40) b.vy = 0; }
      if (b.y > H + b.r * 4) { b.y = -b.r; }   // safety
    });
    for (var i = 0; i < icons.length; i++) for (var j = i + 1; j < icons.length; j++) {
      var a = icons[i], b = icons[j], dx = b.x - a.x, dy = b.y - a.y;
      var d = Math.hypot(dx, dy) || 0.001, min = a.r + b.r + 10;   // gap leaves room for labels
      if (d >= min) continue;
      var nx = dx / d, ny = dy / d, overlap = (min - d) / 2;
      if (a !== held) { a.x -= nx * overlap; a.y -= ny * overlap; }
      if (b !== held) { b.x += nx * overlap; b.y += ny * overlap; }
      var rvx = b.vx - a.vx, rvy = b.vy - a.vy, vn = rvx * nx + rvy * ny;
      if (vn < 0) {
        var imp = -(1.7) * vn / 2;
        if (a !== held) { a.vx -= imp * nx; a.vy -= imp * ny; }
        if (b !== held) { b.vx += imp * nx; b.vy += imp * ny; }
        a.va += (Math.random() - 0.5) * 2; b.va += (Math.random() - 0.5) * 2;
      }
    }
    icons.forEach(function (b) {   // collisions can shove icons past a wall; put them back
      if (b.x < b.r) b.x = b.r;
      if (b.x > W - b.r) b.x = W - b.r;
      if (b.y > floorY - b.r) b.y = floorY - b.r;
    });
    sparks.forEach(function (s) { s.vy += 600 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; });
    sparks = sparks.filter(function (s) { return s.life > 0; });
  }

  function drawIcon(b) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.a * 0.25);
    ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.fillStyle = b.p.color; ctx.fill();
    ctx.lineWidth = found[b.p.name] ? 4 : 2;
    ctx.strokeStyle = found[b.p.name] ? '#ffb38a' : 'rgba(255,255,255,.35)';
    ctx.stroke();
    if (b.p.glyph) {
      ctx.fillStyle = '#f4eadc'; ctx.font = 'bold ' + Math.round(b.r * 1.05) + 'px serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(b.p.glyph, 0, 2);
    } else if (b.p.book) {
      var s = b.r * 0.55;
      ctx.fillStyle = '#3daee9'; ctx.beginPath();
      ctx.moveTo(-s, -s * 0.5); ctx.quadraticCurveTo(-s * 0.5, -s * 0.8, 0, -s * 0.4);
      ctx.lineTo(0, s * 0.7); ctx.quadraticCurveTo(-s * 0.5, s * 0.4, -s, s * 0.6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#7cc8f0'; ctx.beginPath();
      ctx.moveTo(s, -s * 0.5); ctx.quadraticCurveTo(s * 0.5, -s * 0.8, 0, -s * 0.4);
      ctx.lineTo(0, s * 0.7); ctx.quadraticCurveTo(s * 0.5, s * 0.4, s, s * 0.6); ctx.closePath(); ctx.fill();
    } else if (b.p.wheel) {
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, b.r * 0.6, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 1.5; ctx.globalAlpha = 0.6;
      ctx.beginPath(); ctx.moveTo(0, -b.r * 0.6); ctx.lineTo(0, b.r * 0.6); ctx.moveTo(-b.r * 0.6, 0); ctx.lineTo(b.r * 0.6, 0); ctx.stroke();
      ctx.globalAlpha = 1; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, b.r * 0.18, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = '#ccc'; ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    var lw = ctx.measureText(b.p.name).width / 2;
    ctx.fillText(b.p.name, Math.max(lw + 4, Math.min(W - lw - 4, b.x)), b.y + b.r + 6);
  }

  function draw() {
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);
    icons.forEach(drawIcon);
    sparks.forEach(function (s) {
      ctx.globalAlpha = Math.max(0, Math.min(1, s.life));
      ctx.fillStyle = '#ff9a5c'; ctx.beginPath(); ctx.arc(s.x, s.y, 3, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  function loop(t) {
    if (!running) return;
    var dt = Math.min(0.033, (t - lastT) / 1000 || 0);
    lastT = t;
    if (!reduceMotion.matches) step(dt);
    draw();
    raf = requestAnimationFrame(loop);
  }
})();
