"use strict";
// O editor de níveis: chão, objetos, percursos, zonas e saídas.
function levelEditor(root) {
  const S = { index: 0, tool: { kind: "select" }, chosen: null, zoom: 2, cursor: null, drag: null };
  const list = el("div", { className: "chips" }), tools = el("div", { className: "tools" }), view = el("div", { className: "view" }), canvas = el("canvas", { tabIndex: 0 }), panel = el("div", { className: "panel" }), hint = el("p", { className: "hint" });
  view.append(canvas);
  root.append(el("div", { className: "center" }, el("div", { className: "bar" }, list), view, tools, hint), panel);
  const level = () => M().levels[S.index = Math.min(S.index, M().levels.length - 1)];
  const chosen = () => S.chosen?.kind === "object" ? level().objects[S.chosen.i] : S.chosen?.kind === "zone" ? level().zones[S.chosen.i] : null;
  const LISTS = () => ({ enemy: M().enemies, prop: M().props, trap: M().traps });
  const thing = o => LISTS()[o.type]?.find(t => t.id === o.ref) ?? { player: { ...M().player, anim: M().player.anims.idle }, coin: M().coin, exit: M().exit, checkpoint: M().checkpoint }[o.type];
  const anim = o => { const t = thing(o); return t?.anims?.idle ?? t?.anim; };
  const travels = o => o.type === "enemy" ? thing(o)?.behaviour !== 2 : Boolean(thing(o)?.moves);
  const half = v => Math.round(v * 2) / 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // ---------- desenhar ----------
  let cache = { key: "" };
  function terrain() {
    const l = level(), world = Scenery.world(l.world), ready = Assets.ready(Assets.image(world.tiles));
    const key = `${l.tiles.join("")}|${l.tiles.length}|${world.tiles}|${ready}|${l.objects.map(o => `${o.x},${o.y}`)}`;
    if (cache.key !== key) {
      const c = el("canvas", { width: l.tiles[0].length * 16, height: l.tiles.length * 16 }), g = c.getContext("2d"), { ground, decoration } = Model.cells(l);
      for (const [x, y, column, row] of [...decoration, ...ground]) Scenery.tile(g, world, column, row, x * 16, y * 16);
      cache = { key, canvas: c };
    }
    return cache.canvas;
  }
  function drawObject(g, o, alpha = 1) {
    const t = thing(o), frame = Assets.frameAt(anim(o), App.clock), x = o.x * 16 + 8, y = (o.y + 1) * 16;
    if (!frame) return;
    Assets.draw(g, frame, x, y, { scale: t.size ?? 1, alpha, flip: o.type === "enemy" && ((o.dx || -1) > 0) === t.facesLeft });
  }
  function draw() {
    const l = level(), g = canvas.getContext("2d"), w = l.tiles[0].length * 16, h = l.tiles.length * 16;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    canvas.style.width = `${w * S.zoom}px`; canvas.style.height = `${h * S.zoom}px`;
    const left = view.scrollLeft / S.zoom, top = view.scrollTop / S.zoom, vw = Math.min(w, view.clientWidth / S.zoom), vh = Math.min(h, view.clientHeight / S.zoom);
    g.imageSmoothingEnabled = M().smooth;
    Scenery.background(g, Scenery.world(l.world), left, top, vw, vh);
    g.fillStyle = "rgba(43,34,56,.13)";
    for (let x = Math.floor(left / 16); x <= (left + vw) / 16; x++) g.fillRect(x * 16, top, 1, vh);
    for (let y = Math.floor(top / 16); y <= (top + vh) / 16; y++) g.fillRect(left, y * 16, vw, 1);
    g.drawImage(terrain(), 0, 0);
    l.zones.forEach((z, i) => {
      const on = S.chosen?.kind === "zone" && S.chosen.i === i;
      g.fillStyle = on ? "rgba(79,123,208,.35)" : "rgba(79,123,208,.2)"; g.strokeStyle = on ? "#fff" : "#2f62c4"; g.lineWidth = on ? 2 : 1;
      g.fillRect(z.x * 16, z.y * 16, z.w * 16, z.h * 16); g.strokeRect(z.x * 16 + .5, z.y * 16 + .5, z.w * 16 - 1, z.h * 16 - 1);
      g.font = "bold 9px system-ui"; g.fillStyle = "#fff"; g.strokeStyle = "#2b2238"; g.lineWidth = 3; g.strokeText(z.name, z.x * 16 + 4, z.y * 16 + 11); g.fillText(z.name, z.x * 16 + 4, z.y * 16 + 11);
      if (on) { g.fillStyle = "#fff"; g.fillRect((z.x + z.w) * 16 - 7, (z.y + z.h) * 16 - 7, 8, 8); }
    });
    for (const o of l.objects) {
      if (travels(o) && (o.dx || o.dy)) { // o percurso, com o objeto apagado na outra ponta
        const x = o.x * 16 + 8, y = o.y * 16 + 8; g.setLineDash([4, 3]); g.strokeStyle = "#2b2238"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + o.dx * 16, y + o.dy * 16); g.stroke(); g.setLineDash([]);
        drawObject(g, { ...o, x: o.x + o.dx, y: o.y + o.dy }, 0.35);
      }
    }
    for (const type of ["prop", "trap", "coin", "checkpoint", "exit", "enemy", "player"]) for (const o of l.objects) if (o.type === type) drawObject(g, o);
    const o = S.chosen?.kind === "object" && chosen();
    if (o) {
      const [x, y, ow, oh] = bounds(o); g.strokeStyle = "#fff"; g.lineWidth = 2; g.strokeRect(x, y, ow, oh);
      if (travels(o)) { const hx = (o.x + o.dx) * 16 + 8, hy = (o.y + o.dy) * 16 + 8; g.fillStyle = "#f6c945"; g.strokeStyle = "#2b2238"; g.beginPath(); g.arc(hx, hy + (o.dx || o.dy ? 0 : -14), 5, 0, 7); g.fill(); g.stroke(); }
    }
    if (S.cursor && S.tool.kind !== "select") {
      const [x, y] = S.cursor;
      if (S.tool.kind === "object") drawObject(g, { type: S.tool.type, ref: S.tool.ref, x, y, dx: 0, dy: 0 }, 0.5);
      g.strokeStyle = "#fff"; g.lineWidth = 1.5; g.strokeRect(x * 16 + 1, y * 16 + 1, 14, 14);
    }
    redrawThumbs(tools);
  }
  function bounds(o) { const [w, h] = Assets.size(anim(o)?.frames[0]), s = thing(o)?.size ?? 1; return [o.x * 16 + 8 - w * s / 2, (o.y + 1) * 16 - h * s, w * s, h * s]; }

  // ---------- mexer ----------
  const setTile = (x, y, key) => { const t = level().tiles; if (t[y] && x >= 0 && x < t[0].length && t[y][x] !== key) t[y] = t[y].slice(0, x) + key + t[y].slice(x + 1); };
  function erase(x, y) {
    setTile(x, y, ".");
    const l = level(); l.objects = l.objects.filter(o => !(Math.round(o.x) === x && Math.round(o.y) === y)); S.chosen = null;
  }
  function apply(x, y, tool = S.tool) {
    const l = level();
    if (x < 0 || y < 0 || x >= l.tiles[0].length || y >= l.tiles.length) return;
    if (tool.kind === "tile") setTile(x, y, tool.key);
    else if (tool.kind === "erase") erase(x, y);
    else if (tool.kind === "object") {
      if (tool.type === "player") l.objects = l.objects.filter(o => o.type !== "player"); // só há um começo
      if (l.objects.some(o => o.type === tool.type && o.ref === tool.ref && o.x === x && o.y === y)) return;
      l.objects.push({ type: tool.type, ref: tool.ref, x, y, dx: 0, dy: 0, to: -1 });
      S.chosen = { kind: "object", i: l.objects.length - 1 };
      const o = l.objects.at(-1); if (travels(o) && o.type !== "enemy") o.dx = 4;
    }
  }
  function hit(px, py) {
    const l = level();
    for (let i = l.objects.length - 1; i >= 0; i--) { const [x, y, w, h] = bounds(l.objects[i]); if (px >= x - 2 && px <= x + w + 2 && py >= y - 2 && py <= y + h + 2) return { kind: "object", i }; }
    for (let i = l.zones.length - 1; i >= 0; i--) { const z = l.zones[i]; if (px >= z.x * 16 && px <= (z.x + z.w) * 16 && py >= z.y * 16 && py <= (z.y + z.h) * 16) return { kind: "zone", i }; }
    return null;
  }
  canvas.addEventListener("pointerdown", event => {
    if (event.button > 2) return;
    canvas.focus(); canvas.setPointerCapture(event.pointerId);
    const [px, py] = mouse(event, canvas), x = Math.floor(px / 16), y = Math.floor(py / 16), l = level();
    if (event.button === 2) { S.drag = { line: [x, y], tool: { kind: "erase" } }; erase(x, y); return changed(); }
    if (S.tool.kind === "zone") { l.zones.push({ name: L("Zona", "Zone"), x, y, w: 1, h: 1, env: { ...l.env } }); S.chosen = { kind: "zone", i: l.zones.length - 1 }; S.drag = { grow: true }; return changed(); }
    if (S.tool.kind !== "select") { S.drag = { line: [x, y], tool: S.tool }; apply(x, y); return changed(); }
    const now = chosen();
    if (now && S.chosen.kind === "zone" && Math.abs(px - (now.x + now.w) * 16) < 8 && Math.abs(py - (now.y + now.h) * 16) < 8) { S.drag = { grow: true }; return; }
    if (now && S.chosen.kind === "object" && travels(now) && Math.hypot(px - (now.x + now.dx) * 16 - 8, py - (now.y + now.dy) * 16 - 8 + (now.dx || now.dy ? 0 : 14)) < 9) { S.drag = { path: true }; return; }
    S.chosen = hit(px, py);
    const o = chosen(); if (o) S.drag = { from: [px / 16 - o.x, py / 16 - o.y] };
    drawPanel();
  });
  canvas.addEventListener("pointermove", event => {
    const [px, py] = mouse(event, canvas), x = Math.floor(px / 16), y = Math.floor(py / 16), d = S.drag, o = chosen(), l = level();
    S.cursor = [clamp(x, 0, l.tiles[0].length - 1), clamp(y, 0, l.tiles.length - 1)];
    canvas.style.cursor = S.tool.kind === "select" ? (hit(px, py) ? "move" : "default") : "crosshair";
    if (!d) return;
    if (d.line) { // sem buracos quando o rato anda depressa
      const [fx, fy] = d.line, steps = Math.max(Math.abs(x - fx), Math.abs(y - fy));
      for (let i = 1; i <= steps; i++) if (d.tool.kind !== "object" || d.tool.type === "coin" || d.tool.type === "trap") apply(Math.round(fx + (x - fx) * i / steps), Math.round(fy + (y - fy) * i / steps), d.tool);
      d.line = [x, y];
    } else if (d.grow && o) { o.w = clamp(x - o.x + 1, 1, l.tiles[0].length - o.x); o.h = clamp(y - o.y + 1, 1, l.tiles.length - o.y); } else if (d.path && o) { o.dx = half(px / 16 - 0.5 - o.x); o.dy = half(py / 16 - 0.5 - o.y); if (o.type === "enemy" && thing(o).behaviour !== 1) o.dy = 0; } else if (d.from && o) { const snap = S.chosen.kind === "zone" ? Math.round : half; o.x = clamp(snap(px / 16 - d.from[0]), 0, l.tiles[0].length - 1); o.y = clamp(snap(py / 16 - d.from[1]), 0, l.tiles.length - 1); }
    touch();
  });
  for (const type of ["pointerup", "pointercancel"]) canvas.addEventListener(type, () => { if (S.drag) { S.drag = null; changed(); } });
  canvas.addEventListener("pointerleave", () => { if (!S.drag) S.cursor = null; });
  canvas.addEventListener("contextmenu", event => event.preventDefault());
  canvas.addEventListener("keydown", event => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key], o = chosen(), l = level();
    if (step && S.tool.kind === "select" && o) { o.x = clamp(o.x + step[0], 0, l.tiles[0].length - 1); o.y = clamp(o.y + step[1], 0, l.tiles.length - 1); changed(); } else if (step) {
      const [x, y] = S.cursor ?? [0, 0]; S.cursor = [clamp(x + step[0], 0, l.tiles[0].length - 1), clamp(y + step[1], 0, l.tiles.length - 1)];
      const cx = S.cursor[0] * 16 * S.zoom, cy = S.cursor[1] * 16 * S.zoom;
      if (cx < view.scrollLeft + 40 || cx > view.scrollLeft + view.clientWidth - 60) view.scrollLeft = cx - view.clientWidth / 2;
      if (cy < view.scrollTop + 40 || cy > view.scrollTop + view.clientHeight - 60) view.scrollTop = cy - view.clientHeight / 2;
    } else if ((event.key === " " || event.key === "Enter") && S.cursor) {
      if (S.tool.kind === "select") { S.chosen = hit(S.cursor[0] * 16 + 8, S.cursor[1] * 16 + 8); drawPanel(); } else { apply(...S.cursor); changed(); }
    } else if ((event.key === "Delete" || event.key === "Backspace") && o) removeChosen(); else return;
    event.preventDefault();
  });
  function removeChosen() { level()[S.chosen.kind === "zone" ? "zones" : "objects"].splice(S.chosen.i, 1); S.chosen = null; changed(); }
  function changed() { touch(); drawPanel(); }

  // ---------- painéis ----------
  function drawTools() {
    const pick = tool => { S.tool = tool; if (tool.kind !== "select") S.chosen = null; refresh(); }, same = t => JSON.stringify(t) === JSON.stringify(S.tool), world = Scenery.world(level().world);
    const make = (title, items) => items.length && el("div", {}, el("h2", {}, title), picker(items.map(([tool, name, drawing]) => ({ id: JSON.stringify(tool), name, draw: drawing })), JSON.stringify(S.tool), id => pick(JSON.parse(id)), "palette"));
    const object = (type, ref, name) => [{ kind: "object", type, ref }, name, g => thumb(anim({ type, ref })?.frames[0])(g)];
    const symbol = (text, color = "#2b2238") => g => { g.font = "22px system-ui"; g.fillStyle = color; g.textAlign = "center"; g.fillText(text, 16, 24); };
    tools.replaceChildren(...[
      make(L("Desenhar", "Draw"), [[{ kind: "select" }, L("Mexer", "Select"), symbol("➤")], [{ kind: "tile", key: "#" }, L("Chão", "Ground"), g => { g.scale(2, 2); Scenery.tile(g, world, 0, 0, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0); }], [{ kind: "tile", key: "=" }, L("Prancha", "Plank"), g => { g.scale(2, 2); Scenery.tile(g, world, 0, 4, 0, 4); g.setTransform(1, 0, 0, 1, 0, 0); }], [{ kind: "erase" }, L("Borracha", "Eraser"), symbol("✕", "#c4313f")], [{ kind: "zone" }, L("Zona", "Zone"), g => { g.fillStyle = "rgba(79,123,208,.4)"; g.fillRect(4, 6, 24, 20); g.strokeStyle = "#2f62c4"; g.strokeRect(4.5, 6.5, 23, 19); }]]),
      make(L("Pontos", "Points"), [object("player", "", L("Começo", "Start")), object("exit", "", L("Saída", "Exit")), object("checkpoint", "", L("Ponto de controlo", "Checkpoint")), object("coin", "", L("Moeda", "Coin"))]),
      make(L("Inimigos", "Enemies"), M().enemies.map(e => object("enemy", e.id, e.name))), make(L("Armadilhas", "Traps"), M().traps.map(t => object("trap", t.id, t.name))), make(L("Objetos", "Props"), M().props.map(p => object("prop", p.id, p.name)))].filter(Boolean));
    hint.textContent = { select: L("Carrega numa coisa para a mudar, e arrasta para a mover. A bola amarela define até onde ela vai.", "Click something to change it, and drag to move it. The yellow ball sets how far it travels."), zone: L("Arrasta para marcar uma zona com ambiente próprio, como água, gelo ou vento.", "Drag to mark a zone with its own environment, like water, ice or wind.") }[S.tool.kind] ?? L("Carrega ou arrasta para pôr. O botão direito apaga.", "Click or drag to place. Right-click erases.");
  }
  function drawList() {
    const go = i => { S.index = i; S.chosen = null; view.scrollLeft = 0; view.scrollTop = 1e6; refresh(); };
    list.replaceChildren(...M().levels.map((l, i) => button(L("Nível {n}", "Level {n}", { n: i + 1 }), () => go(i), "", { "aria-pressed": String(i === S.index) })), button("+ " + L("Novo nível", "New level"), () => {
      const width = 40, tiles = Array.from({ length: 12 }, (_, y) => (y > 9 ? "#" : ".").repeat(width)), before = level();
      M().levels.push({ title: String(M().levels.length + 1), world: before.world, music: { ...before.music }, tiles, zones: [], env: { ...before.env }, objects: [{ type: "player", ref: "", x: 2, y: 9, dx: 0, dy: 0, to: -1 }, { type: "exit", ref: "", x: 36, y: 9, dx: 0, dy: 0, to: -1 }] });
      touch(); go(M().levels.length - 1);
    }, "plain", { disabled: M().levels.length >= 50 }), button(L("A partir de um desenho", "From a drawing"), () => Sketch.open(level(), l => { M().levels.push(l); touch(); go(M().levels.length - 1); }), "plain", { id: "from-drawing", disabled: M().levels.length >= 50, title: L("Uma fotografia de um papel, ou uma imagem feita no computador", "A photo of a sheet of paper, or a picture made on the computer") }), el("span", { className: "space" }), el("label", { className: "zoom" }, L("Zoom", "Zoom"), (() => { const s = el("select", {}, [1, 1.5, 2, 3, 4].map(z => el("option", { value: String(z) }, `${z}×`))); s.value = String(S.zoom); s.oninput = () => { S.zoom = Number(s.value); }; return s; })()));
  }
  function resize(columns, rows) {
    const l = level(), old = l.tiles, extra = rows - old.length;
    l.tiles = Array.from({ length: rows }, (_, y) => { const row = old[y - extra] ?? ".".repeat(columns); return row.length >= columns ? row.slice(0, columns) : row + row.at(-1).repeat(columns - row.length); }); // cresce para cima e para a direita
    for (const o of [...l.objects, ...l.zones]) { o.y = Math.max(0, o.y + extra); o.x = Math.min(o.x, columns - 1); }
  }
  function drawPanel() {
    const l = level(), o = chosen(), parts = [];
    if (S.chosen?.kind === "object" && o) {
      const t = thing(o), names = { player: L("Começo", "Start"), exit: L("Saída", "Exit"), coin: L("Moeda", "Coin"), checkpoint: L("Ponto de controlo", "Checkpoint") };
      parts.push(el("h2", {}, names[o.type] ?? t.name), pair(Field.number("X", o, "x", { min: 0, max: l.tiles[0].length - 1, step: 0.5 }), Field.number("Y", o, "y", { min: 0, max: l.tiles.length - 1, step: 0.5 })));
      if (travels(o)) parts.push(group(L("Percurso, em quadrados", "Path, in tiles"), pair(Field.number(L("Para o lado", "Sideways"), o, "dx", { min: -200, max: 200, step: 0.5 }), (o.type !== "enemy" || t.behaviour === 1) && Field.number(L("Para baixo", "Down"), o, "dy", { min: -200, max: 200, step: 0.5 })), el("p", { className: "hint" }, o.type === "enemy" && t.behaviour !== 1 ? L("Com 0, anda até às paredes e às bordas.", "With 0, it walks until walls and edges.") : L("Também podes arrastar a bola amarela.", "You can also drag the yellow ball."))));
      if (o.type === "enemy" && t.behaviour === 2) parts.push(el("p", { className: "hint" }, L("Este inimigo fica parado. Muda isso na aba Inimigos.", "This enemy stays still. Change that in the Enemies tab.")));
      if (o.type === "exit") parts.push(Field.select(L("Leva a", "Leads to"), o, "to", [[-1, L("Nível seguinte", "Next level")], ...M().levels.map((_, i) => [i + 1, L("Nível {n}", "Level {n}", { n: i + 1 })]), [0, L("Fim do jogo", "End of the game")]]));
      if (o.type === "trap" && t.timeOn > 0) { o.delay ??= 0; parts.push(Field.number(L("Atraso (s)", "Delay (s)"), o, "delay", { min: 0, max: 60, step: 0.1 })); }
      parts.push(button(L("Apagar", "Delete"), removeChosen, "danger"));
    } else if (S.chosen?.kind === "zone" && o) {
      parts.push(el("h2", {}, L("Zona", "Zone")), Field.text(L("Nome", "Name"), o, "name"), pair(Field.number("X", o, "x", { min: 0, max: 400 }), Field.number("Y", o, "y", { min: 0, max: 200 })), pair(Field.number(L("Largura", "Width"), o, "w", { min: 1, max: 400 }), Field.number(L("Altura", "Height"), o, "h", { min: 1, max: 200 })), group(L("Ambiente dentro da zona", "Environment inside the zone"), environmentFields(o.env)), button(L("Apagar", "Delete"), removeChosen, "danger"));
    } else {
      const size = { get w() { return l.tiles[0].length; }, set w(v) { resize(Math.round(v), l.tiles.length); }, get h() { return l.tiles.length; }, set h(v) { resize(l.tiles[0].length, Math.round(v)); } }, many = M().levels.length;
      const swap = by => { const a = M().levels, i = S.index; [a[i], a[i + by]] = [a[i + by], a[i]]; S.index += by; touch(); refresh(); };
      parts.push(el("h2", {}, L("Nível {n}", "Level {n}", { n: S.index + 1 })), Field.text(L("Nome", "Name"), l, "title"), Field.select(L("Mundo", "World"), l, "world", M().worlds.map(w => [w.id, w.name]), { after: drawTools }), Field.sound(L("Música", "Music"), l, "music", { track: "music" }),
        pair(Field.number(L("Largura", "Width"), size, "w", { min: 20, max: 400 }), Field.number(L("Altura", "Height"), size, "h", { min: 12, max: 100 })), group(L("Ambiente", "Environment"), environmentFields(l.env)),
        el("div", { className: "bar" }, button("←", () => swap(-1), "small", { disabled: S.index === 0, "aria-label": L("Pôr antes", "Move earlier") }), button("→", () => swap(1), "small", { disabled: S.index >= many - 1, "aria-label": L("Pôr depois", "Move later") }), button(L("Duplicar", "Duplicate"), () => { M().levels.splice(S.index + 1, 0, structuredClone(l)); S.index++; touch(); refresh(); }),
          button(L("Apagar nível", "Delete level"), event => { if (!event.target.dataset.sure) { event.target.dataset.sure = 1; event.target.textContent = L("Apagar mesmo?", "Really delete?"); return; } M().levels.splice(S.index, 1); S.chosen = null; touch(); refresh(); }, "danger", { disabled: many < 2 })));
    }
    panel.replaceChildren(...parts.flat().filter(Boolean));
  }
  function refresh() { drawList(); drawTools(); drawPanel(); }
  return { refresh, draw, state: S, apply };
}
