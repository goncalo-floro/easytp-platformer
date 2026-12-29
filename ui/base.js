"use strict";
// O que todas as abas usam: textos em várias línguas, estado, desfazer e campos.
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...children) => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) if (value !== undefined && value !== false) key in node && key !== "list" ? node[key] = value : node.setAttribute(key, value);
  node.append(...children.flat(3).filter(c => c !== null && c !== undefined && c !== false));
  return node;
};
let lang = "pt";
/** Um texto da interface. As outras línguas estão em lang.js. */
const L = (pt, en, vars) => textIn(lang, pt, en, vars);
const button = (text, onclick, className = "", props = {}) => el("button", { type: "button", onclick, className, ...props }, text);

const App = { model: null, tab: "player", clock: 0, tabs: {}, pending: null, past: [], future: [], last: "", refresh() { this.tabs[this.tab]?.refresh?.(); } };
const M = () => App.model;
/** 2D e 3D são dois tipos de jogo à parte: cada um tem os seus dados, as suas abas e os seus ficheiros. */
const is3d = (model = M()) => model?.kind === "3d", rules = () => is3d() ? Model3D : Model;

// ---------- desfazer: guarda o jogo sem as imagens, que nunca mudam depois de juntas ----------
const snapshot = () => JSON.stringify({ ...M(), assets: undefined });
let settling = 0;
/** Chama-se depois de qualquer mudança. Mudanças seguidas, como arrastar, contam como uma. */
function touch() {
  clearTimeout(settling);
  settling = setTimeout(settle, 350);
  status();
}
function settle() {
  const last = App.pending;
  App.pending = null; last?.();
  clearTimeout(settling);
  const now = snapshot();
  if (now === App.last) return;
  App.past.push(App.last); App.past.splice(0, App.past.length - 100);
  App.future = []; App.last = now;
  status(); save();
}
function restore(text) { App.model = { ...JSON.parse(text), assets: M().assets }; App.last = text; Assets.use(M()); status(); save(); App.refresh(); }
function undo() { settle(); if (App.past.length) { App.future.push(App.last); restore(App.past.pop()); } }
function redo() { settle(); if (App.future.length) { App.past.push(App.last); restore(App.future.pop()); } }
let saving = 0;
/** O que se guarda: o jogo, só com os ficheiros que usa, e as abas em que já se viu o tutorial. */
const draftOf = () => JSON.stringify({ ...M(), assets: Assets.used(M()), seen: Tutorial.seen, other: App.other ? { ...App.other, assets: Assets.used(App.other) } : undefined });
function save() { clearTimeout(saving); saving = setTimeout(() => easytp.save(draftOf()), 1200); }

const PROBLEMS = {
  one_player: v => L("Nível {n}: tem de haver um começo, e só um.", "Level {n}: there must be exactly one start.", v), one_goal: v => L("Nível {n}: falta uma saída.", "Level {n}: there is no exit.", v),
  no_ground: v => L("Nível {n}: falta o chão.", "Level {n}: there is no ground.", v), bad_exit: v => L("Nível {n}: uma saída leva a um nível que não existe.", "Level {n}: an exit leads to a missing level.", v),
  no_idle: v => L("{name}: falta a animação de estar parado.", "{name}: the idle animation is missing.", v), no_frames: v => L("{name}: falta uma imagem.", "{name}: needs an image.", v),
  many_moves: () => L("O boneco pode ter até 6 movimentos.", "The character can have up to 6 moves.")
};
function status() {
  const [first] = rules().problems(M());
  $("problem").textContent = first ? PROBLEMS[first[0]](first[1]) : "";
  $("create").disabled = $("try").disabled = Boolean(first);
  $("undo").disabled = !App.past.length && snapshot() === App.last;
  $("redo").disabled = !App.future.length;
}
const notice = (text, time = 5000) => { $("notice").textContent = text; clearTimeout(notice.timer); notice.timer = setTimeout(() => { $("notice").textContent = ""; }, time); };

