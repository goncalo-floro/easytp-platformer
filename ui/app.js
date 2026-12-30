"use strict";
// Junta as abas, o "Experimentar" e a criação do projeto.
const listOf = (kind, title, key, make, addLabel) => ({ kind, title, addLabel, list: () => M()[key], insert: item => { const all = M()[key]; all.push(item); return item; }, remove: item => { M()[key] = M()[key].filter(x => x !== item); clean(kind, item.id); }, rename: item => rename(kind, item, M()[key]),
  add() { const item = make(); item.id = Model.slug(item.name, M()[key].map(x => x.id)); return this.insert(item); } });
/** Muda o nome da pasta para acompanhar o nome, em todos os sítios que a usam. */
function rename(kind, item, others) {
  const old = item.id, id = Model.slug(item.name, others.filter(x => x !== item).map(x => x.id));
  if (id === old) return id;
  item.id = id;
  for (const l of M().levels) { for (const o of l.objects) if (o.type === kind && o.ref === old) o.ref = id; if (kind === "world" && l.world === old) l.world = id; }
  if (kind === "world") for (const s of Object.values(M().screens)) if (s.background.world === old) s.background.world = id;
  if (kind === "projectile") for (const c of [M().player, ...M().enemies]) for (const m of c.moves) for (const e of m.effects) if (e.projectile === old) e.projectile = id;
  if (kind === "particle") for (const [target, key] of particlePlaces()) if (target[key] === old) target[key] = id;
  return id;
}
/** Tira dos níveis e dos movimentos o que já não existe. */
function clean(kind, id) {
  for (const l of M().levels) { l.objects = l.objects.filter(o => !(o.type === kind && o.ref === id)); if (kind === "world" && l.world === id) l.world = M().worlds[0].id; }
  if (kind === "world") for (const s of Object.values(M().screens)) if (s.background.world === id) s.background.world = M().worlds[0].id;
  if (kind === "projectile") for (const c of [M().player, ...M().enemies]) for (const m of c.moves) for (const e of m.effects) if (e.projectile === id) e.projectile = "";
  if (kind === "particle") for (const [target, key] of particlePlaces()) if (target[key] === id) target[key] = "";
}
const TABS = () => is3d() ? TABS3D() : ({
  player: [L("Personagem", "Character"), root => studio(root, () => [{ kind: "player", title: "", fixed: true, list: () => [Object.assign(M().player, { id: "player", name: L("Boneco", "Character") })] }])],
  enemies: [L("Inimigos", "Enemies"), root => studio(root, () => [listOf("enemy", L("Inimigos", "Enemies"), "enemies", () => ({ ...Model.make.enemy("", L("Inimigo novo", "New enemy"), "walker", 2, {}) }), L("Novo inimigo", "New enemy"))])],
  projectiles: [L("Projéteis", "Projectiles"), root => studio(root, () => [listOf("projectile", L("Projéteis", "Projectiles"), "projectiles", () => Model.make.projectile("", L("Projétil novo", "New projectile"), "spark", 2, {}), L("Novo projétil", "New projectile"))])],
  world: [L("Mundo", "World"), root => studio(root, () => [
    listOf("prop", L("Objetos", "Props"), "props", () => Model.make.prop("", L("Objeto novo", "New prop"), "crate", 1, {}), L("Novo objeto", "New prop")), listOf("trap", L("Armadilhas", "Traps"), "traps", () => Model.make.trap("", L("Armadilha nova", "New trap"), "spikes", 1, {}), L("Nova armadilha", "New trap")),
    listOf("world", L("Cenários", "Scenery"), "worlds", () => ({ ...M().worlds[0], name: L("Cenário novo", "New scenery") }), L("Novo cenário", "New scenery")),
    { kind: "coin", title: L("Moeda", "Coin"), fixed: true, list: () => [Object.assign(M().coin, { id: "coin", name: L("Moeda", "Coin") })] }, { kind: "checkpoint", title: L("Ponto de controlo", "Checkpoint"), fixed: true, list: () => [Object.assign(M().checkpoint, { id: "checkpoint", name: L("Ponto de controlo", "Checkpoint") })] }, { kind: "exit", title: L("Saída", "Exit"), fixed: true, list: () => [Object.assign(M().exit, { id: "exit", name: L("Saída", "Exit") })] }])],
  levels: [L("Níveis", "Levels"), levelEditor], screens: [L("Ecrãs", "Screens"), screenEditor], particles: [L("Partículas", "Particles"), particleEditor], sounds: [L("Sons", "Sounds"), soundEditor]
});

