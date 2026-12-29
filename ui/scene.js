"use strict";
// O cabeçalho é um nível: o boneco da pessoa está em cima da aba aberta e salta de uma para a outra. Tudo desenhado por código.
const Runner = (() => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)"), night = matchMedia("(prefers-color-scheme: dark)");
  const S = { tab: null, x: 0, y: 0, from: null, t: 1, face: 1, dust: [], last: 0 };
  let sky, front;
  function setup() {
    const make = id => { const c = el("canvas", { id, "aria-hidden": "true" }); document.querySelector("header").append(c); return c; };
    sky = make("sky"); front = make("runner");
  }
  const fit = (canvas, w, h, k) => { if (canvas.width !== Math.round(w * k) || canvas.height !== Math.round(h * k)) { canvas.width = Math.round(w * k); canvas.height = Math.round(h * k); } };
  /** O céu, em quadrados grandes: nuvens (ou estrelas) que andam devagar e montes ao fundo. */
  function paintSky(w, h, t) {
    const k = 1 / 3, W = Math.ceil(w * k), H = Math.ceil(h * k), g = sky.getContext("2d"), dark = night.matches;
    fit(sky, w, h, k);
    const bands = dark ? ["#17163d", "#211c52", "#2f2468", "#45307a"] : ["#6cc5dc", "#8dd6dc", "#b3e6d8", "#d3f0d0"];
    bands.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, Math.round(H * i / bands.length), W, Math.ceil(H / bands.length) + 1); });
    if (dark) for (let i = 0; i < W / 9; i++) { g.fillStyle = `rgb(255 244 200 / ${0.35 + 0.5 * Math.abs(Math.sin(t * 0.8 + i * 2.1))})`; g.fillRect(Math.round(i * 73.7 % W), Math.round(i * 31.3 % (H * 0.6)), 1, 1); }
    const sun = W - 46; g.fillStyle = dark ? "#f4ecc8" : "#fff3b8"; g.beginPath(); g.arc(sun, 9, 7, 0, 7); g.fill(); if (dark) { g.fillStyle = bands[0]; g.beginPath(); g.arc(sun - 3, 7, 6, 0, 7); g.fill(); }
    g.fillStyle = dark ? "#3b2f78" : "#fffdf2";
    for (let i = 0; i < Math.ceil(W / 90) + 1; i++) { const span = W + 60, x = Math.round((i * 97 + t * (1.5 + i % 3 * 0.8)) % span) - 30, y = 3 + i * 7 % 13; g.fillRect(x, y + 3, 22, 4); g.fillRect(x + 5, y, 10, 3); }
    for (const [color, high, wide, move] of dark ? [["#2b2163", 13, 23, 0.6], ["#1f1a4c", 8, 15, 1.4]] : [["#8ccbad", 13, 23, 0.6], ["#69b492", 8, 15, 1.4]]) { g.fillStyle = color; for (let x = 0; x < W; x++) { const y = Math.round(Math.abs(Math.sin((x + t * move) / wide)) * high); g.fillRect(x, H - 6 - y, 1, y + 6); } }
  }
  const runner = Model.create().player; // no 3D, em cima das abas anda o mesmo boneco em 2D
  const place = tab => { const a = document.querySelector("header").getBoundingClientRect(), b = tab.getBoundingClientRect(); return [b.left + b.width / 2 - a.left, b.top - a.top]; };
  /** O sítio do boneco na janela, para a cortina do jogo abrir a partir dele. */
  const spot = () => { const a = document.querySelector("header").getBoundingClientRect(); return [Math.round(a.left + S.x), Math.round(a.top + S.y - 16)]; };
  function draw() {
    const header = document.querySelector("header"), w = header.clientWidth, h = header.clientHeight, tab = document.querySelector("[role=tab][aria-selected=true]");
    if (!tab || !w) return;
    const t = App.clock, delta = Math.min(0.05, Math.max(0, t - S.last)), k = Math.min(devicePixelRatio || 1, 2), [tx, ty] = place(tab);
    S.last = t;
    paintSky(w, h, t);
    if (S.tab !== tab.id) { if (S.tab && !calm.matches) { S.from = [S.x, S.y]; S.t = 0; S.face = Math.sign(tx - S.x) || 1; } S.tab = tab.id; }
    if (S.t < 1) {
      const far = Math.hypot(tx - S.from[0], ty - S.from[1]);
      S.t = Math.min(1, S.t + delta / (0.38 + far / 2400));
      S.x = S.from[0] + (tx - S.from[0]) * S.t; S.y = S.from[1] + (ty - S.from[1]) * S.t - Math.sin(S.t * Math.PI) * Math.min(38, 18 + far * 0.06);
      if (S.t === 1) { tab.classList.remove("landed"); void tab.offsetWidth; tab.classList.add("landed"); for (let i = 0; i < 10; i++) S.dust.push({ x: tx, y: ty, vx: (Math.random() - 0.5) * 130, vy: -Math.random() * 50, age: 0 }); }
    } else [S.x, S.y] = [tx, ty];
    fit(front, w, h, k);
    const g = front.getContext("2d"), { anims, facesLeft } = M().player.anims ? M().player : runner, up = S.t < 0.5, anim = S.t < 1 ? (up ? anims.jump : anims.fall ?? anims.jump) : null, frame = Assets.frameAt(anim?.frames.length ? anim : anims.idle, t);
    g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h); g.imageSmoothingEnabled = M().smooth;
    S.dust = S.dust.filter(d => (d.age += delta) < 0.4);
    for (const d of S.dust) { d.x += d.vx * delta; d.y += d.vy * delta; const size = 7 * (1 - d.age / 0.4); g.fillStyle = "#fffbe8"; g.fillRect(d.x - size / 2, d.y - size / 2, size, size); }
    if (frame) { const tall = Assets.size(frame)[1]; Assets.draw(g, frame, Math.round(S.x), Math.round(S.y) + 1, { scale: tall <= 26 ? 2 : 48 / tall, flip: (S.face < 0) !== Boolean(facesLeft) }); }
  }
  return { setup, draw, spot };
})();