// ---------- campos: ligam-se a uma propriedade de um objeto ----------
const Field = {
  /** Um número. */
  number(label, target, key, { min = -9999, max = 9999, step = 1, hint, after } = {}) {
    const input = el("input", { type: "number", min, max, step, value: target[key] });
    input.addEventListener("input", () => { const v = input.valueAsNumber; if (Number.isFinite(v)) { target[key] = Math.min(max, Math.max(min, v)); touch(); after?.(); } });
    input.addEventListener("change", () => { input.value = target[key]; });
    return el("label", { className: "field", title: hint }, el("span", {}, label), input);
  },
  range(label, target, key, { min, max, step, hint, after } = {}) {
    const value = el("b", {}, String(target[key])), input = el("input", { type: "range", min, max, step, value: target[key] });
    input.addEventListener("input", () => { target[key] = input.valueAsNumber; value.textContent = input.value; touch(); after?.(); });
    return el("label", { className: "field range", title: hint }, el("span", {}, label), value, input);
  },
  text(label, target, key, { max = 60, after, done } = {}) {
    const input = el("input", { type: "text", maxLength: max, value: target[key] });
    input.addEventListener("input", () => { target[key] = input.value; touch(); after?.(); });
    if (done) { input.addEventListener("input", () => { App.pending = done; }); input.addEventListener("change", () => settle()); }
    return el("label", { className: "field" }, el("span", {}, label), input);
  },
  check(label, target, key, { after, hint } = {}) {
    const input = el("input", { type: "checkbox", checked: Boolean(target[key]) });
    input.addEventListener("input", () => { target[key] = input.checked; touch(); after?.(); });
    return el("label", { className: "check", title: hint }, input, el("span", {}, label));
  },
  color(label, target, key, { after } = {}) {
    const input = el("input", { type: "color", value: target[key] });
    input.addEventListener("input", () => { target[key] = input.value; touch(); after?.(); });
    return el("label", { className: "field" }, el("span", {}, label), input);
  },
  /** options: [[valor, texto]] */
  select(label, target, key, options, { after } = {}) {
    const input = el("select", {}, options.map(([value, text]) => el("option", { value: String(value) }, text)));
    input.value = String(target[key]);
    input.addEventListener("input", () => { target[key] = options[input.selectedIndex][0]; touch(); after?.(); });
    return el("label", { className: "field" }, el("span", {}, label), input);
  },
  /** Um som, numa das faixas ui, sfx ou music: escolher, juntar um ficheiro, ouvir e volume. */
  sound(label, target, key, { track = "sfx" } = {}) {
    const music = track === "music";
    const box = el("div", { className: "sound" });
    const draw = () => {
      const ref = target[key] ??= { id: "", volume: 1 };
      const all = Object.values(M().assets).filter(a => a.kind === "sound");
      const input = el("select", { "aria-label": label }, el("option", { value: "" }, L("Nenhum", "None")), all.map(a => el("option", { value: a.id }, a.name)), el("option", { value: "+" }, L("Juntar um ficheiro...", "Add a file...")));
      input.value = ref.id;
      input.addEventListener("input", async () => {
        if (input.value !== "+") { ref.id = input.value; touch(); if (!music) Assets.listen(ref); return draw(); }
        input.value = ref.id;
        const [file] = await pickFiles("sound");
        if (file) await addFile(file, "sound", id => { ref.id = id; }, track);
        draw();
      });
      const volume = el("input", { type: "range", min: 0, max: 2, step: 0.05, value: ref.volume, title: L("Volume", "Volume"), "aria-label": `${label}: ${L("volume", "volume")}` });
      volume.addEventListener("input", () => { ref.volume = volume.valueAsNumber; touch(); });
      volume.addEventListener("change", () => { if (!music) Assets.listen(ref); });
      box.replaceChildren(el("span", {}, label), input, button("▶", () => Assets.listen(ref), "small", { disabled: !ref.id, "aria-label": `${L("Ouvir", "Play")}: ${label}` }), ...(ref.id ? [volume] : []));
    };
    draw();
    return box;
  }
};
const group = (title, ...children) => el("fieldset", {}, el("legend", {}, title), children);
const pair = (...children) => el("div", { className: "pair" }, children);