// ---------- experimentar ----------
const Try = { stop: null };
async function play(args = []) {
  settle(); stopPlaying();
  if (!await findFiles()) return;
  const [x, y] = Runner.spot(); $("game").style.setProperty("--at", `${x}px ${y}px`); $("game").hidden = false; $("game-log").textContent = L("A preparar o jogo...", "Getting the game ready...");
  const problems = [];
  Try.stop = Engine2D.run($("game-box"), M(), args, (type, text) => {
    if (type === "started") $("game-log").textContent = is3d() ? L("Setas ou WASD para andar, espaço para saltar. Com o botão direito do rato viras a câmara, e V troca entre primeira e terceira pessoa.", "Arrows or WASD to walk, space to jump. Hold the right mouse button to turn the camera, and V switches between first and third person.") : L("Setas e espaço para jogar. Os ataques estão nas teclas que escolheste.", "Arrows and space to play. Attacks are on the keys you chose.");
    if (type === "failed") $("game-log").textContent = L("O jogo não arrancou: ", "The game didn't start: ") + (text === "webgl" ? L("este browser não tem o WebGL 2 ligado. Liga a aceleração por hardware nas definições dele, ou usa outro. Podes exportar o jogo na mesma.", "this browser has WebGL 2 turned off. Turn on hardware acceleration in its settings, or use another one. You can still export the game.") : text);
    if (type === "error" && /SCRIPT ERROR|Failed loading|Parse Error/i.test(text)) { problems.push(text); console.warn(text); }
    if (type === "exit") stopPlaying();
  });
  Try.problems = problems;
}
function stopPlaying() { Try.stop?.(); Try.stop = null; $("game").hidden = true; }

