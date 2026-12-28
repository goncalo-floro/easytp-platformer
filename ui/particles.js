"use strict";
// As partículas: como é cada uma, e em que momentos aparece. O desenho do meio faz a mesma conta que o jogo.
const MOMENTS = () => [
  [L("Boneco", "Character"), [["jump", L("Saltar", "Jump")], ["double_jump", L("Saltar no ar", "Jump in the air")], ["wall_jump", L("Saltar da parede", "Wall jump")], ["land", L("Aterrar", "Land")], ["hurt", L("Levar dano", "Get hurt")], ["die", L("Perder", "Lose")]]],
  [L("Enquanto dura", "While it lasts"), [["run", L("Andar", "Run")], ["ice", L("Andar no gelo", "Walk on ice")], ["wall_slide", L("Escorregar na parede", "Slide down a wall")], ["wind", L("Haver vento", "There is wind")]]],
  [L("No nível", "In the level"), [["hit", L("Acertar num golpe", "Land a hit")], ["stomp", L("Saltar em cima", "Stomp")], ["enemy_hurt", L("Inimigo magoado", "Enemy hurt")], ["enemy_die", L("Inimigo derrotado", "Enemy defeated")], ["trap", L("Cair numa armadilha", "Trap triggered")], ["boss_phase", L("Boss muda de fase", "Boss changes phase")], ["checkpoint", L("Ponto de controlo", "Checkpoint")], ["coin", L("Apanhar moeda", "Collect a coin")], ["exit", L("Chegar à saída", "Reach the exit")]]]
];
const effectOf = move => move.effects.find(e => e.particles) ?? move.effects.find(e => e.hits || e.projectile || e.moves) ?? move.effects[0];
/** Os sítios que só levam uma: [onde, chave]. */
const particlePlaces = () => [...[M().player, ...M().enemies].flatMap(c => c.moves.flatMap(m => m.effects.map(e => [e, "particles"]))), ...M().projectiles.map(p => [p, "trail"]), ...M().levels.flatMap(l => [l, ...l.zones].map(x => [x, "particles"]))];

