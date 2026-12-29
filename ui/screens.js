"use strict";
// O editor dos ecrãs do jogo: menu, opções, controlos, pausa, corações, vitória e derrota.
const SCREENS = () => ({ main: L("Menu", "Main menu"), options: L("Opções", "Options"), controls: L("Controlos", "Controls"), pause: L("Pausa", "Pause"), hud: L("Durante o jogo", "During the game"), won: L("Vitória", "Victory"), lost: L("Derrota", "Defeat") });
const ACTIONS = () => [["play", L("Jogar do início", "Play from the start")], ["continue", L("Continuar o jogo guardado", "Continue the saved game")], ["retry", L("Tentar do último ponto de controlo", "Try from the last checkpoint")], ["restart", L("Repetir o nível", "Restart the level")], ["resume", L("Continuar", "Resume")], ["options", L("Abrir as opções", "Open the options")], ["controls", L("Abrir os controlos", "Open the controls")], ["menu", L("Ir para o menu", "Go to the menu")], ["back", L("Voltar atrás", "Go back")], ["quit", L("Sair do jogo", "Quit the game")]];
const KINDS = () => ({ text: L("Texto", "Text"), button: L("Botão", "Button"), image: L("Imagem", "Image"), hearts: L("Corações", "Hearts"), boss: L("Vida do boss", "Boss health"), volume: L("Volume", "Volume"), fullscreen: L("Ecrã inteiro", "Full screen"), keys: L("Lista de controlos", "List of controls") });