// ---------- os ficheiros da pessoa, que podem ter mudado de sítio ----------
/** Confirma que estão todos lá. Se não, ajuda a encontrá-los. Devolve se já se pode continuar. */
/** Abre um jogo: o platformer.json de um projeto, ou a descrição curta que uma IA escreve (ver RECIPE.md). */
async function openText(text, file = "") {
  let data;
  text = text.replace(/^[^{]*```\w*\s*|\s*```[^}]*$/g, ""); // copiado de uma conversa
  try { data = JSON.parse(text); } catch (e) { return showProblems([`${L("Isto não é um JSON certo", "This isn't valid JSON")}: ${e.message}`]); }
  try {
    if (data?.kind === "3d" && !data.levels?.[0]?.tiles) return openRecipe3d(data);
    if (!data?.levels?.[0]?.tiles) {
      const wanted = new Set(); JSON.stringify(data, (_, v) => { if (typeof v === "string" && /\.(png|jpe?g|webp|wav|ogg|mp3)$/i.test(v)) wanted.add(v); return v; });
      const known = {}, near = file && wanted.size ? await easytp.near(file, [...wanted]).catch(() => ({})) : {};
      for (const [name, at] of Object.entries(near)) known[name] = { file: at, size: /\.(png|jpe?g|webp)$/i.test(name) ? await new Promise(done => { const img = new Image(); img.onload = () => done([img.naturalWidth, img.naturalHeight]); img.onerror = () => done(null); img.src = easytp.url(at); }) : null };
      const make = () => Recipe.read(data, name => known[name] ?? { file: `?${name}`, size: [16, 16] }, (pt, en) => lang === "pt" ? pt : en);
      let made = make();
      if (made.problems.length) return showProblems(made.problems);
      const asked = Object.values(made.model.assets).filter(a => a.file.startsWith("?")).map(a => { const name = a.file.slice(1); a.file = ""; return [name, a]; }); // pedem-se a seguir
      if (typeof data.name === "string") made.model.project = data.name; replace(made.model);
      if (asked.length && await findFiles()) { // já se sabe o tamanho das imagens: faz-se outra vez, com as medidas certas
        for (const [name, a] of asked) if (a.file) known[name] = { file: a.file, size: [a.w, a.h] };
        made = make();
        if (made.problems.length) return showProblems(made.problems);
        if (typeof data.name === "string") made.model.project = data.name; replace(made.model);
      }
      if (made.warnings.length) notice(made.warnings[0], 12000);
      return;
    } else {
      const model = (data.kind === "3d" ? Model3D : Model).upgrade(data, lang), assets = Object.values(model.assets), near = file ? await easytp.near(file, assets.map(a => a.path)).catch(() => ({})) : {};
      for (const a of assets) a.file = near[a.path] ?? "";
      replace(model);
    }
    await findFiles();
  } catch { notice(L("Esse ficheiro não é um jogo desta ferramenta.", "That file isn't a game from this tool.")); }
}
/** Uma descrição curta de um jogo em 3D (ver RECIPE3D.md). */
async function openRecipe3d(data) {
  const made = Recipe3D.read(data, (pt, en) => lang === "pt" ? pt : en);
  if (made.problems.length) return showProblems(made.problems);
  if (typeof data.name === "string") made.model.project = data.name;
  replace(made.model);
  if (made.warnings.length) notice(made.warnings[0], 12000);
}
/** O que está mal numa descrição, pronto a devolver a quem a escreveu. */
function showProblems(problems) {
  const copy = button(L("Copiar para a IA corrigir", "Copy for the AI to fix"), () => { list.select(); navigator.clipboard?.writeText(list.value).catch(() => {}); document.execCommand("copy"); copy.textContent = L("Copiado", "Copied"); }, "main");
  const list = el("textarea", { readOnly: true, rows: Math.min(12, problems.length + 1), value: problems.join("\n"), "aria-label": L("O que está mal", "What is wrong") }), dialog = el("dialog", {}, el("form", { method: "dialog" }, el("h2", {}, L("Este ficheiro tem erros", "This file has mistakes")), list, el("div", { className: "bar" }, copy, el("button", { value: "" }, L("Fechar", "Close")))));
  dialog.addEventListener("close", () => dialog.remove());
  document.body.append(dialog); dialog.showModal();
}
async function findFiles() {
  const missing = await Assets.lost(M());
  if (!missing.length) return true;
  return new Promise(resolve => {
    const list = el("div", { className: "missing" }), dialog = el("dialog", {}, el("form", { method: "dialog" }, el("h2", {}, L("Não encontro estes ficheiros", "I can't find these files")), el("p", {}, L("Mudaram de sítio ou de nome. Procura-os outra vez, ou troca-os por outros. Podes escolher vários de uma vez.", "They were moved or renamed. Find them again, or replace them. You can choose several at once.")), list, el("div", { className: "bar" }, el("button", { value: "" }, L("Fechar", "Close")))));
    const draw = () => {
      if (!missing.length) return dialog.close("ok");
      list.replaceChildren(...missing.map(asset => el("div", { className: "row" }, el("span", {}, asset.from), button(L("Procurar", "Find"), async () => {
        const found = await easytp.pick([...ACCEPT.image, ...ACCEPT.sound], true);
        if (!found.length) return;
        const near = await easytp.near(found[0].file, missing.map(a => a.from)), called = a => found.find(f => f.name === a.from) ?? found.find(f => f.name === a.path.split("/").pop()); // com o nome que tinha, ou com o que ficou no projeto
        for (const a of [...missing]) { const file = (called(a) ?? (a === asset && found.length === 1 ? found[0] : null))?.file ?? near[a.from], old = a.file; if (!file) continue; a.file = file; if (await Assets.load(a)) missing.splice(missing.indexOf(a), 1); else a.file = old; }
        save(); App.refresh(); draw();
      }))));
    };
    dialog.addEventListener("close", () => { dialog.remove(); resolve(!missing.length); });
    document.body.append(dialog); dialog.showModal(); draw();
  });
}