const ACCEPT = { image: [".png", ".webp", ".jpg", ".jpeg"], sound: [".wav", ".ogg", ".mp3"], game: [".json"], model: [".glb"] };
/** Pede ficheiros do computador. Vêm só referências, porque ficam onde estão até se criar o projeto. */
const pickFiles = (kind, multiple = false) => easytp.pick(ACCEPT[kind], multiple);
async function addFile(file, kind, done, track) {
  try { const id = await Assets.add(M(), file, kind, track); done(id); touch(); return id; } catch (e) {
    notice(e.message === "big" ? L("Essa imagem é grande demais: o máximo é 4096 por 4096.", "That image is too big: the limit is 4096 by 4096.") : kind === "model" ? L("Não consegui abrir esse modelo. Usa um .glb, com menos de 20 MB.", "I couldn't open that model. Use a .glb under 20 MB.") : kind === "image" ? L("Não consegui abrir essa imagem. Usa PNG, JPG ou WebP.", "I couldn't open that image. Use PNG, JPG or WebP.") : L("Não consegui abrir esse som. Usa WAV, OGG ou MP3.", "I couldn't open that sound. Use WAV, OGG or MP3."));
  }
}
/** Pergunta em quantos quadros se corta uma imagem. Devolve 0 se a pessoa desistir. */
function askFrames(asset) {
  return new Promise(resolve => {
    const guess = Math.max(1, Math.min(60, asset.w % asset.h === 0 ? asset.w / asset.h : 1)), input = el("input", { type: "number", min: 1, max: 60, value: guess }), canvas = el("canvas", { width: asset.w, height: asset.h });
    const draw = () => { const g = canvas.getContext("2d"), n = Math.max(1, input.valueAsNumber || 1); g.clearRect(0, 0, asset.w, asset.h); g.drawImage(Assets.image(asset), 0, 0); g.fillStyle = "#e4485a"; for (let i = 1; i < n; i++) g.fillRect(Math.round(i * asset.w / n), 0, Math.max(1, asset.w / 300), asset.h); };
    input.addEventListener("input", draw);
    const dialog = el("dialog", {}, el("form", { method: "dialog" }, el("h2", {}, L("Quantos quadros tem esta imagem?", "How many frames does this image have?")), canvas, el("p", { className: "hint" }, L("Se for uma fila de desenhos iguais em tamanho, diz quantos são. Se for só um, deixa 1.", "If it is a row of equally sized drawings, say how many. If it is just one, leave 1.")),
      el("label", { className: "field" }, el("span", {}, L("Quadros", "Frames")), input), el("div", { className: "bar" }, el("button", { value: "ok", className: "main" }, L("Usar", "Use")), el("button", { value: "", formNoValidate: true }, L("Cancelar", "Cancel")))));
    dialog.addEventListener("close", () => { resolve(dialog.returnValue === "ok" ? Math.min(60, Math.max(1, Math.round(input.valueAsNumber) || 1)) : 0); dialog.remove(); });
    document.body.append(dialog);
    draw(); dialog.showModal(); input.select();
  });
}
/** Pede imagens e devolve os quadros. */
async function askImages() {
  const files = await pickFiles("image", true), frames = [];
  for (const file of files) {
    const id = await addFile(file, "image", () => {});
    if (!id) continue;
    const n = files.length > 1 ? 1 : await askFrames(M().assets[id]);
    for (let i = 0; i < n; i++) frames.push({ image: id, i, n });
  }
  return frames;
}
const KEYS = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"].map(k => [k, k]).concat([["Left", "←"], ["Right", "→"], ["Up", "↑"], ["Down", "↓"], ["Space", "Space"], ["Shift", "Shift"], ["Ctrl", "Ctrl"], ["Enter", "Enter"], ["Tab", "Tab"], ["Escape", "Esc"], ["Comma", ","], ["Period", "."]]);

