"use strict";
// Faz um nível a partir de um desenho: uma fotografia de um papel, ou uma imagem feita no computador.
// Quem lê a imagem é a ferramenta Level Design (ui/drawing/), que só se carrega quando faz falta.
const Sketch = (() => {
  const PARTS = ["weights-1", "weights-2", "letters", "words", "reader"], NS = "http://www.w3.org/2000/svg";
  let ready = null;
  const load = () => ready ??= PARTS.reduce((before, name) => before.then(() => new Promise((ok, no) => document.head.append(el("script", { src: `drawing/${name}.js`, onload: ok, onerror: () => { ready = null; no(new Error(name)); } })))), Promise.resolve());
  const saying = (pt, en) => lang === "pt" ? pt : en;
  /** O que cada coisa pode ser: { código: [nome, tipo, ref] }. */
  function choices() {
    const out = { "#": [L("Chão", "Ground")], "=": [L("Prancha", "Plank")], P: [L("Começo", "Start"), "player"], F: [L("Saída", "Exit"), "exit"], o: [L("Moeda", "Coin"), "coin"], C: [L("Ponto de controlo", "Checkpoint"), "checkpoint"] };
    for (const [type, list] of [["enemy", M().enemies], ["trap", M().traps], ["prop", M().props]]) for (const t of list) out[`${type}:${t.id}`] = [t.name, type, t.id];
    return out;
  }
  /** O que um nome quer dizer aqui: primeiro as coisas deste jogo, depois as palavras do costume. */
  function guess(name, can) {
    const plain = Words.plain(name), own = Object.entries(can).find(([k, [n]]) => k.includes(":") && Words.plain(n) === plain); if (own) return own[0];
    const letter = Words.meaning(name, Words.PLATFORMER); if (!letter || can[letter]) return letter; const [type, ref] = { ...Model.create.letters, s: ["trap", "saw"], e: ["trap", "electric"], l: ["prop", "lift"], v: ["prop", "bird"] }[letter] ?? [];
    return can[`${type}:${ref}`] ? `${type}:${ref}` : Object.keys(can).find(k => k.startsWith(`${type}:`)) ?? "";
  }
  /** O nível, com as mesmas regras de um feito à mão. what diz o que é cada nome. */
  function build(result, what, cols, before) {
    const can = choices(), names = [...new Set(result.elements.map(e => Reader.nameOf(e, saying)))], secret = Object.fromEntries(names.map((n, i) => [n, ["#", "="].includes(what[n]) ? what[n] : what[n] ? String.fromCharCode(0xE000 + i) : ""])), objects = [];
    let rows = Reader.trim(Reader.map(result, secret, { cols, say: saying })).map(r => r.padEnd(20, r.at(-1) === "#" ? "#" : ".")); rows = [...Array(Math.max(0, 12 - rows.length)).fill(".".repeat(rows[0].length)), ...rows];
    const tiles = rows.map((r, y) => r.replace(/[\uE000-\uF8FF]/g, (c, x) => { const [, type, ref = ""] = can[what[names[c.charCodeAt(0) - 0xE000]]]; objects.push({ type, ref, x, y, dx: 0, dy: 0, to: -1 }); return "."; })), solid = (x, y) => "#=".includes(tiles[y]?.[x] ?? ".");
    const flies = o => o.type === "coin" || o.type === "prop" || o.type === "enemy" && M().enemies.find(e => e.id === o.ref)?.behaviour === 1;
    for (const o of objects) if (!flies(o)) for (let n = 1; n < 4; n++) if (solid(o.x, o.y + n)) { o.y += n - 1; break; } // no desenho ficou um bocadinho no ar
    const only = objects.filter(o => o.type === "player"), ground = right => { const xs = [...tiles[0]].map((_, x) => x); if (right) xs.reverse(); for (const x of xs.slice(1)) { const y = tiles.findIndex((_, y) => solid(x, y)); if (y > 0 && !objects.some(o => o.x === x && o.y === y - 1)) return { x, y: y - 1 }; } return { x: right ? tiles[0].length - 2 : 1, y: tiles.length - 2 }; };
    for (const extra of only.slice(1)) objects.splice(objects.indexOf(extra), 1); const lost = { player: !only.length, exit: !objects.some(o => o.type === "exit") };
    if (lost.player) objects.push({ type: "player", ref: "", ...ground(false), dx: 0, dy: 0, to: -1 }); if (lost.exit) objects.push({ type: "exit", ref: "", ...ground(true), dx: 0, dy: 0, to: -1 });
    const title = result.texts.find(t => t.use === "title")?.text;
    return { level: { title: title ? title[0].toUpperCase() + title.slice(1) : String(M().levels.length + 1), world: before.world, music: { ...before.music }, tiles, zones: [], env: { ...before.env }, objects }, lost };
  }
  const squares = r => { const sides = r.elements.filter(e => e.shape !== "line").map(e => Math.min(e.w, e.h)).filter(v => v > r.width / 90).sort((a, b) => a - b); return Math.max(20, Math.min(80, Math.round(r.width / (sides[Math.floor(sides.length * .3)] ?? r.width / 40)))); };
  async function see(url) {
    const img = new Image(); img.src = url; await img.decode(); const z = Math.min(1, 2400 / Math.max(img.naturalWidth, img.naturalHeight)), c = el("canvas", { width: Math.round(img.naturalWidth * z), height: Math.round(img.naturalHeight * z) }), g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0, c.width, c.height);
    url = Reader.upright(c, url); return { ...Reader.read(g.getImageData(0, 0, c.width, c.height), { words: [...Words.all, ...Object.values(choices()).map(x => x[0])] }), url };
  }
  const PENCILS = ["#d8412f", "#1f77b4", "#2f8f4e", "#b8640a", "#7d4fb5", "#c43d84", "#14808a", "#6b6f12"];
  /** Pede uma imagem e mostra o que percebeu dela. done recebe o nível. */
  /** given é um desenho já lido no Rabisco: { url, result }. */
  async function open(before, done, given) {
    const [file] = given ? [{}] : await easytp.pick([".png", ".jpg", ".jpeg", ".webp"]); if (!file) return;
    notice(L("A olhar para o desenho...", "Looking at the drawing..."), 20000); await new Promise(r => setTimeout(r, 60)); const url = given?.url ?? new URL(easytp.url(file.file), document.baseURI).href; let result;
    try { await load(); result = given ? { ...given.result, url } : await see(url); } catch { return notice(L("Não consegui abrir esta imagem. Usa PNG, JPG ou WebP.", "I couldn't open this picture. Use PNG, JPG or WebP.")); }
    notice(""); if (!result.elements.length) return notice(L("Não encontrei nada neste desenho. Experimenta uma imagem com mais luz, ou com traços mais fortes.", "I found nothing in this drawing. Try a picture with more light, or stronger lines."), 9000);
    const can = choices(), names = [...new Set(result.elements.map(e => Reader.nameOf(e, saying)))], what = Object.fromEntries(names.map(n => [n, guess(n, can)])), S = { cols: squares(result) }, pencil = n => PENCILS[names.indexOf(n) % PENCILS.length];
    const svg = (tag, props) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(props)) n.setAttribute(k, v); return n; }, picture = svg("svg", { viewBox: `0 0 ${result.width} ${result.height}`, role: "img", "aria-label": L("O desenho", "The drawing") }); picture.append(svg("image", { href: result.url, width: result.width, height: result.height }));
    const draw = () => { picture.querySelectorAll("rect").forEach(r => r.remove()); for (const e of result.elements) { const n = Reader.nameOf(e, saying); picture.append(svg("rect", { x: e.x, y: e.y, width: e.w, height: e.h, rx: 6, fill: "none", stroke: pencil(n), "stroke-width": what[n] ? 4 : 2, "vector-effect": "non-scaling-stroke", ...(!what[n] && { "stroke-dasharray": "6 6" }) })); } };
    const rows = names.map(n => { const pick = el("select", { "aria-label": n, onchange: () => { what[n] = pick.value; draw(); } }, el("option", { value: "" }, L("Não conta", "Doesn't count")), Object.entries(can).map(([k, [name]]) => el("option", { value: k }, name))); pick.value = what[n]; const row = el("label", { className: "sketch-row" }, el("i"), el("span", {}, `${n} × ${result.elements.filter(e => Reader.nameOf(e, saying) === n).length}`), pick); row.style.setProperty("--pencil", pencil(n)); return row; });
    const many = el("output", {}, String(S.cols)), slide = el("input", { type: "range", min: 20, max: 100, value: S.cols, oninput: () => { S.cols = +slide.value; many.textContent = slide.value; } });
    const dialog = el("dialog", { className: "sketch" }, el("form", { method: "dialog" }, el("h2", {}, L("O que é cada coisa?", "What is each thing?")), el("div", { className: "sketch-work" }, picture, el("div", { className: "sketch-side" }, rows, el("label", { className: "field range" }, el("span", {}, L("Quadrados ao comprido", "Squares across")), many, slide))), el("div", { className: "bar" }, el("button", { value: "ok", className: "main" }, L("Fazer o nível", "Make the level")), el("button", { value: "" }, L("Cancelar", "Cancel")))));
    dialog.addEventListener("close", () => { dialog.remove(); if (dialog.returnValue !== "ok") return; const { level, lost } = build(result, what, S.cols, before); done(level); if (lost.player || lost.exit) notice(lost.player && lost.exit ? L("O desenho não tinha início nem saída. Pus um de cada, muda-os de sítio se quiseres.", "The drawing had no start or exit. I added one of each, move them if you like.") : lost.player ? L("O desenho não tinha início. Pus um, muda-o de sítio se quiseres.", "The drawing had no start. I added one, move it if you like.") : L("O desenho não tinha saída. Pus uma, muda-a de sítio se quiseres.", "The drawing had no exit. I added one, move it if you like."), 9000); });
    draw(); document.body.append(dialog); dialog.showModal();
  }
  return { open };
})();