// ---------- criar o projeto ----------
async function iconOf(side = 128) {
  const canvas = el("canvas", { width: side, height: side }), g = canvas.getContext("2d");
  if (is3d()) { g.fillStyle = "#a9e0d4"; g.beginPath(); g.roundRect(0, 0, side, side, side * .19); g.fill(); Paint3D.thumb(g, M().player, side); return new Promise(resolve => canvas.toBlob(resolve, "image/png")); }
  const frame = M().player.anims.idle.frames[0], [w, h] = Assets.size(frame);
  g.scale(side / 128, side / 128);
  g.fillStyle = "#a9e0d4"; g.beginPath(); g.roundRect(0, 0, 128, 128, 24); g.fill(); g.imageSmoothingEnabled = M().smooth;
  await Assets.bitmap(Assets.get(frame.image));
  if (frame.image === "player") g.drawImage(Assets.image("player"), 8, 8, 16, 16, 16, 18, 96, 96); else Assets.draw(g, frame, 64, 64, { center: true, scale: 100 / Math.max(w, h) });
  return new Promise(resolve => canvas.toBlob(resolve, "image/png"));
}
/** O que se leva e para que plataformas: { base, platforms }, ou null se a pessoa desistir. */
function askTarget() {
  const list = Targets.list(L, is3d()), names = Targets.names(L), chosen = Object.assign({ base: "ready", platforms: ["windows", "web"], tests: true }, askTarget.last); if (!list.some(([id]) => id === chosen.base)) chosen.base = is3d() ? "godot3d" : "godot";
  return new Promise(resolve => {
    const platforms = el("div", { className: "platforms" }), hint = el("p", { className: "hint", id: "platform-hint" }), go = el("button", { value: "ok", className: "main" }, L("Exportar", "Export"));
    const tests = el("label", { className: "check" }, el("input", { type: "checkbox", name: "tests", checked: chosen.tests, onchange: e => { chosen.tests = e.target.checked; } }), el("span", {}, L("Levar também os testes: no GitHub, cada mudança é confirmada sozinha", "Take the tests too: on GitHub, each change is checked by itself")));
    const update = () => { tests.hidden = chosen.base !== "ready" || !chosen.platforms.includes("web"); hint.textContent = Targets.hint(L, chosen.base, chosen.platforms); go.disabled = !chosen.platforms.length; };
    const draw = () => {
      const can = list.find(([id]) => id === chosen.base)[3];
      chosen.platforms = chosen.platforms.filter(p => can.includes(p));
      if (!chosen.platforms.length) chosen.platforms = [can[0]];
      platforms.replaceChildren(...can.map(id => { const box = el("input", { type: "checkbox", checked: chosen.platforms.includes(id), onchange: () => { chosen.platforms = can.filter(p => p === id ? box.checked : chosen.platforms.includes(p)); update(); } }); return el("label", {}, box, names[id]); }));
      update();
    };
    const dialog = el("dialog", {}, el("form", { method: "dialog" }, el("h2", {}, L("Exportar", "Export")),
      el("fieldset", {}, el("legend", {}, L("O que queres levar?", "What do you want to take?")), ...list.map(([id, title, text]) => el("label", { className: "target" }, el("input", { type: "radio", name: "base", value: id, checked: id === chosen.base, onchange: () => { chosen.base = id; draw(); } }), el("b", {}, title), el("span", {}, text)))),
      el("fieldset", {}, el("legend", {}, L("Para onde? Podes escolher várias.", "For what? You can choose several.")), platforms, hint, tests),
      App.can.includes("pass") && el("p", { className: "next" }, el("button", { value: "showcase", id: "to-showcase" }, L("Fazer capas e vídeo", "Make covers and a video")), el("span", {}, L("Leva imagens dos níveis para a Montra.", "Takes pictures of the levels to Showcase."))),
      el("div", { className: "bar" }, go, el("button", { value: "", formNoValidate: true }, L("Cancelar", "Cancel")))));
    dialog.addEventListener("close", () => { dialog.remove(); if (dialog.returnValue === "showcase") { resolve(null); return toShowcase(); } if (dialog.returnValue) askTarget.last = { ...chosen }; resolve(dialog.returnValue ? chosen : null); });
    draw(); document.body.append(dialog); dialog.showModal();
  });
}
async function create() {
  settle();
  if (!await findFiles()) return;
  const target = await askTarget();
  if (!target) return;
  const { base, platforms } = target, model = { ...M(), assets: Assets.used(M()) }, on = p => platforms.includes(p), options = { hero: model.hero, language: lang === "pt" ? "pt" : "en", example: false, [is3d() ? "windows3d" : "windows"]: Boolean(globalThis.SITE) && on("windows"), web: on("web"), tests: base === "ready" && on("web") && target.tests };
  let files = {};
  if (base === "ready") {
    notice(L("A juntar o jogo...", "Putting the game together..."), 60000);
    try {
      if (on("windows")) files["windows/game/game.zip"] = new Uint8Array(await Engine2D.pack(model));
      if (on("web")) Object.assign(files, { "browser/game.data.js": await Engine2D.web(model), "browser/icon.png": await iconOf(512), ...(options.tests && { "browser/web-tests/tests.json": Targets.tests(model.levels.length, options.language) }) });
    } catch (e) { return notice(L("Não consegui exportar: ", "The export failed: ") + e.message); }
    notice("");
  } else {
    files = base === "pygame" ? Pygame.build(model) : { ...(is3d() ? Godot3D : Godot).build(model), ...Targets.presets(platforms) };
    for (const a of Object.values(model.assets)) files[a.path] = { file: a.file };
    files["assets/icon.png"] = await iconOf(base === "pygame" ? 128 : 512); // o Android quer um grande
  }
  // Assim qualquer uma destas pastas se pode voltar a abrir aqui. Na versão pronta a jogar não vai, porque é para dar a outras pessoas.
  if (base !== "ready") files["platformer.json"] = JSON.stringify(model, (key, value) => key === "file" ? undefined : value);
  clearTimeout(saving); easytp.save(draftOf()); // a interface fecha-se a seguir
  await easytp.create({ base, options, files, name: M().project ?? "" }); // o nome que veio na descrição
}

