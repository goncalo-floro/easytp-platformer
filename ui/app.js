"use strict";
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...children) => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) key in node ? node[key] = value : node.setAttribute(key, value);
  node.append(...children);
  return node;
};
const state = { hero: "sprout", theme: "forest", own: null, options: {}, maps: Levels.EXAMPLES.map(m => [...m]), current: 0, tool: "#", history: [], play: null, cursor: null };
const heroImage = () => state.hero === "own" ? state.own.sheet : hero(state.hero);
const map = () => state.maps[state.current];
let clock = 0;

// ---------- escolher uma coisa entre várias ----------
function choices(box, items, chosen, pick) {
  box.replaceChildren(...items.map(({ id, name, draw }) => {
    const canvas = el("canvas", { width: 32, height: 32, "aria-hidden": "true" });
    const b = el("button", { type: "button", role: "radio", "aria-checked": String(id === chosen()), tabIndex: id === chosen() ? 0 : -1, onclick: () => { pick(id); choices(box, items, chosen, pick); box.querySelector("[aria-checked=true]").focus(); } }, canvas, name);
    b.addEventListener("keydown", event => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
      if (!step) return;
      event.preventDefault();
      box.children[(items.findIndex(i => i.id === id) + step + items.length) % items.length].click();
    });
    b.redraw = () => { const g = canvas.getContext("2d"); g.imageSmoothingEnabled = false; g.clearRect(0, 0, 32, 32); draw(g); };
    return b;
  }));
}
const redraw = box => { for (const b of box.children) b.redraw?.(); };

function look(tool) {
  const option = id => tool.options.find(o => o.id === id);
  const drawHeroes = () => choices($("heroes"), [...Object.entries(option("hero").choices).map(([id, name]) => ({ id, name, draw: g => ready(hero(id)) && g.drawImage(hero(id), 0, 0, 16, 16, 0, 0, 32, 32) })),
    ...(state.own ? [{ id: "own", name: say("own"), draw: g => g.drawImage(state.own.sheet, 0, 0, 16, 16, 0, 0, 32, 32) }] : [])], () => state.hero, id => { state.hero = id; });
  drawHeroes();
  choices($("themes"), Object.entries(option("theme").choices).map(([id, name]) => ({ id, name, draw: g => {
    const w = world(id);
    if (ready(w.sky)) g.drawImage(w.sky, 60, 60, 32, 32, 0, 0, 32, 32);
    if (ready(w.hills_near)) g.drawImage(w.hills_near, 0, 126, 32, 32, 0, 0, 32, 32);
    if (ready(w.tiles)) for (const x of [0, 16]) g.drawImage(w.tiles, 32, 32, 16, 16, x, 20, 16, 16);
  } })), () => state.theme, id => { state.theme = id; });

  $("image").addEventListener("change", async () => {
    try {
      state.own = await ownImage($("image").files[0]);
      state.hero = "own";
    } catch { $("problem").textContent = say("bad_image"); return; }
    $("problem").textContent = "";
    drawHeroes();
  });

  for (const o of tool.options) {
    state.options[o.id] = o.default;
    if (["hero", "theme", "example-levels"].includes(o.id)) continue;
    let field;
    if (o.type === "number") {
      const value = el("b", {}, String(o.default)), input = el("input", { type: "range", min: o.min, max: o.max, step: o.id === "lives" ? 1 : 0.5, value: o.default });
      input.addEventListener("input", () => { state.options[o.id] = input.valueAsNumber; value.textContent = input.value; });
      field = el("label", { className: "range" }, el("span", {}, o.name), value, input);
    } else if (o.type === "bool") {
      const input = el("input", { type: "checkbox", checked: o.default });
      input.addEventListener("input", () => { state.options[o.id] = input.checked; });
      field = el("label", { className: "check" }, input, o.name);
    } else {
      const input = el("select", {}, ...Object.entries(o.choices).map(([id, name]) => new Option(name, id)));
      if (texts === TEXTS.en && o.id === "language") input.value = state.options[o.id] = "en";
      input.addEventListener("input", () => { state.options[o.id] = input.value; });
      field = el("label", { className: "select" }, el("span", {}, o.name), input);
    }
    $("rules").append(field);
  }
}