function particleEditor(root) {
  const S = { id: null, moment: null, grains: [], time: 0, before: 0, debt: 0 };
  const side = el("div", { className: "side" }), canvas = el("canvas", { width: 320, height: 200, className: "stage" }), where = el("div", { className: "moments" }), panel = el("div", { className: "panel" });
  root.append(side, el("div", { className: "center" }, canvas, where), panel);
  const mine = listOf("particle", L("Partículas", "Particles"), "particles", () => Model.make.particle("", L("Partícula nova", "New particle"), {}), L("Nova partícula", "New particle"));
  const current = () => M().particles.find(p => p.id === S.id) ?? M().particles[0];
  const restart = () => { S.grains = []; S.time = 9; S.debt = 0; };
  const choose = id => { S.id = id; S.moment = null; restart(); refresh(); };

  const dot = p => g => { g.fillStyle = "#a9e0d4"; g.fillRect(0, 0, 32, 32); [[9, 20, 0.1], [17, 9, 0.35], [24, 19, 0.6]].forEach(([x, y, part]) => grain(g, p, { x, y, vx: 1, vy: 0, age: part * p.life }, 9 / Math.max(p.size, p.sizeEnd, 1))); };
  function drawSide() {
    side.replaceChildren(el("section", {}, el("div", { className: "heading" }, el("h2", {}, L("Partículas", "Particles")), button("+", () => { const fresh = mine.add(); touch(); choose(fresh.id); }, "small", { title: mine.addLabel, "aria-label": mine.addLabel })),
      M().particles.length ? picker(M().particles.map(p => ({ id: p.id, name: p.name, draw: dot(p) })), current().id, choose) : el("p", { className: "hint" }, L("Sem partículas. O + cria uma.", "No particles. The + makes one."))));
  }

  // ---------- quando aparece ----------
  function drawWhere() {
    const p = current();
    if (!p) return void where.replaceChildren();
    const chip = (name, on, flip, moment) => button(name, () => { flip(); S.moment = on ? null : moment; restart(); touch(); drawWhere(); }, "small", { "aria-pressed": String(on) });
    const row = (title, chips) => chips.length > 0 && el("div", { className: "bar", role: "group", "aria-label": title }, el("b", {}, title), chips);
    const place = (target, key, name, moment) => { const on = target?.[key] === p.id; return chip(name, on, () => { target[key] = on ? "" : p.id; }, moment); };
    const levels = M().levels.flatMap((l, i) => [[l, L("Nível {n}", "Level {n}", { n: i + 1 })], ...l.zones.map(z => [z, `${L("Nível {n}", "Level {n}", { n: i + 1 })}: ${z.name}`])]);
    where.replaceChildren(el("h2", {}, L("Quando aparece", "When it appears")), ...[
      ...MOMENTS().map(([title, list]) => row(title, list.map(([id, name]) => { const on = p.on.includes(id); return chip(name, on, () => { p.on = on ? p.on.filter(x => x !== id) : [...p.on, id]; }, id); }))),
      row(L("Movimentos", "Moves"), [M().player, ...M().enemies].flatMap((c, i) => c.moves.filter(m => m.effects.length).map(m => place(effectOf(m), "particles", i ? `${c.name}: ${m.name}` : m.name, "hit")))),
      row(L("Rasto de", "Trail of"), M().projectiles.map(x => place(x, "trail", x.name, "run"))),
      row(L("Sempre, em", "Always, in"), levels.map(([l, name]) => place(l, "particles", name, "level")))].filter(Boolean));
  }

  // ---------- como é ----------
  function drawPanel() {
    const p = current();
    if (!p) return void panel.replaceChildren();
    const small = { after: () => { redrawThumbs(side); } }, one = (values = {}) => ({ ...small, ...values });
    panel.replaceChildren(el("h2", {}, p.name), ...[
      Field.text(L("Nome", "Name"), p, "name", { after: drawSide, done: () => { S.id = mine.rename(p); touch(); drawSide(); } }),
      Field.select(L("Forma", "Shape"), p, "shape", [["square", L("Quadrado", "Square")], ["circle", L("Círculo", "Circle")], ["line", L("Risco", "Streak")], ["image", L("Uma imagem", "An image")]], { after: () => { if (p.shape === "image" && !p.image) { p.image = { image: "coin", i: 0, n: 4 }; if (p.size < 8) p.size = 10; } restart(); drawPanel(); drawSide(); } }),
      p.shape === "image" ? button(L("Trocar imagem", "Replace image"), async () => { const [frame] = await askImages(); if (frame) { p.image = frame; touch(); refresh(); } }) : pair(Field.color(L("Cor ao nascer", "Color when born"), p, "color", small), Field.color(L("Cor ao acabar", "Color at the end"), p, "colorEnd", small)),
      Field.check(L("Desvanece até desaparecer", "Fades out"), p, "fade", small),
      group(L("Quantas e de que tamanho", "How many and how big"), Field.range(L("Quantidade", "Amount"), p, "amount", { min: 1, max: 80, step: 1, hint: L("De cada vez, ou por segundo nas que duram", "Each time, or per second while it lasts") }),
        pair(Field.number(L("Tamanho", "Size"), p, "size", one({ min: 0, max: 64, step: 0.5 })), Field.number(L("Tamanho no fim", "Size at the end"), p, "sizeEnd", one({ min: 0, max: 64, step: 0.5 }))), Field.range(L("Dura (s)", "Lasts (s)"), p, "life", { min: 0.1, max: 6, step: 0.05 }), Field.range(L("Nascem espalhadas por", "Born spread over"), p, "area", { min: 0, max: 64, step: 1, hint: L("Em pontos. Um quadrado tem 16", "In points. A tile is 16") })),
      group(L("Como voam", "How they fly"), Field.range(L("Velocidade", "Speed"), p, "speed", { min: 0, max: 30, step: 0.5 }), Field.range(L("Para onde (0 é em frente, 90 é para cima)", "Direction (0 is forward, 90 is up)"), p, "angle", { min: -180, max: 180, step: 5 }), Field.range(L("Abertura", "Spread"), p, "spread", { min: 0, max: 360, step: 5, hint: L("360 é para todos os lados", "360 is every direction") }),
        Field.range(L("Peso (negativo sobe)", "Weight (negative rises)"), p, "gravity", { min: -1, max: 2, step: 0.05 }), p.shape !== "line" && p.shape !== "circle" && Field.range(L("Voltas por segundo", "Spins per second"), p, "spin", { min: -5, max: 5, step: 0.25 })),
      el("div", { className: "bar" }, button(L("Duplicar", "Duplicate"), () => { const copy = { ...structuredClone(p), id: Model.slug(p.id, M().particles.map(x => x.id)), name: `${p.name} 2`, on: [] }; mine.insert(copy); touch(); choose(copy.id); }),
        button(L("Apagar", "Delete"), event => { if (!event.target.dataset.sure) { event.target.dataset.sure = 1; event.target.textContent = L("Apagar mesmo?", "Really delete?"); return; } mine.remove(p); touch(); choose(null); }, "danger"))].filter(Boolean));
  }

  // ---------- ver ----------
  const channel = (hex, i) => parseInt(hex.slice(i, i + 2), 16);
  function grain(g, p, b, zoom) {
    const part = b.age / p.life, size = (p.size + (p.sizeEnd - p.size) * part) * zoom;
    if (part >= 1 || size <= 0) return;
    g.save(); g.globalAlpha = p.fade ? 1 - part : 1; g.translate(b.x, b.y);
    if (p.shape === "image" && p.image) { g.rotate(p.spin * b.age * 6.283); Assets.draw(g, p.image, 0, 0, { center: true, scale: size / Math.max(...Assets.size(p.image)) }); return g.restore(); }
    g.fillStyle = `rgb(${[1, 3, 5].map(i => Math.round(channel(p.color, i) + (channel(p.colorEnd, i) - channel(p.color, i)) * part)).join()})`;
    if (p.shape === "circle") { g.beginPath(); g.arc(0, 0, size / 2, 0, 7); g.fill(); }
    else { const w = p.shape === "line" ? size * 6 : size; g.rotate(p.shape === "line" ? Math.atan2(b.vy, b.vx) : p.spin * b.age * 6.283); g.fillRect(-w / 2, -size / 2, w, size); }
    g.restore();
  }
  function draw() {
    const g = canvas.getContext("2d"), p = current(), w = canvas.width = canvas.clientWidth, h = canvas.height = canvas.clientHeight, delta = Math.min(0.05, Math.max(0, App.clock - S.before));
    S.before = App.clock;
    redrawThumbs(side);
    const world = Scenery.world(M().levels[0].world), zoom = Math.max(1, Math.min(4, h / 90)), wide = w / zoom, high = h / zoom, floor = high - 24, x = wide / 2;
    g.imageSmoothingEnabled = M().smooth; g.scale(zoom, zoom);
    Scenery.background(g, world, 0, high - 180, Math.max(wide, 320), 180, 0);
    if (!p) return;
    const moment = S.moment ?? p.on[0] ?? (M().levels.some(l => l.particles === p.id || l.zones.some(z => z.particles === p.id)) ? "level" : M().projectiles.some(t => t.trail === p.id) ? "run" : "hit"), cover = ["wind", "level"].includes(moment), lasting = cover || Model.LASTING.includes(moment);
    const throw_ = () => { const [ax, ay] = cover ? [wide, high] : [p.area, p.area], turn = ((moment === "wind" ? 0 : p.angle) + (Math.random() - 0.5) * p.spread) * Math.PI / 180, speed = p.speed * 16 * (0.5 + Math.random() / 2), back = lasting && !cover ? -1 : 1;
      const y = cover ? high / 2 : ["land", "jump", "run", "ice", "double_jump", "wall_jump"].includes(moment) ? floor : floor - 10, px = cover ? x : ["hit", "enemy_hurt", "enemy_die", "stomp", "coin", "checkpoint", "exit"].includes(moment) ? x + 26 : x;
      S.grains.push({ x: px + (Math.random() - 0.5) * ax, y: y + (Math.random() - 0.5) * ay, vx: Math.cos(turn) * speed * back, vy: -Math.sin(turn) * speed, age: 0 }); };
    S.time += delta;
    if (lasting) { S.debt += p.amount * (cover ? wide * high / 57600 : 1) * delta; while (S.debt >= 1) { throw_(); S.debt--; } } else if (S.time > p.life + 0.6) { S.time = 0; for (let i = 0; i < p.amount; i++) throw_(); }
    for (const b of S.grains) { b.age += delta; b.vy += 700 * p.gravity * delta; b.x += b.vx * delta; b.y += b.vy * delta; }
    S.grains = S.grains.filter(b => b.age < p.life).slice(-400);
    if (cover) for (const b of S.grains) grain(g, p, b, 1);
    const scroll = ["run", "ice"].includes(moment) ? App.clock * 60 % 16 : 0;
    for (let i = -1; i < wide / 16 + 1; i++) { Scenery.tile(g, world, 2, 2, i * 16 - scroll, floor); Scenery.tile(g, world, 3, 3, i * 16 - scroll, floor + 16); }
    const { anims } = M().player, anim = ["run", "ice"].includes(moment) && anims.run?.frames.length ? anims.run : anims.idle;
    Assets.draw(g, Assets.frameAt(anim, App.clock), x, floor, { scale: M().player.size, flip: M().player.facesLeft });
    if (!cover) for (const b of S.grains) grain(g, p, b, 1);
  }
  function refresh() { drawSide(); drawWhere(); drawPanel(); }
  return { refresh, draw, state: S };
}