function open(model) {
  App.model = model; Assets.use(model); App.last = snapshot(); App.past = []; App.future = [];
  layTabs();
  for (const [id, [, make]] of Object.entries(TABS())) { $(id).replaceChildren(); App.tabs[id] = make($(id)); }
  go(TABS()[App.tab] ? App.tab : "player"); App.last = snapshot(); status();
}
/** As abas do tipo de jogo que está aberto. */
function layTabs() {
  const kind = is3d() ? "3d" : "2d", ids = Object.keys(TABS());
  for (const b of $("kinds").children) b.setAttribute("aria-pressed", String(b.value === kind));
  if (layTabs.kind === kind) return;
  layTabs.kind = kind; App.tabs = {};
  $("tabs").replaceChildren(...ids.map(id => button(TABS()[id][0], () => go(id), "", { role: "tab", id: `tab-${id}`, "aria-controls": id, onkeydown: event => { const by = { ArrowRight: 1, ArrowLeft: -1 }[event.key]; if (by) { const next = ids[(ids.indexOf(id) + by + ids.length) % ids.length]; go(next); $(`tab-${next}`).focus(); } } })));
  $("view-tabs").replaceChildren(...ids.map(id => el("main", { id, role: "tabpanel", "aria-labelledby": `tab-${id}`, className: id === "levels" ? "wide" : id === "sounds" ? "plain" : "studio" })));
}