/** Aceita uma imagem sozinha ou os 10 quadros em fila, e devolve-a pronta para o jogo. */
async function ownImage(file) {
  const image = await createImageBitmap(file), frames = Math.round(image.width / image.height) === 10 ? 10 : 1;
  const sheet = el("canvas", { width: 160, height: 16 }), g = sheet.getContext("2d"), icon = el("canvas", { width: 128, height: 128 }), i = icon.getContext("2d");
  const width = image.width / frames, scale = 16 / Math.max(width, image.height);
  g.imageSmoothingEnabled = i.imageSmoothingEnabled = image.height > 64;
  for (let n = 0; n < 10; n++) g.drawImage(image, frames === 10 ? n * width : 0, 0, width, image.height, n * 16 + (16 - width * scale) / 2, 16 - image.height * scale, width * scale, image.height * scale);
  i.drawImage(image, 0, 0, width, image.height, 64 - width * scale * 4, 128 - image.height * scale * 8, width * scale * 8, image.height * scale * 8);
  const blob = canvas => new Promise(resolve => canvas.toBlob(resolve, "image/png"));
  return { sheet, files: { "assets/sprites/player.png": await blob(sheet), "assets/icon.png": await blob(icon) } };
}

// ---------- níveis ----------
const TOOLS = [["#", "ground"], ["=", "plank"], ["o", "coin"], ["^", "spikes"], ["w", "walker"], ["f", "flyer"], ["P", "player"], ["F", "goal"], [".", "erase"]];
const remember = () => { state.history.push(JSON.stringify([state.maps, state.current])); state.history.splice(0, state.history.length - 100); };
function put(x, y, key = state.tool) {
  const rows = map();
  if (!(x >= 0 && y >= 0 && x < rows[0].length && y < Levels.ROWS) || rows[y][x] === key) return;
  const set = (row, column, value) => { rows[row] = rows[row].slice(0, column) + value + rows[row].slice(column + 1); };
  if (key === "P") rows.forEach((row, i) => { rows[i] = row.replace("P", "."); }); // só há um começo
  set(y, x, key);
}
function changed() {
  const wrong = state.maps.map((m, i) => [i + 1, Levels.problems(m)[0]]).find(([, problem]) => problem);
  $("problem").textContent = wrong ? say(wrong[1], { n: wrong[0] }) : "";
  $("create").disabled = Boolean(wrong);
  $("play").disabled = Levels.problems(map()).length > 0;
  $("undo").disabled = !state.history.length;
  $("remove").disabled = state.maps.length < 2;
  $("remove").textContent = say("remove");
  $("narrower").disabled = map()[0].length <= Levels.MIN_COLUMNS;
  $("wider").disabled = map()[0].length >= Levels.MAX_COLUMNS;
  $("map").setAttribute("aria-label", say("map", { n: state.current + 1 }));
  $("list").replaceChildren(...state.maps.map((_, i) => el("button", { type: "button", "aria-pressed": String(i === state.current), onclick: () => { stop(); state.current = i; changed(); $("list").children[i].focus(); } }, say("level", { n: i + 1 }))),
    el("button", { type: "button", className: "plain", disabled: state.maps.length >= 20, onclick: () => {
      stop(); remember();
      const width = 40, fresh = Array.from({ length: Levels.ROWS }, (_, y) => (y > 9 ? "#" : ".").repeat(width));
      fresh[9] = ".P" + ".".repeat(width - 5) + "F..";
      state.current = state.maps.push(fresh) - 1;
      changed();
    } }, "+ " + say("add")));
}
function resize(by) {
  remember();
  state.maps[state.current] = map().map((row, y) => by < 0 ? row.slice(0, by) : row + (y > 9 ? "#" : ".").repeat(by));
  changed();
  if (by > 0) $("view").scrollLeft = $("view").scrollWidth;
}
function editor() {
  const canvas = $("map");
  const where = event => { const r = canvas.getBoundingClientRect(); return [Math.floor((event.clientX - r.left) / r.width * map()[0].length), Math.floor((event.clientY - r.top) / r.height * Levels.ROWS)]; };
  let last = null, tool;
  const line = ([x, y]) => { // sem buracos quando o rato anda depressa
    const [fx, fy] = last ?? [x, y], steps = Math.max(Math.abs(x - fx), Math.abs(y - fy), 1);
    for (let i = 0; i <= steps; i++) put(Math.round(fx + (x - fx) * i / steps), Math.round(fy + (y - fy) * i / steps), tool);
    last = [x, y];
  };
  canvas.addEventListener("pointerdown", event => {
    if (state.play || event.button > 2) return;
    canvas.setPointerCapture(event.pointerId);
    remember(); last = null; tool = event.button === 2 ? "." : state.tool;
    line(where(event)); changed();
  });
  canvas.addEventListener("pointermove", event => { state.cursor = where(event); if (last) line(state.cursor); });
  canvas.addEventListener("pointerup", () => { last = null; changed(); });
  canvas.addEventListener("pointercancel", () => { last = null; });
  canvas.addEventListener("pointerleave", () => { if (!last) state.cursor = null; });
  canvas.addEventListener("contextmenu", event => event.preventDefault());
  canvas.addEventListener("keydown", event => {
    if (state.play) return;
    const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    const [x, y] = state.cursor ?? [1, 9];
    if (move) state.cursor = [Math.min(map()[0].length - 1, Math.max(0, x + move[0])), Math.min(Levels.ROWS - 1, Math.max(0, y + move[1]))];
    else if (event.key === " " || event.key === "Enter") { remember(); put(x, y); changed(); }
    else return;
    event.preventDefault();
    const scale = canvas.clientWidth / canvas.width, view = $("view"), left = state.cursor[0] * TILE * scale;
    if (left < view.scrollLeft + 60 || left > view.scrollLeft + view.clientWidth - 60) view.scrollLeft = left - view.clientWidth / 2;
  });
  choices($("tools"), TOOLS.map(([id, name]) => ({ id, name: say(name), draw: g => {
    g.save(); g.scale(id === "F" ? 1 : 2, id === "F" ? 1 : 2);
    if (id === "#" || id === "=") terrain(g, state.theme, [id]);
    else if (id === ".") { g.fillStyle = "#e4485a"; g.fillRect(3, 7, 10, 2); }
    else if (id === "F") thing(g, id, 0.5, 1, 0);
    else thing(g, id, 0, 0, 0, heroImage());
    g.restore();
  } })), () => state.tool, id => { stop(); state.tool = id; });

  $("undo").onclick = () => { stop(); if (state.history.length) [state.maps, state.current] = JSON.parse(state.history.pop()); changed(); };
  $("wider").onclick = () => { stop(); resize(Math.min(10, Levels.MAX_COLUMNS - map()[0].length)); };
  $("narrower").onclick = () => { stop(); resize(-Math.min(10, map()[0].length - Levels.MIN_COLUMNS)); };
  $("remove").onclick = () => {
    if ($("remove").textContent !== say("remove_sure")) { $("remove").textContent = say("remove_sure"); return; }
    stop(); remember(); state.maps.splice(state.current, 1); state.current = Math.min(state.current, state.maps.length - 1); changed();
  };
  $("play").onclick = () => { state.play ? stop() : start(); };
}

