"use strict";
// O editor de níveis em 3D: pinta-se a altura do chão e põem-se as coisas em cima. Vê-se logo de lado, e roda-se à volta.
function levelEditor3d(root) {
  const S = { index: 0, floor: 0, tool: { kind: "select" }, height: 1, chosen: null, yaw: .45, pitch: .85, zoom: 1, cursor: null, drag: null, missed: new Set(), checked: "" };
  const list = el("div", { className: "chips" }), tools = el("div", { className: "tools" }), canvas = el("canvas", { tabIndex: 0, className: "stage", id: "view3d" }), panel = el("div", { className: "panel" }), hint = el("p", { className: "hint" }), bar = el("div", { className: "bar" });
  root.append(el("div", { className: "center" }, el("div", { className: "bar" }, list), canvas, bar, tools, hint), panel);
  const level = () => M().levels[S.index = Math.min(S.index, M().levels.length - 1)], width = () => level().tiles[0].length, tilesOf = (l = level(), f = S.floor) => f ? l.floors[f - 1].tiles : l.tiles, every = l => [l, ...l.floors], floorName = f => f ? L("{n}.º andar", "Floor {n}", { n: f }) : L("Chão", "Ground"), chosen = () => S.chosen, find = o => Model3D.find(M(), o), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const travels = o => o.type === "enemy" ? find(o)?.behaviour !== 2 : Boolean(find(o)?.moves), stretches = o => o.type === "prop" && Boolean(Figures.LIST[find(o)?.figure]?.stretch);
  let picks = [], spots = [], view = null;

  function draw() {
    const l = level(), k = devicePixelRatio || 1, w = Math.max(80, canvas.clientWidth) * k, h = Math.max(80, canvas.clientHeight) * k, g = canvas.getContext("2d"), world = M().worlds.find(x => x.id === l.world) ?? M().worlds[0], cols = width(), rows = l.tiles.length;
    if (canvas.width !== Math.round(w) || canvas.height !== Math.round(h)) { canvas.width = Math.round(w); canvas.height = Math.round(h); }
    Paint3D.sky(g, w, h, world, true);
    const tallest = S.tallest, pitch = S.pitch, probe = Paint3D.view({ yaw: S.yaw, pitch, scale: 1 }), corners = [[0, 0], [cols, 0], [0, rows], [cols, rows]].flatMap(([x, z]) => [probe.at(x - .5, 0, z - .5), probe.at(x - .5, tallest, z - .5)]), xs = corners.map(c => c[0]), ys = corners.map(c => c[1]), scale = Math.min(w * .94 / (Math.max(...xs) - Math.min(...xs)), h * .92 / (Math.max(...ys) - Math.min(...ys))) * S.zoom, pan = S.pan ?? [0, 0];
    view = Paint3D.view({ yaw: S.yaw, pitch, scale, x: w / 2 - (Math.max(...xs) + Math.min(...xs)) / 2 * scale + pan[0] * k, y: h / 2 - (Math.max(...ys) + Math.min(...ys)) / 2 * scale + pan[1] * k });
    const things = [];
    const add = (o, alpha = 1, dx = 0, dy = 0, dz = 0) => { const t = find(o); if (!t) return; const { w: ow, d: od } = Model3D.spread(M(), o), flat = stretches(o); things.push({ o, thing: t, x: o.x + dx + (flat ? (ow - 1) / 2 : 0), y: Model3D.y(l, o) + dy, z: o.z + dz + (flat ? (od - 1) / 2 : 0), w: ow, d: od, turn: o.type === "player" ? Math.PI : 0, alpha }); };
    for (const o of l.objects) { add(o); if (travels(o) && (o.dx || o.dy || o.dz)) add(o, .35, o.dx, o.dy, o.dz); }
    if (S.cursor && S.tool.kind === "object") add(Model3D.blank(S.tool.type, S.tool.ref, S.cursor.x, S.cursor.z, { floor: S.floor, y: S.cursor.on ?? (Model3D.ground(l, S.cursor.x, S.cursor.z, S.floor) === null ? S.height : stretches(S.tool) ? Math.max(S.height, Model3D.ground(l, S.cursor.x, S.cursor.z, S.floor) + 1) : null) }), .5);
    picks = []; Paint3D.level(g, view, [{ tiles: l.tiles, thick: 0 }, ...l.floors], world, things, { picks, time: App.clock, active: S.floor, plane: S.height });
    spots = things.filter(t => t.alpha === 1).map(t => { const tall = Math.max(.5, ...(Figures.LIST[t.thing.figure] ?? Figures.LIST.crate).parts.map(p => p[3] + p[6] / 2)) * (t.thing.size ?? 1), [x, y] = view.at(t.x, t.y + tall / 2, t.z); return { o: t.o, x, y, r: Math.max(.45, tall / 2, t.w * .35) * view.scale, deep: view.near(t.x, t.z) + t.y * .5 }; });
    for (const s of spots) {
      if (S.missed.has(s.o)) { g.strokeStyle = "#e4485a"; g.lineWidth = 3 * k; g.setLineDash([6 * k, 4 * k]); g.beginPath(); g.arc(s.x, s.y, s.r, 0, 7); g.stroke(); g.setLineDash([]); }
      if (s.o === chosen()) { g.strokeStyle = "#fff"; g.lineWidth = 3 * k; g.beginPath(); g.arc(s.x, s.y, s.r, 0, 7); g.stroke(); const o = s.o; if (o.dx || o.dy || o.dz) { const y = Model3D.y(l, o); g.setLineDash([6 * k, 5 * k]); g.beginPath(); g.moveTo(...view.at(o.x, y + .3, o.z)); g.lineTo(...view.at(o.x + o.dx, y + o.dy + .3, o.z + o.dz)); g.stroke(); g.setLineDash([]); } if (o.y !== null) { g.strokeStyle = "rgb(43 34 56 / .5)"; g.lineWidth = 2 * k; g.beginPath(); g.moveTo(...view.at(o.x, o.y, o.z)); g.lineTo(...view.at(o.x, Model3D.ground(l, o.x, o.z, o.floor) ?? 0, o.z)); g.stroke(); } }
    }
    if (S.cursor && S.tool.kind !== "select" && S.tool.kind !== "object") { const y = S.tool.kind === "ground" || S.floor && S.cursor.y === null ? S.height : S.cursor.y ?? 0; g.strokeStyle = "#fff"; g.lineWidth = 3 * k; Paint3D.path(g, [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]].map(([a, b]) => view.at(S.cursor.x + a, y, S.cursor.z + b)), "rgb(255 255 255 / .3)"); g.stroke(); }
    redrawThumbs(tools); check();
  }
  /** Avisa do que não se consegue apanhar. Só faz a conta quando o nível muda. */
  function check() {
    const l = level(), key = JSON.stringify([l.tiles, l.floors, l.objects, M().player, M().props, M().traps]); if (S.checked === key || S.drag) return;
    S.checked = key; S.missed = new Set(l.tiles.length * width() > 3600 ? [] : Model3D.missed(M(), l)); hint.textContent = S.missed.size ? L("O que tem um círculo vermelho está fora do alcance do boneco, pelas minhas contas. Aproxima-o, ou põe uma plataforma pelo caminho.", "What has a red circle is out of the character's reach, by my calculations. Bring it closer, or put a platform on the way.") : HINTS()[S.tool.kind];
  }
  const HINTS = () => ({ select: L("Carrega numa coisa para a mudar, ou arrasta-a. O botão direito roda a vista, o do meio desloca-a e a roda do rato aproxima.", "Click a thing to change it, or drag it. The right button turns the view, the middle one moves it and the wheel zooms."), ground: L("Pinta o chão com esta altura. Um clique com o botão direito apaga, e arrastar com ele roda a vista.", "Paint the ground at this height. Right-click erases, and dragging with it turns the view."), up: L("Sobe o chão.", "Raises the ground."), down: L("Desce o chão.", "Lowers the ground."), water: L("Quem cai na água perde um coração.", "Falling into the water costs a heart."), erase: L("Tira o chão e o que estiver em cima.", "Removes the ground and what's on it."), object: L("Carrega no mapa para pôr.", "Click on the map to place it.") });

  // ---------- mexer ----------
  const spot = event => { const [x, y] = mouse(event, canvas); return [x, y]; };
  const kindOf = right => right ? "erase" : S.tool.kind;
  /** O quadrado por baixo do rato. A pôr coisas, também conta o cimo de uma plataforma: on é a altura dela. */
  const cellAt = p => {
    if (S.tool.kind === "object" && !stretches(S.tool)) for (const o of level().objects.filter(stretches).sort((a, b) => (b.y ?? 0) - (a.y ?? 0))) { const { w, d } = Model3D.spread(M(), o), y = Model3D.y(level(), o), [x, z] = view.back(p[0], p[1], y); if (x > o.x - .5 && x < o.x + w - .5 && z > o.z - .5 && z < o.z + d - .5) return { x: clamp(Math.round(x), 0, width() - 1), z: clamp(Math.round(z), 0, level().tiles.length - 1), y, on: y }; }
    return picks.findLast(c => Paint3D.inside(p, c.spot));
  }, thingAt = ([x, y]) => spots.filter(s => Math.hypot(s.x - x, s.y - y) < s.r).sort((a, b) => b.deep - a.deep)[0]?.o;
  const setTile = (x, z, c) => { const t = tilesOf(); if (t[z] && x >= 0 && x < t[z].length) t[z] = t[z].slice(0, x) + c + t[z].slice(x + 1); };
  function paint(cell, right) {
    const l = level(), kind = kindOf(right), now = Model3D.ground(l, cell.x, cell.z, S.floor) ?? (S.floor ? S.height - (kindOf(right) === "up" ? 1 : 0) : 0), letter = h => h < 1 ? "." : Model3D.HEIGHTS[Math.min(h, 30)];
    if (kind === "ground") setTile(cell.x, cell.z, letter(S.height)); if (kind === "water" && !S.floor) setTile(cell.x, cell.z, "~");
    if (kind === "up" || kind === "down") { S.drag.to ??= now + (kind === "up" ? 1 : -1); setTile(cell.x, cell.z, letter(S.drag.to)); }
    if (kind === "erase") { setTile(cell.x, cell.z, "."); l.objects = l.objects.filter(o => o.type === "player" || o.x !== cell.x || o.z !== cell.z || o.floor !== S.floor); S.chosen = null; }
    if (kind === "object") {
      const { type, ref } = S.tool; if (type === "player") l.objects = l.objects.filter(o => o.type !== "player");
      // Em cima de uma plataforma, à altura escolhida, ou no chão deste andar. No mesmo quadrado podem estar várias coisas, a alturas diferentes
      const y = cell.on ?? (stretches({ type, ref }) ? Math.max(S.height, (cell.y ?? 0) + 1) : cell.y === null ? S.height : null);
      if (l.objects.some(o => o.type === type && o.ref === ref && o.x === cell.x && o.z === cell.z && (o.y ?? -1) === (y ?? -1) && o.floor === S.floor)) return;
      l.objects.push(S.chosen = Model3D.blank(type, ref, cell.x, cell.z, { floor: S.floor, y })); drawPanel();
    }
    touch();
  }
  canvas.addEventListener("contextmenu", e => e.preventDefault());
  canvas.addEventListener("pointerdown", event => {
    canvas.focus(); canvas.setPointerCapture(event.pointerId);
    const p = spot(event), cell = cellAt(p), right = event.button === 2;
    if (right) { S.drag = { turn: [event.clientX, S.yaw, event.clientY, S.pitch], click: cell ?? true }; return; } // arrastar vira a vista, e só um clique é que apaga
    if (event.button === 1) { const [a, b] = S.pan ?? [0, 0]; S.drag = { pan: [event.clientX - a, event.clientY - b] }; return; }
    if (S.tool.kind === "select") { const o = thingAt(p); S.chosen = o ?? null; S.drag = o ? { move: o, from: cell && [cell.x - o.x, cell.z - o.z] } : { turn: [event.clientX, S.yaw, event.clientY, S.pitch] }; drawPanel(); return; }
    if (!cell) { S.drag = { turn: [event.clientX, S.yaw, event.clientY, S.pitch] }; return; }
    S.drag = { paint: true, last: `${cell.x},${cell.z}` }; paint(cell, false);
  });
  canvas.addEventListener("pointermove", event => {
    const p = spot(event), cell = cellAt(p); S.cursor = cell ?? null;
    if (S.drag?.pan) S.pan = [event.clientX - S.drag.pan[0], event.clientY - S.drag.pan[1]];
    if (S.drag?.turn) {
      const [x, yaw, y, pitch] = S.drag.turn;
      if (Math.hypot(event.clientX - x, event.clientY - y) > 4) S.drag.click = null;
      if (!S.drag.click) { S.yaw = yaw - (event.clientX - x) * .008; S.pitch = clamp(pitch + (event.clientY - y) * .006, .35, 1.4); }
    }
    if (S.drag?.move && cell) { const o = S.drag.move, [a, b] = S.drag.from ?? [0, 0]; o.x = clamp(cell.x - Math.round(a), 0, width() - 1); o.z = clamp(cell.z - Math.round(b), 0, level().tiles.length - 1); touch(); }
    if (S.drag?.paint && cell && S.drag.last !== `${cell.x},${cell.z}`) { S.drag.last = `${cell.x},${cell.z}`; if (S.tool.type !== "player") paint(cell, false); }
  });
  for (const type of ["pointerup", "pointercancel"]) canvas.addEventListener(type, () => { if (S.drag) { const c = S.drag.click; if (type === "pointerup" && c?.spot && S.tool.kind !== "select") paint(c, true); S.drag = null; drawPanel(); } });
  canvas.addEventListener("pointerleave", () => { S.cursor = null; });
  canvas.addEventListener("wheel", event => { event.preventDefault(); const r = canvas.getBoundingClientRect(), before = S.zoom, [a, b] = S.pan ?? [0, 0], x = event.clientX - r.left - r.width / 2, y = event.clientY - r.top - r.height / 2; S.zoom = clamp(S.zoom * (event.deltaY < 0 ? 1.12 : .89), .5, 6); const k = S.zoom / before; S.pan = [x - (x - a) * k, y - (y - b) * k]; }, { passive: false });
  canvas.addEventListener("keydown", event => {
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key], o = chosen();
    if (o && way) { o.x = clamp(o.x + way[0], 0, width() - 1); o.z = clamp(o.z + way[1], 0, level().tiles.length - 1); } else if (o && (event.key === "Delete" || event.key === "Backspace")) remove(o); else if (o && (event.key === "PageUp" || event.key === "PageDown")) o.y = Math.max(0, Model3D.y(level(), o) + (event.key === "PageUp" ? .5 : -.5)); else return;
    event.preventDefault(); touch(); drawPanel();
  });
  const remove = o => { level().objects = level().objects.filter(x => x !== o); S.chosen = null; };
  /** Junta ou tira uma fila de um lado, e leva as coisas atrás. */
  function grow(side, by) {
    const l = level(), rows = l.tiles.length, cols = width(), across = side === "left" || side === "right"; if ((across ? cols : rows) + by < 2 || (across ? cols : rows) + by > 80) return;
    for (const f of every(l)) if (across) f.tiles = f.tiles.map(r => side === "left" ? by > 0 ? `.${r}` : r.slice(1) : by > 0 ? `${r}.` : r.slice(0, -1)); else if (by > 0) f.tiles[side === "front" ? "unshift" : "push"](".".repeat(cols)); else f.tiles[side === "front" ? "shift" : "pop"]();
    for (const o of l.objects) { if (side === "left") o.x += by; if (side === "front") o.z += by; }
    l.objects = l.objects.filter(o => o.x >= 0 && o.z >= 0 && o.x < width() && o.z < l.tiles.length); touch(); refresh();
  }

  function drawPanel() {
    const l = level(), o = chosen(), again = { after: drawPanel }, parts = [];
    if (o && l.objects.includes(o)) {
      const t = find(o), names = { player: L("Começo", "Start"), coin: L("Moeda", "Coin"), exit: L("Saída", "Exit"), checkpoint: L("Ponto de controlo", "Checkpoint") }, air = { get on() { return o.y !== null; }, set on(v) { o.y = v ? Model3D.y(l, o) : null; } };
      parts.push(el("div", { className: "heading" }, el("h2", {}, names[o.type] ?? t?.name), button(L("Apagar", "Delete"), () => { remove(o); touch(); drawPanel(); }, "danger small")));
      if (l.floors.length) parts.push(Field.select(L("Andar", "Floor"), o, "floor", every(l).map((_, f) => [f, floorName(f)])));
      parts.push(group(L("Altura", "Height"), Field.check(L("Numa altura à parte do chão", "At a height apart from the ground"), air, "on", again), o.y !== null && num(L("Altura (quadrados)", "Height (squares)"), o, "y", 0, 40, .5)));
      if (stretches(o)) { const size = { get w() { return o.w || t.w; }, set w(v) { o.w = v; }, get d() { return o.d || t.d; }, set d(v) { o.d = v; } }; parts.push(group(L("Tamanho", "Size"), pair(num(L("Largura", "Width"), size, "w", 1, 30), num(L("Fundo", "Depth"), size, "d", 1, 30)))); }
      if (travels(o)) parts.push(group(L("Percurso", "Path"), pair(num(L("Para a direita", "To the right"), o, "dx", -60, 60, .5), num(L("Para trás", "Backwards"), o, "dz", -60, 60, .5)), num(L("Para cima", "Upwards"), o, "dy", -40, 40, .5), el("p", { className: "hint" }, o.type === "enemy" ? L("Com tudo a 0, anda por onde quiser.", "With everything at 0, it goes where it likes.") : L("Vai e volta até lá.", "It goes there and back."))));
      if (o.type === "exit") parts.push(group(L("Saída", "Exit"), Field.select(L("Leva a", "Leads to"), o, "to", [[-1, L("O nível seguinte", "The next level")], [0, L("O fim do jogo", "The end of the game")], ...M().levels.map((x, i) => [i + 1, `${i + 1}. ${x.title}`])])));
      if (o.type === "trap" && t?.timeOn) { o.delay ??= 0; parts.push(num(L("Atraso (s)", "Delay (s)"), o, "delay", 0, 20, .1)); }
    } else {
      const side = (text, id) => el("div", { className: "row" }, el("span", {}, text), el("span", { className: "bar" }, button("−", () => grow(id, -1), "small", { "aria-label": `${text}: ${L("tirar uma fila", "remove a row")}` }), button("+", () => grow(id, 1), "small", { "aria-label": `${text}: ${L("juntar uma fila", "add a row")}` })));
      parts.push(el("h2", {}, L("Nível {n}", "Level {n}", { n: S.index + 1 })), Field.text(L("Nome", "Name"), l, "title", { after: drawList }), Field.select(L("Mundo", "World"), l, "world", M().worlds.map(w => [w.id, w.name])), Field.sound(L("Música", "Music"), l, "music", { track: "music" }),
        group(L("Tamanho: {w} por {d}", "Size: {w} by {d}", { w: width(), d: l.tiles.length }), side(L("À frente", "Ahead"), "front"), side(L("Atrás", "Behind"), "back"), side(L("Esquerda", "Left"), "left"), side(L("Direita", "Right"), "right")),
        S.floor > 0 && group(floorName(S.floor), num(L("Grossura (quadrados)", "Thickness (squares)"), l.floors[S.floor - 1], "thick", .2, 10, .1), button(L("Apagar este andar", "Delete this floor"), () => { l.floors.splice(S.floor - 1, 1); l.objects = l.objects.filter(o => o.type === "player" || o.floor !== S.floor); for (const o of l.objects) if (o.floor === S.floor) o.floor = 0; else if (o.floor > S.floor) o.floor--; S.floor--; touch(); refresh(); }, "danger")),
        el("div", { className: "bar" }, button(L("Duplicar", "Duplicate"), () => { M().levels.splice(S.index + 1, 0, structuredClone(l)); S.index++; touch(); refresh(); }), M().levels.length > 1 && button(L("Apagar nível", "Delete level"), () => { M().levels.splice(S.index, 1); S.index = Math.max(0, S.index - 1); S.chosen = null; touch(); refresh(); }, "danger")));
    }
    panel.replaceChildren(...parts.flat(2).filter(Boolean));
  }
  const drawList = () => list.replaceChildren(...M().levels.map((l, i) => button(`${i + 1}. ${l.title}`, () => { S.index = i; S.floor = 0; S.chosen = null; S.zoom = 1; S.pan = null; refresh(); }, "small", { "aria-pressed": String(i === S.index) })), button(L("+ Nível", "+ Level"), () => { M().levels.push(Model3D.level(L("Nível {n}", "Level {n}", { n: M().levels.length + 1 }), level().world, ["...........", ".111111111.", ".111111111.", ".111111111.", ".111111111.", ".111111111.", ".111111111.", ".111111111.", ".111111111.", "..........."], ["", ".....F.....", "", "", "", "", "", "", ".....P.....", ""])); S.index = M().levels.length - 1; S.chosen = null; touch(); refresh(); }, "small"));
  function drawTools() {
    const same = t => t.kind === S.tool.kind && t.type === S.tool.type && t.ref === S.tool.ref, make = (tool, name, drawIt) => { const c = el("canvas", { width: 32, height: 32, "aria-hidden": "true" }), b = button("", () => { S.tool = tool; if (tool.kind !== "select") S.chosen = null; S.checked = ""; drawTools(); drawPanel(); }, "", { "aria-pressed": String(same(tool)) }); b.append(c, el("span", {}, name)); b.redraw = () => { const g = c.getContext("2d"); g.clearRect(0, 0, 32, 32); drawIt(g); }; return b; };
    const world = M().worlds.find(x => x.id === level().world) ?? M().worlds[0], tile = (h, color = world.ground, mark) => g => { const v = Paint3D.view({ yaw: .6, pitch: .6, scale: 17, x: 16, y: 23 }); Paint3D.level(g, v, [h], { ...world, ground: color, ground2: color }, [], { grid: false }); if (mark) { g.fillStyle = "#2b2238"; g.font = "bold 17px system-ui"; g.textAlign = "center"; g.fillText(mark, 16, 21); } }, icon = thing => g => Paint3D.thumb(g, thing), section = (title, ...buttons) => el("section", {}, el("h2", {}, title), el("div", { className: "palette" }, buttons.filter(Boolean)));
    tools.replaceChildren(section(L("Chão", "Ground"), make({ kind: "select" }, L("Mexer", "Select"), g => { g.fillStyle = "#fff"; g.strokeStyle = "#2b2238"; g.lineWidth = 2; g.beginPath(); [[9, 4], [9, 24], [14, 19], [18, 28], [22, 26], [18, 17], [25, 17]].forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); g.stroke(); }), make({ kind: "ground" }, L("Chão", "Ground"), tile("1")), make({ kind: "up" }, L("Subir", "Raise"), tile("1", world.ground, "+")), make({ kind: "down" }, L("Descer", "Lower"), tile("1", world.ground, "−")), !S.floor && make({ kind: "water" }, L("Água", "Water"), g => { Paint3D.path(g, [[4, 18], [18, 10], [28, 17], [14, 26]], world.water); }), make({ kind: "erase" }, L("Borracha", "Eraser"), g => { g.fillStyle = "#e88a9a"; g.strokeStyle = "#2b2238"; g.lineWidth = 2; g.beginPath(); g.roundRect(6, 11, 20, 11, 3); g.fill(); g.stroke(); })),
      section(L("Coisas", "Things"), make({ kind: "object", type: "player", ref: "" }, L("Começo", "Start"), icon(M().player)), make({ kind: "object", type: "exit", ref: "" }, L("Saída", "Exit"), icon(M().exit)), make({ kind: "object", type: "coin", ref: "" }, L("Moeda", "Coin"), icon(M().coin)), make({ kind: "object", type: "checkpoint", ref: "" }, L("Ponto de controlo", "Checkpoint"), icon(M().checkpoint))),
      ...[["enemy", L("Inimigos", "Enemies")], ["trap", L("Armadilhas", "Traps")], ["prop", L("Objetos", "Props")]].map(([type, title]) => section(title, ...M()[Model3D.LIST[type]].map(t => make({ kind: "object", type, ref: t.id }, t.name, icon(t))))));
    const turn = by => () => { S.yaw += by; };
    const goTo = f => { S.floor = f; S.chosen = null; if (f) S.height = clamp(Math.max(S.height, ...level().floors[f - 1].tiles.flatMap(r => [...r].map(Model3D.heightOf))), 1, 30); if (f && S.tool.kind === "water") S.tool = { kind: "ground" }; refresh(); };
    const above = () => { const l = level(), top = Math.max(1, ...every(l).flatMap(f => f.tiles.flatMap(r => [...r].map(Model3D.heightOf)))); l.floors.push({ thick: 1, tiles: l.tiles.map(r => ".".repeat(r.length)) }); S.height = Math.min(30, top + 3); S.tool = { kind: "ground" }; touch(); goTo(l.floors.length); };
    bar.replaceChildren(el("div", { className: "floors", role: "group", "aria-label": L("Andares", "Floors") }, every(level()).map((_, f) => button(floorName(f), () => goTo(f), "small", { "aria-pressed": String(f === S.floor) })), button(L("+ Andar por cima", "+ Floor above"), above, "small")), Field.range(L("Altura a pintar", "Height to paint"), S, "height", { min: 1, max: 30, step: 1, after: () => { if (!["ground", "object"].includes(S.tool.kind)) { S.tool = { kind: "ground" }; S.checked = ""; drawTools(); } } }), el("span", { className: "space" }), button("↺", turn(-Math.PI / 4), "small", { "aria-label": L("Rodar a vista para a esquerda", "Turn the view left"), title: L("Rodar a vista para a esquerda", "Turn the view left") }), button("↻", turn(Math.PI / 4), "small", { "aria-label": L("Rodar a vista para a direita", "Turn the view right"), title: L("Rodar a vista para a direita", "Turn the view right") }), button("−", () => { S.zoom = clamp(S.zoom / 1.25, .5, 5); }, "small", { "aria-label": L("Afastar", "Zoom out") }), button("+", () => { S.zoom = clamp(S.zoom * 1.25, .5, 5); }, "small", { "aria-label": L("Aproximar", "Zoom in") }));
  }
  function refresh() { S.checked = ""; S.floor = Math.min(S.floor, level().floors.length); S.tallest = Math.max(1, ...every(level()).flatMap(f => f.tiles.flatMap(r => [...r].map(Model3D.heightOf))), ...level().objects.map(o => o.y ?? 0)) + .7; /* só aqui, para a vista não saltar enquanto se pinta */ if (!level().objects.includes(S.chosen)) S.chosen = null; drawList(); drawTools(); drawPanel(); }
  return { refresh, draw, state: S, view: () => view };
}