function screenEditor(root) {
  const S = { screen: "main", i: -1, drag: null };
  const side = el("div", { className: "side" }), canvas = el("canvas", { width: 320, height: 180, tabIndex: 0, className: "screen" }), panel = el("div", { className: "panel" }), adders = el("div", { className: "bar" });
  root.append(side, el("div", { className: "center" }, canvas, adders, el("p", { className: "hint", id: "screen-hint" })), panel);
  const screen = () => M().screens[S.screen], chosen = () => screen().elements[S.i];
  const label = e => e.text ? e.text.slice(0, 24) : e.type === "volume" ? `${KINDS().volume}: ${{ Master: L("geral", "master"), Music: L("música", "music"), SFX: L("efeitos", "effects"), UI: L("botões", "buttons") }[e.bus]}` : KINDS()[e.type];

  function draw() {
    const scale = Math.max(2, Math.ceil(canvas.clientWidth / 320 * (devicePixelRatio || 1))), g = canvas.getContext("2d"), s = screen(), b = s.background, style = M().style;
    canvas.width = 320 * scale; canvas.height = 180 * scale; g.scale(scale, scale); g.imageSmoothingEnabled = M().smooth;
    if (b.kind === "color") { g.fillStyle = b.color; g.fillRect(0, 0, 320, 180); } else if (b.kind === "image" && Assets.ready(Assets.image(b.image))) { const img = Assets.image(b.image), k = Math.max(320 / img.naturalWidth, 180 / img.naturalHeight); g.drawImage(img, 160 - img.naturalWidth * k / 2, 90 - img.naturalHeight * k / 2, img.naturalWidth * k, img.naturalHeight * k); } else {
      const world = Scenery.world(b.kind === "world" ? b.world : M().levels[0].world); Scenery.background(g, world, 0, 0, 320, 180, App.clock * (b.kind === "world" ? 0 : 10));
      if (b.kind === "none") for (let x = 0; x < 320; x += 16) { Scenery.tile(g, world, 2, 2, x, 148); Scenery.tile(g, world, 3, 3, x, 164); }
    }
    if (b.dim) { g.fillStyle = `rgba(25,19,35,${b.dim})`; g.fillRect(0, 0, 320, 180); }
    const write = (text, x, y, w, h, size, color, align, outline) => { g.font = `${size}px "Open Sans", system-ui, sans-serif`; g.textBaseline = "middle"; g.textAlign = ["left", "center", "right"][align]; const tx = x + [0, w / 2, w][align], ty = y + h / 2 + size * 0.05; if (outline) { g.strokeStyle = outline; g.lineWidth = Math.max(3, size / 3); g.lineJoin = "round"; g.strokeText(text, tx, ty); } g.fillStyle = color; g.fillText(text, tx, ty); };
    const box = (x, y, w, h, fill) => { g.fillStyle = style.border; g.beginPath(); g.roundRect(x, y, w, h, style.radius); g.fill(); const n = style.borderWidth; g.fillStyle = fill; g.beginPath(); g.roundRect(x + n, y + n, w - 2 * n, h - 2 * n - (n ? 1 : 0), Math.max(0, style.radius - n)); g.fill(); };
    const first = s.elements.find(e => e.type === "button");
    s.elements.forEach((e, i) => {
      if (e.type === "text") write(e.text.replace("{game}", L("O teu jogo", "Your game")).replace("{coins}", "12").replace("{level}", "1").replace("{level_name}", M().levels[0].title).replace("{health}", M().player.health), e.x, e.y, e.w, e.h, e.size, e.color, e.align, e.outline);
      if (e.type === "button") { box(e.x, e.y, e.w, e.h, e === first ? style.chosen : style.button); write(e.text, e.x, e.y, e.w, e.h, e.size, style.text, 1); }
      if (e.type === "image") { const [w, h] = Assets.size(e.image); Assets.draw(g, e.image, e.x + e.w / 2, e.y + e.h / 2, { center: true, scale: Math.min(e.w / w, e.h / h) }); }
      if (e.type === "hearts") { const [w, h] = Assets.size(e.full); for (let n = 0; n < M().player.health; n++) Assets.draw(g, n && n === M().player.health - 1 ? e.empty : e.full, e.x + w / 2 + n * w, e.y + h); }
      if (e.type === "boss") { const boss = M().enemies.find(x => x.boss), high = e.h * 0.4, top = e.y + e.h - high; write(boss?.name ?? KINDS().boss, e.x, e.y, e.w, e.h - high, e.h * 0.5, "#ffffff", 1, "#2b2238"); g.fillStyle = "#2b2238"; g.fillRect(e.x, top, e.w, high); g.fillStyle = e.color; g.fillRect(e.x + 1, top + 1, (e.w - 2) * 0.7, high - 2); }
      if (e.type === "volume") { g.fillStyle = style.border; g.fillRect(e.x, e.y + e.h / 2 - 2, e.w, 4); g.fillStyle = style.chosen; g.fillRect(e.x, e.y + e.h / 2 - 2, e.w * 0.6, 4); g.fillStyle = "#fff"; g.beginPath(); g.arc(e.x + e.w * 0.6, e.y + e.h / 2, 5, 0, 7); g.fill(); }
      if (e.type === "fullscreen") { box(e.x, e.y, e.w, e.h, style.button); g.fillStyle = "#8d8679"; g.beginPath(); g.roundRect(e.x + 6, e.y + e.h / 2 - 5, 22, 10, 5); g.fill(); }
      if (e.type === "keys") { const n = M().controlNames, rows = [[n.left, "Left"], [n.right, "Right"], [n.jump, "Space"], ...(is3d() ? [[n.up, "Up"], [n.down, "Down"]] : []), ...M().player.moves.map(m => [m.name, m.key]), [n.pause, "Escape"]]; g.save(); g.beginPath(); g.rect(e.x, e.y, e.w, e.h); g.clip(); rows.forEach(([name, key], r) => { write(name, e.x, e.y + r * 22, e.w, 18, 10, "#fff", 0); box(e.x + e.w - 78, e.y + r * 22, 70, 18, style.button); write(key, e.x + e.w - 78, e.y + r * 22, 70, 18, 10, style.text, 1); }); g.restore(); }
      if (i === S.i) { g.strokeStyle = "#4f7bd0"; g.lineWidth = 1; g.setLineDash([3, 2]); g.strokeRect(e.x, e.y, e.w, e.h); g.setLineDash([]); g.fillStyle = "#4f7bd0"; g.fillRect(e.x + e.w - 3, e.y + e.h - 3, 6, 6); }
    });
  }
  canvas.addEventListener("pointerdown", event => {
    canvas.focus();
    const [cx, cy] = mouse(event, canvas), k = canvas.width / 320, x = cx / k, y = cy / k, now = chosen(), all = screen().elements;
    if (now && Math.abs(x - now.x - now.w) < 6 && Math.abs(y - now.y - now.h) < 6) S.drag = (nx, ny) => { now.w = Math.max(6, Math.round(nx - now.x)); now.h = Math.max(6, Math.round(ny - now.y)); };
    else { S.i = all.findLastIndex(e => x >= e.x && y >= e.y && x <= e.x + e.w && y <= e.y + e.h); const e = chosen(); if (e) { const dx = x - e.x, dy = y - e.y; S.drag = (nx, ny) => { e.x = Math.round(nx - dx); e.y = Math.round(ny - dy); if (Math.abs(e.x + e.w / 2 - 160) < 4) e.x = Math.round(160 - e.w / 2); }; } refresh(); }
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", event => { if (!S.drag) return; const [x, y] = mouse(event, canvas), k = canvas.width / 320; S.drag(x / k, y / k); touch(); });
  for (const type of ["pointerup", "pointercancel"]) canvas.addEventListener(type, () => { if (S.drag) { S.drag = null; drawPanel(); } });
  canvas.addEventListener("keydown", event => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key], e = chosen();
    if (!e) return;
    if (step) { e.x += step[0]; e.y += step[1]; } else if (event.key === "Delete" || event.key === "Backspace") { screen().elements.splice(S.i, 1); S.i = -1; } else return;
    event.preventDefault(); touch(); refresh();
  });

  const imageField = (text, target, key) => el("div", { className: "row" }, el("span", {}, text), button(L("Trocar imagem", "Replace image"), async () => { const [frame] = await askImages(); if (frame) { target[key] = frame; touch(); } }));
  function drawPanel() {
    const s = screen(), b = s.background, e = chosen(), again = { after: refresh }, parts = [];
    if (e) {
      parts.push(el("h2", {}, KINDS()[e.type]));
      if (["text", "button", "keys"].includes(e.type)) parts.push(Field.text(e.type === "keys" ? L("Enquanto espera pela tecla", "While waiting for the key") : L("Texto", "Text"), e, "text", { max: 200 }));
      if (e.type === "text") parts.push(el("p", { className: "hint" }, L("Podes usar {game}, {coins}, {level}, {level_name} e {health}: o jogo põe o valor certo.", "You can use {game}, {coins}, {level}, {level_name} and {health}: the game fills them in.")), pair(Field.number(L("Tamanho", "Size"), e, "size", { min: 5, max: 80 }), Field.select(L("Alinhar", "Align"), e, "align", [[0, L("Esquerda", "Left")], [1, L("Centro", "Center")], [2, L("Direita", "Right")]])), pair(Field.color(L("Cor", "Color"), e, "color"), Field.color(L("Contorno", "Outline"), e, "outline")));
      if (e.type === "button") parts.push(Field.select(L("O que faz", "What it does"), e, "action", ACTIONS()), Field.number(L("Tamanho do texto", "Text size"), e, "size", { min: 5, max: 40 }));
      if (e.type === "image") parts.push(imageField(KINDS().image, e, "image"));
      if (e.type === "hearts") parts.push(imageField(L("Cheio", "Full"), e, "full"), imageField(L("Vazio", "Empty"), e, "empty"));
      if (e.type === "boss") parts.push(el("p", { className: "hint" }, L("Só aparece quando um boss vê o boneco.", "Only shows when a boss sees the character.")), Field.color(L("Cor", "Color"), e, "color"));
      if (e.type === "volume") parts.push(Field.select(L("De quê", "Of what"), e, "bus", [["Master", L("Tudo", "Everything")], ["Music", L("Música", "Music")], ["SFX", L("Efeitos", "Effects")], ["UI", L("Botões", "Buttons")]]));
      parts.push(pair(Field.number("X", e, "x", { min: -320, max: 640 }), Field.number("Y", e, "y", { min: -180, max: 360 })), pair(Field.number(L("Largura", "Width"), e, "w", { min: 4, max: 640 }), Field.number(L("Altura", "Height"), e, "h", { min: 4, max: 360 })), button(L("Apagar", "Delete"), () => { s.elements.splice(S.i, 1); S.i = -1; touch(); refresh(); }, "danger"));
    } else {
      parts.push(el("h2", {}, SCREENS()[S.screen]));
      if (S.screen !== "hud") parts.push(group(L("Fundo", "Background"), Field.select(L("Mostra", "Shows"), b, "kind", [["world", L("Um mundo", "A world")], ["color", L("Uma cor", "A color")], ["image", L("Uma imagem", "An image")], ...(["pause", "options", "controls"].includes(S.screen) ? [["none", L("O que está por trás", "What is behind it")]] : [])], again),
        b.kind === "world" && Field.select(L("Mundo", "World"), b, "world", M().worlds.map(w => [w.id, w.name])), b.kind === "color" && Field.color(L("Cor", "Color"), b, "color"), b.kind === "image" && button(b.image ? L("Trocar imagem", "Replace image") : L("Escolher imagem", "Choose an image"), async () => { const [file] = await pickFiles("image"); if (file) await addFile(file, "image", id => { b.image = id; }); refresh(); }), Field.range(L("Escurecer", "Darken"), b, "dim", { min: 0, max: 1, step: 0.05 })));
      if (!["pause", "hud"].includes(S.screen)) parts.push(group(L("Ao abrir", "When it opens"), Field.sound(L("Música", "Music"), s, "music", { track: "music" })));
      const style = M().style;
      parts.push(group(L("Botões de todos os ecrãs", "Buttons on every screen"), pair(Field.color(L("Fundo", "Background"), style, "button"), Field.color(L("Escolhido", "Chosen"), style, "chosen")), pair(Field.color(L("Texto", "Text"), style, "text"), Field.color(L("Borda", "Border"), style, "border")), pair(Field.number(L("Borda", "Border"), style, "borderWidth", { min: 0, max: 6 }), Field.number(L("Cantos redondos", "Round corners"), style, "radius", { min: 0, max: 20 }))));
      if (S.screen === "controls") { const n = M().controlNames, k = M().keys; parts.push(group(L("Teclas do início", "Starting keys"), ["left", "right", ...(is3d() ? ["up", "down", "turn_left", "turn_right", "look_up", "look_down", "view"] : []), "jump", "pause"].map(id => pair(Field.text(L("Nome", "Name"), n, id), Field.select(L("Tecla", "Key"), k, id, KEYS))), el("p", { className: "hint" }, L("As dos ataques estão em cada movimento, na aba Personagem. Quem joga pode mudá-las todas.", "Attack keys are in each move, in the Character tab. Players can change them all.")))); }
    }
    panel.replaceChildren(...parts.flat().filter(Boolean));
  }
  function refresh() {
    side.replaceChildren(el("section", {}, el("h2", {}, L("Ecrãs", "Screens")), picker(Object.entries(SCREENS()).map(([id, name]) => ({ id, name })), S.screen, id => { S.screen = id; S.i = -1; refresh(); })),
      el("section", {}, el("h2", {}, L("O que tem", "Contents")), picker([{ id: -1, name: L("Fundo e estilo", "Background and style") }, ...screen().elements.map((e, id) => ({ id, name: label(e) }))], S.i, id => { S.i = id; refresh(); })));
    const extra = { options: ["volume", "fullscreen"], hud: ["hearts", "boss"], controls: ["keys"] }[S.screen] ?? [], make = { text: () => Model.make.text(L("Texto", "Text"), 76, 12), button: () => Model.make.button(L("Botão", "Button"), S.screen === "options" || S.screen === "controls" ? "back" : "play", 80), image: () => ({ type: "image", image: { image: "coin", i: 0, n: 4 }, x: 144, y: 74, w: 32, h: 32 }), hearts: () => structuredClone(Model.create().screens.hud.elements[0]), boss: () => structuredClone(Model.create().screens.hud.elements.at(-1)), volume: () => ({ type: "volume", bus: "Master", x: 105, y: 80, w: 110, h: 14 }), fullscreen: () => ({ type: "fullscreen", x: 140, y: 80, w: 40, h: 20 }), keys: () => ({ type: "keys", text: "...", x: 60, y: 32, w: 200, h: 114 }) };
    adders.replaceChildren(...["text", ...(S.screen === "hud" ? [] : ["button"]), "image", ...extra].map(type => button(`+ ${KINDS()[type]}`, () => { S.i = screen().elements.push(make[type]()) - 1; touch(); refresh(); })));
    $("screen-hint").textContent = L("Arrasta para mover, e puxa o canto azul para mudar o tamanho.", "Drag to move, and pull the blue corner to resize.");
    drawPanel();
  }
  return { refresh, draw, state: S };
}