// ---------- 2D ou 3D: são projetos à parte, e um nunca se transforma no outro ----------
const kindPicture = three => { const c = el("canvas", { width: 320, height: 180, "aria-hidden": "true" }), g = c.getContext("2d"), w = Model3D.WORLDS.forest;
  if (three) { Paint3D.sky(g, 320, 180, w); const l = Model3D.create("en"); Paint3D.level(g, Paint3D.view({ yaw: .5, pitch: .62, scale: 27, x: 100, y: 78 }), ["..222..", ".1222~.", ".1111~.", ".11111.", "..111.."], w, [{ thing: l.exit, x: 3, y: 2, z: 0 }, { thing: l.player, x: 2, y: 1, z: 3 }, { thing: l.coin, x: 4, y: 1, z: 3 }, { thing: l.enemies[0], x: 3, y: 1, z: 2 }, { thing: l.props[3], x: 1, y: 1, z: 1 }], { grid: false }); return c; }
  const flat = Model.create("en"), world = flat.worlds[0], pictures = [world.sky, world.far, world.near, world.tiles, "walker", "coin", "player", "exit"].map(id => Assets.image(id === "player" ? Assets.hero("sprout") : Model.BUILTIN[id]));
  Promise.all(pictures.map(p => p?.decode().catch(() => {}))).then(() => { const [sky, far, near, tiles, walker, coin, player, exit] = pictures; g.imageSmoothingEnabled = false; for (const p of [sky, far, near]) g.drawImage(p, 0, 0, 320, 180); const put = (img, n, i, x, y, k = 2) => g.drawImage(img, img.naturalWidth / n * i, 0, img.naturalWidth / n, img.naturalHeight, x, y - img.naturalHeight * k, img.naturalWidth / n * k, img.naturalHeight * k); for (let x = 0; x < 10; x++) { if (x === 6) continue; g.drawImage(tiles, 32, 32, 16, 16, x * 32, 148, 32, 32); } for (let x = 3; x < 6; x++) g.drawImage(tiles, x === 3 ? 16 : x === 5 ? 48 : 32, 64, 16, 16, x * 32, 84, 32, 32); put(player, 17, 0, 44, 148); put(walker, 2, 0, 140, 148); put(coin, 4, 0, 100, 80); put(coin, 4, 0, 144, 80); put(exit, 2, 0, 250, 148); }).catch(() => {});
  return c; };
const freshModel = three => three ? Model3D.create(lang) : Model.create(lang);
/** Começar um projeto: em 2D ou em 3D. Devolve "2d", "3d" ou null. */
function askKind(first = false) {
  return new Promise(resolve => {
    const card = (value, title, text, three) => el("button", { value, className: "kind" }, kindPicture(three), el("b", {}, title), el("span", {}, text));
    const dialog = el("dialog", { className: "kinds" }, el("form", { method: "dialog" }, el("h2", {}, first ? L("Que jogo vais fazer?", "What game will you make?") : L("Começar um jogo novo", "Start a new game")),
      el("div", { className: "cards2" }, card("2d", "2D", L("Visto de lado, em pixel art. Também dá para o fazer de um desenho.", "Seen from the side, in pixel art. You can also make it from a drawing."), false), card("3d", "3D", L("Anda-se para todos os lados, com a câmara atrás.", "Walk in every direction, with the camera behind."), true)),
      el("p", { className: "hint" }, L("São dois tipos de projeto à parte: um não se transforma no outro. Podes ter um de cada.", "They are two separate kinds of project: one doesn't turn into the other. You can have one of each.")), !first && el("div", { className: "bar" }, el("button", { value: "" }, L("Cancelar", "Cancel")))));
    if (first) dialog.addEventListener("cancel", event => event.preventDefault());
    dialog.addEventListener("close", () => { dialog.remove(); resolve(dialog.returnValue || null); });
    document.body.append(dialog); dialog.showModal();
  });
}
/** Trocar entre 2D e 3D: abre o projeto do outro tipo, ou pergunta se se começa um. O que está aberto fica guardado. */
async function switchKind(kind) {
  const three = kind === "3d"; if (three === is3d()) return;
  settle(); stopPlaying();
  const other = App.other, name = three ? "3D" : "2D", now = three ? "2D" : "3D";
  const dialog = el("dialog", {}, el("form", { method: "dialog" }, el("h2", {}, other ? L("Passar para o teu projeto em {name}?", "Go to your {name} project?", { name }) : L("Começar um projeto novo em {name}?", "Start a new {name} project?", { name })),
    el("p", {}, L("O 2D e o 3D são projetos à parte, por isso este não é convertido. O teu jogo em {now} fica guardado tal como está, e voltas a ele no botão {now}.", "2D and 3D are separate projects, so this one isn't converted. Your {now} game stays saved just as it is, and the {now} button brings you back to it.", { now })),
    el("div", { className: "bar" }, el("button", { value: "go", className: "main" }, other ? L("Abrir o meu projeto", "Open my project") : L("Começar em {name}", "Start in {name}", { name })), other && el("button", { value: "new" }, L("Começar outro do zero", "Start another from scratch")), el("button", { value: "" }, L("Ficar aqui", "Stay here")))));
  const answer = await new Promise(resolve => { dialog.addEventListener("close", () => { dialog.remove(); resolve(dialog.returnValue); }); document.body.append(dialog); dialog.showModal(); });
  if (!answer) return;
  const next = answer === "go" && other ? other : freshModel(three);
  if (next !== other) App.tab = "player"; // um jogo novo começa pela primeira aba
  App.other = M(); open(next); save(); await findFiles();
}
/** Abre um projeto novo no lugar do que há do mesmo tipo. O do outro tipo fica como está. */
function replace(model) { if (App.model && is3d(model) !== is3d()) App.other = M(); open(model); save(); }