// ---------- campos que aparecem em vários sítios ----------
const impactFields = v => [
  pair(Field.number(L("Dano (corações)", "Damage (hearts)"), v, "damage", { min: 0, max: 99 }), Field.number(L("Atordoa (s)", "Stun (s)"), v, "stun", { min: 0, max: 30, step: 0.1, hint: L("Não consegue fazer nada", "Can't do anything") })),
  pair(Field.number(L("Prende (s)", "Root (s)"), v, "root", { min: 0, max: 30, step: 0.1, hint: L("Fica preso ao sítio, mas ainda ataca", "Stuck in place, but can still attack") }), Field.number(L("Lento (s)", "Slow (s)"), v, "slow", { min: 0, max: 30, step: 0.1 })),
  Field.range(L("Velocidade quando está lento", "Speed while slowed"), v, "slowSpeed", { min: 0.1, max: 1, step: 0.05 }),
  pair(Field.number(L("Empurra para longe", "Push away"), v, "kx", { min: -1000, max: 1000, step: 10 }), Field.number(L("Empurra para cima", "Push up"), new Proxy(v, { get: (t, k) => k === "up" ? -t.ky : t[k], set: (t, k, n) => { t[k === "up" ? "ky" : k] = k === "up" ? -n : n; return true; } }), "up", { min: -1000, max: 1000, step: 10 }))
];
const environmentFields = env => [
  ...[["gravity", L("Gravidade", "Gravity"), 0, 3], ["acceleration", L("Aceleração", "Acceleration"), 0.05, 3], ["friction", L("Atrito (perto de 0 é gelo)", "Friction (near 0 is ice)"), 0.01, 3], ["airControl", L("Controlo no ar", "Air control"), 0, 3], ["speed", L("Velocidade a andar", "Walking speed"), 0.1, 3],
    ["jump", L("Altura do salto", "Jump height"), 0.1, 3], ["maxFall", L("Velocidade máxima a cair", "Maximum falling speed"), 0.1, 3]].map(([key, label, min, max]) => Field.range(label, env, key, { min, max, step: 0.05 })),
  pair(Field.number(L("Vento para o lado", "Sideways wind"), env, "windX", { min: -500, max: 500, step: 10 }), Field.number(L("Vento para baixo", "Downward wind"), env, "windY", { min: -2000, max: 2000, step: 10 }))
];
/** Botões para escolher um de vários, com o teclado também. */
function picker(items, chosen, pick, className = "list") {
  const box = el("div", { className });
  box.append(...items.map(({ id, name, draw, warn }) => {
    const canvas = draw && el("canvas", { width: 32, height: 32, "aria-hidden": "true" });
    const b = button("", () => pick(id), "", { "aria-pressed": String(id === chosen) });
    b.append(...[canvas, el("span", {}, name), warn && el("i", { title: warn }, "!")].filter(Boolean));
    if (draw) b.redraw = () => { const g = canvas.getContext("2d"); g.imageSmoothingEnabled = Boolean(App.model?.smooth); g.clearRect(0, 0, 32, 32); draw(g); };
    return b;
  }));
  return box;
}
const thumb = frame => g => { const [w, h] = Assets.size(frame); Assets.draw(g, frame, 16, 16, { scale: Math.min(2, 30 / w, 30 / h), center: true }); };
const redrawThumbs = root => { for (const b of root.querySelectorAll("button")) b.redraw?.(); };
/** O sítio do rato dentro de um canvas, nas medidas dele. */
const mouse = (event, canvas) => { const r = canvas.getBoundingClientRect(); return [(event.clientX - r.left) / r.width * canvas.width, (event.clientY - r.top) / r.height * canvas.height]; };
/** Azulejos e fundo de um mundo. */
const Scenery = {
  world: id => M().worlds.find(w => w.id === id) ?? M().worlds[0],
  tile(g, world, column, row, x, y) { if (world.skyTop) return; const img = Assets.image(world.tiles); if (Assets.ready(img)) g.drawImage(img, column * 16, row * 16, 16, 16, x, y, 16, 16); },
  background(g, world, left, top, width, height, camera = left) {
    if (world.skyTop) { g.save(); g.translate(left, top); g.beginPath(); g.rect(0, 0, width, height); g.clip(); Paint3D.sky(g, width, height, world); g.restore(); return; } // um cenário em 3D são só cores
    const sky = Assets.image(world.sky);
    if (Assets.ready(sky)) g.drawImage(sky, 0, 0, sky.naturalWidth, sky.naturalHeight, left, top, width, height);
    for (const [part, speed] of [["far", 0.2], ["near", 0.45]]) {
      const img = Assets.image(world[part]);
      if (!Assets.ready(img)) continue;
      const w = img.naturalWidth, y = top + height - img.naturalHeight;
      for (let x = left - (camera * speed % w + w) % w; x < left + width; x += w) g.drawImage(img, Math.round(x), y);
    }
  }
};