// ---------- experimentar ----------
const keys = { left: false, right: false, jump: false };
const KEYS = { ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", Space: "jump", ArrowUp: "jump", KeyW: "jump" };
for (const type of ["keydown", "keyup"]) addEventListener(type, event => {
  if (!state.play) return;
  if (event.code === "Escape" && type === "keydown") return stop();
  if (!KEYS[event.code]) return;
  keys[KEYS[event.code]] = type === "keydown";
  event.preventDefault();
});
addEventListener("blur", () => Object.assign(keys, { left: false, right: false, jump: false }));
function start() {
  state.play = new Play(map(), { lives: state.options.lives, speed: state.options.speed, jump: state.options.jump, doubleJump: state.options["double-jump"] });
  $("play").textContent = say("stop"); $("help").textContent = say("help_play");
  document.body.classList.add("playing");
  $("map").focus();
}
function stop() {
  state.play = null;
  $("play").textContent = say("try"); $("help").textContent = say("help_draw");
  document.body.classList.remove("playing");
}

// ---------- desenhar o ecrã ----------
function drawPreview() {
  const canvas = $("preview"), g = canvas.getContext("2d"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const width = canvas.width = Math.max(160, Math.round(canvas.clientWidth / canvas.clientHeight * 140)), t = calm ? 0 : clock;
  const distance = t * (state.options.speed ?? 7) * TILE, place = Math.round(width * 0.4), jump = state.options.jump ?? 3;
  g.setTransform(1, 0, 0, 1, 0, -30);
  background(g, state.theme, 0, width, distance);
  const { tiles } = world(state.theme);
  if (ready(tiles)) for (let x = -(distance % TILE); x < width; x += TILE) { g.drawImage(tiles, 32, 32, 16, 16, Math.round(x), 148, 16, 16); g.drawImage(tiles, 48, 48, 16, 16, Math.round(x), 164, 16, 16); }
  const phase = (t % 2.2) / 0.72, up = phase < 1 ? 4 * phase * (1 - phase) * (jump + 0.3) * TILE : 0; // salta de dois em dois segundos, à altura escolhida
  sprite(g, heroImage(), calm ? 0 : up ? (phase < 0.5 ? 6 : 7) : 2 + Math.floor(t * 10) % 4, place, 149 - up);
}
function drawMap() {
  const canvas = $("map"), view = $("view"), height = Levels.ROWS * TILE, play = state.play;
  const width = play ? Math.min(map()[0].length * TILE, Math.max(320, Math.round(view.clientWidth / view.clientHeight * height))) : map()[0].length * TILE;
  if (canvas.width !== width) canvas.width = width;
  canvas.style.aspectRatio = `${width} / ${height}`;
  const g = canvas.getContext("2d");
  if (play) {
    play.draw(g, state.theme, heroImage(), width);
    $("problem").textContent = play.over ? say(play.over) : "";
    return;
  }
  background(g, state.theme, 0, width, 0, height - 180);
  g.fillStyle = "rgba(43,34,56,.12)";
  for (let x = 1; x < width / TILE; x++) g.fillRect(x * TILE, 0, 1, height);
  for (let y = 1; y < Levels.ROWS; y++) g.fillRect(0, y * TILE, width, 1);
  terrain(g, state.theme, map());
  map().forEach((row, y) => [...row].forEach((key, x) => { if (!".#=".includes(key)) thing(g, key, x, y, clock, heroImage()); }));
  if (state.cursor) { g.strokeStyle = "#fff"; g.lineWidth = 2; g.strokeRect(state.cursor[0] * TILE + 1, state.cursor[1] * TILE + 1, TILE - 2, TILE - 2); }
}
let before = 0, left = 0;
function frame(now) {
  const passed = Math.min(0.1, (now - before) / 1000);
  before = now; clock += passed; left += passed;
  for (; left >= 1 / 60; left -= 1 / 60) state.play?.step(keys);
  if ($("look").hidden) { drawMap(); redraw($("tools")); } else { drawPreview(); redraw($("heroes")); redraw($("themes")); }
  requestAnimationFrame(frame);
}

function tabs() {
  const all = [...document.querySelectorAll("[role=tab]")];
  const open = tab => {
    stop(); changed();
    for (const t of all) { t.setAttribute("aria-selected", String(t === tab)); t.tabIndex = t === tab ? 0 : -1; $(t.getAttribute("aria-controls")).hidden = t !== tab; }
  };
  all.forEach((tab, i) => {
    tab.onclick = () => open(tab);
    tab.onkeydown = event => { if (["ArrowLeft", "ArrowRight"].includes(event.key)) { all[1 - i].focus(); open(all[1 - i]); } };
  });
}

easytp.ready.then(({ tool, lang }) => {
  texts = TEXTS[lang] ?? TEXTS.en;
  document.documentElement.lang = texts === TEXTS.pt ? "pt" : "en";
  for (const node of document.querySelectorAll("[data-t]")) node.textContent = say(node.dataset.t);
  $("preview").setAttribute("aria-label", say("preview"));
  $("heroes").setAttribute("aria-label", say("hero")); $("themes").setAttribute("aria-label", say("theme"));
  look(tool); editor(); tabs(); stop(); changed();
  $("create").onclick = () => {
    stop(); changed();
    const files = Object.fromEntries(state.maps.map((m, i) => [`src/levels/level_${i + 1}.tscn`, Levels.scene(m, i + 1)]));
    const own = state.hero === "own";
    easytp.create({ base: "godot", options: { ...state.options, hero: own ? "sprout" : state.hero, theme: state.theme, "example-levels": false }, files: { ...files, ...(own && state.own.files) } });
  };
  document.body.classList.add("ready");
  requestAnimationFrame(frame);
});