function go(tab) {
  settle();
  App.tab = tab;
  for (const t of document.querySelectorAll("[role=tab]")) { const on = t.id === `tab-${tab}`; t.setAttribute("aria-selected", String(on)); t.tabIndex = on ? 0 : -1; $(t.id.slice(4)).hidden = !on; if (on && go.ready) $("tabs").scrollTo({ left: t.offsetLeft - 60, behavior: "smooth" }); }
  App.refresh();
  if (go.ready) Tutorial.visit();
}

easytp.ready.then(({ lang: wanted, draft, can, gift }) => {
  App.can = can ?? [];
  lang = ["pt", ...LANGS].includes(wanted) ? wanted : "en"; document.documentElement.lang = lang === "pt" ? "pt-PT" : lang;
  $("kinds").setAttribute("aria-label", L("Tipo de jogo", "Kind of game"));
  $("kinds").replaceChildren(...["2d", "3d"].map(kind => button(kind.toUpperCase(), () => switchKind(kind), "", { value: kind })));
  const names = { undo: L("Desfazer", "Undo"), redo: L("Refazer", "Redo"), file: L("Abrir ou recomeçar", "Open or start over"), help: L("Tutorial", "Tutorial"), try: L("Experimentar", "Try it"), create: L("Exportar", "Export"), "game-stop": L("Voltar a editar", "Back to editing"), "game-again": L("Recomeçar", "Restart") };
  for (const [id, text] of Object.entries(names)) $(id).append(text);
  let saved = null, seen, fresh = ""; // fresh: já se escolheu 2D ou 3D, mas ainda não se mexeu em nada
  try { const old = draft && JSON.parse(draft), up = one => one && (one.kind === "3d" ? Model3D : Model).upgrade(one, lang), other = old?.other;
    if (old) delete old.other;
    fresh = old?.fresh ?? ""; if (fresh) seen = old.seen;
    saved = fresh ? null : up(old); if (saved) { seen = saved.seen; delete saved.seen; }
    try { App.other = up(other) || null; } catch { /* um projeto estragado não estraga o outro */ } } catch { /* um rascunho estragado não impede de começar */ }
  open(saved || freshModel(fresh === "3d"));
  const drawn = gift?.from === "scribble" && gift.work?.elements;
  if (drawn) { // um desenho que já vem lido do Rabisco: passa a um nível do jogo em 2D
    if (is3d()) { const other = App.other ?? freshModel(false); App.other = M(); open(other); }
    const first = !saved, url = new URL(easytp.url(gift.files["drawing.png"]), document.baseURI).href;
    Sketch.open(M().levels[0], l => { if (first) { if (/^\d+$/.test(l.title)) l.title = "1"; M().levels = [l]; } else M().levels.push(l); go("levels"); App.tabs.levels.state.index = M().levels.length - 1; touch(); App.refresh(); }, { url, result: gift.work });
  } else if (!saved && !fresh) askKind(true).then(kind => { if (kind === "3d") open(freshModel(true)); easytp.save(JSON.stringify({ fresh: kind ?? "2d" })); if (go.ready) Tutorial.visit(); });
  let looking = Boolean(saved);
  if (saved) findFiles().finally(() => { looking = false; });
  go.ready = true;
  Tutorial.setup({ button: $("help"), lang, key: "platformer-tutorial", page: () => is3d() ? `3d-${App.tab}` : App.tab, steps: tutorialSteps, seen, save, blocked: () => looking || !$("game").hidden,
    changed: on => { if (!on) notice(L("Tutorial desligado. Liga-o outra vez quando quiseres.", "Tutorial off. Turn it on again whenever you like.")); },
    face(g, step) { // quem fala é o boneco da pessoa
      if (is3d()) { Paint3D.thumb(g, M().player, 24, App.clock); return; }
      const { idle, win } = M().player.anims, frame = Assets.frameAt(step % 2 || !win?.frames.length ? idle : win, App.clock);
      if (frame) Assets.draw(g, frame, 12, 24, { scale: Math.min(1, 24 / Math.max(...Assets.size(frame))) });
    } });

  $("undo").onclick = undo; $("redo").onclick = redo; $("create").onclick = create;
  $("try").onclick = () => play(App.tab === "levels" ? [`--level=${App.tabs.levels.state.index + 1}`] : App.tab === "screens" ? [] : ["--level=1"]);
  $("game-stop").onclick = stopPlaying; $("game-again").onclick = $("try").onclick;
  $("file").onclick = () => {
    const pasted = el("textarea", { rows: 4, spellcheck: false, placeholder: "{ … }", "aria-label": L("O texto do jogo", "The game's text") });
    const dialog = el("dialog", {}, el("form", { method: "dialog" }, el("h2", {}, L("Abrir ou recomeçar", "Open or start over")), el("p", {}, L("O jogo que abrires fica no lugar do que tens do mesmo tipo, 2D ou 3D. Se ainda o quiseres, exporta-o primeiro para Godot ou Pygame: fica lá um platformer.json que podes abrir aqui.", "The game you open takes the place of the one you have of the same kind, 2D or 3D. If you still want that one, export it to Godot or Pygame first: they include a platformer.json you can open here.")),
      el("div", { className: "bar" }, el("button", { value: "open", className: "main" }, L("Abrir um ficheiro", "Open a file")), el("button", { value: "new" }, L("Jogo novo", "New game")), el("button", { value: "" }, L("Cancelar", "Cancel"))),
      el("p", {}, L("Uma IA escreveu-te o jogo? Abre o ficheiro que ela te deu, ou cola aqui o texto.", "Did an AI write your game? Open the file it gave you, or paste the text here."), globalThis.SITE && [" ", el("a", { href: "https://claude.ai/customize/plugins/id/35d8e358-7fca-4007-9054-a715f9166ed2%40anthropic-plugin-directory?via=directory", target: "_blank", rel: "noopener" }, L("Fazer com o Claude", "Make it with Claude"))]), pasted, el("div", { className: "bar" }, el("button", { value: "paste" }, L("Abrir o texto colado", "Open the pasted text")))));
    dialog.addEventListener("close", async () => {
      dialog.remove();
      if (dialog.returnValue === "new") { const kind = await askKind(); if (kind && App.other && (kind === "3d") !== is3d()) switchKind(kind); else if (kind) { App.tab = "player"; replace(freshModel(kind === "3d")); } }
      if (dialog.returnValue === "open") { const [file] = await pickFiles("game"); if (file) openText(await (await fetch(easytp.url(file.file))).text(), file.file); }
      if (dialog.returnValue === "paste") openText(pasted.value);
    });
    document.body.append(dialog); dialog.showModal();
  };
  addEventListener("keydown", event => { if ((event.ctrlKey || event.metaKey) && !/INPUT|TEXTAREA/.test(event.target.tagName) && ["z", "y"].includes(event.key.toLowerCase())) { event.preventDefault(); event.key.toLowerCase() === "y" || event.shiftKey ? redo() : undo(); } });
  Runner.setup();
  document.body.classList.add("ready");
  let before = performance.now();
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  (function frame(now) { if (!calm.matches) App.clock += Math.min(0.1, Math.max(0, now - before) / 1000); before = now; if (!Try.stop) { App.tabs[App.tab].draw?.(); Runner.draw(); } requestAnimationFrame(frame); })(before);
});
