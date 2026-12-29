"use strict";
// O editor dos jogos em 3D: personagem, inimigos, mundo e níveis. Os ecrãs e os sons são os mesmos do 2D.
const FIGURES = () => ({ sprout: L("Rebento", "Sprout"), cat: L("Gato", "Cat"), robot: L("Robô", "Robot"), beetle: L("Escaravelho", "Beetle"), moth: L("Traça", "Moth"), plant: L("Planta", "Plant"), king: L("Rei", "King"), coin: L("Moeda", "Coin"), flag: L("Bandeira", "Flag"), lantern: L("Lanterna", "Lantern"), crate: L("Caixote", "Crate"), platform: L("Plataforma", "Platform"), lift: L("Elevador", "Lift"), spikes: L("Espinhos", "Spikes"), saw: L("Serra", "Saw"), spring: L("Trampolim", "Spring"), tree: L("Árvore", "Tree"), cactus: L("Cato", "Cactus"), pine: L("Pinheiro", "Pine"), rock: L("Pedra", "Rock"), torch: L("Tocha", "Torch"), seed: L("Semente", "Seed") });
const SLOTS = () => ({ skin: L("Pele", "Skin"), body: L("Corpo", "Body"), leaf: L("Folha", "Leaf"), feet: L("Pés", "Feet"), eye: L("Olhos", "Eyes"), fur: L("Pelo", "Fur"), belly: L("Focinho", "Muzzle"), shirt: L("Camisola", "Shirt"), ear: L("Nariz", "Nose"), metal: L("Metal", "Metal"), dark: L("Escuro", "Dark"), light: L("Claro", "Light"), tip: L("Ponta", "Tip"), shell: L("Carapaça", "Shell"), spots: L("Manchas", "Spots"), face: L("Cara", "Face"), wing: L("Asas", "Wings"), edge: L("Bordas", "Edges"), stem: L("Caule", "Stem"), head: L("Cabeça", "Head"), dots: L("Pintas", "Dots"), mouth: L("Boca", "Mouth"), plate: L("Costas", "Back"), crown: L("Coroa", "Crown"), gold: L("Ouro", "Gold"), mark: L("Brilho", "Shine"), pole: L("Poste", "Pole"), cloth: L("Pano", "Cloth"), ball: L("Bola", "Ball"), base: L("Base", "Base"), post: L("Poste", "Pole"), roof: L("Telhado", "Roof"), wood: L("Madeira", "Wood"), top: L("Topo", "Top"), side: L("Lado", "Side"), blade: L("Lâmina", "Blade"), tooth: L("Dentes", "Teeth"), hub: L("Meio", "Middle"), pad: L("Almofada", "Pad"), coil: L("Mola", "Coil"), trunk: L("Tronco", "Trunk"), leaves: L("Folhas", "Leaves"), green: L("Verde", "Green"), flower: L("Flor", "Flower"), snow: L("Neve", "Snow"), stone: L("Pedra", "Stone"), fire: L("Fogo", "Fire"), heart: L("Meio", "Middle"), seed: L("Semente", "Seed") });

/** O desenho de uma coisa: a forma, as cores e um modelo da pessoa. */
function lookFields(t, refresh, choices = Object.keys(Figures.LIST)) {
  const list = Figures.LIST[t.figure] ?? Figures.LIST.crate, names = FIGURES(), model = M().assets[t.model];
  const choose = async () => { const [file] = await pickFiles("model"); if (file) await addFile(file, "model", id => { t.model = id; }); refresh(); };
  return group(L("Desenho", "Look"), Field.select(L("Forma", "Shape"), t, "figure", [...choices, ...Object.keys(M().figures ?? {}).filter(id => !choices.includes(id))].map(id => [id, names[id] ?? id]), { after: () => { t.colors = {}; refresh(); } }),
    !t.model && el("div", { className: "swatches" }, Object.keys(list.colors).map(key => { const own = new Proxy(t.colors, { get: (c, k) => c[k] ?? list.colors[k], set: (c, k, v) => { c[k] = v; return true; } }); return Field.color(SLOTS()[key] ?? key, own, key); })),
    !list.stretch && Field.range(L("Tamanho", "Size"), t, "size", { min: .4, max: 3, step: .1 }),
    model ? el("div", { className: "row" }, el("span", {}, model.from), button(L("Tirar", "Remove"), () => { t.model = ""; touch(); refresh(); }, "small danger")) : button(L("Usar um modelo meu (.glb)", "Use my own model (.glb)"), choose),
    el("p", { className: "hint" }, model ? L("O teu modelo vê-se em Experimentar. As animações com idle, run, jump ou fall no nome tocam sozinhas.", "Your model shows in Try it. Animations with idle, run, jump or fall in their name play by themselves.") : L("Qualquer .glb serve: fica logo com a altura da forma escolhida em cima, e muda-se em Tamanho.", "Any .glb works: it takes the height of the shape chosen above, and Size changes it.")),
    !model && el("p", { className: "hint" }, L("Modelos grátis: ", "Free models: "), ...[["Poly Pizza", "https://poly.pizza"], ["Quaternius", "https://quaternius.com"], ["Kenney", "https://kenney.nl/assets?q=3d"]].flatMap(([name, href], i) => [i ? ", " : "", el("a", { href, target: "_blank", rel: "noopener" }, name)]), "."));
}

/** Uma lista à esquerda, a coisa ao meio e o que se pode mudar à direita. */
function studio3d(root, sections) {
  const S = { section: 0, id: null, yaw: .6 };
  const side = el("div", { className: "side" }), canvas = el("canvas", { className: "stage", "aria-label": L("Como fica", "How it looks") }), panel = el("div", { className: "panel" }), hint = el("p", { className: "hint" }, L("Arrasta para rodar.", "Drag to turn."));
  root.append(side, el("div", { className: "center" }, canvas, hint), panel);
  const all = () => sections()[S.section], item = () => { const list = all().list(); return list.find(t => t.id === S.id) ?? list[0]; };
  let grab = null;
  canvas.addEventListener("pointerdown", e => { grab = [e.clientX, S.yaw]; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", e => { if (grab) S.yaw = grab[1] - (e.clientX - grab[0]) * .012; });
  for (const type of ["pointerup", "pointercancel"]) canvas.addEventListener(type, () => { grab = null; });
  function draw() {
    const k = devicePixelRatio || 1, w = Math.max(80, canvas.clientWidth) * k, h = Math.max(80, canvas.clientHeight) * k, g = canvas.getContext("2d"), section = all(), t = item(), world = section.kind === "world" ? t : M().worlds[0];
    if (canvas.width !== Math.round(w) || canvas.height !== Math.round(h)) { canvas.width = Math.round(w); canvas.height = Math.round(h); }
    Paint3D.sky(g, w, h, world);
    const tall = section.kind === "world" ? 2.6 : Math.max(1, ...(Figures.LIST[t.figure] ?? Figures.LIST.crate).parts.map(p => p[3] + p[6] / 2)) * (t.size ?? 1), v = Paint3D.view({ yaw: S.yaw, pitch: .42, scale: Math.min(h * .5 / tall, w * .16, h * .3), x: w / 2, y: h * .74 });
    const rows = section.kind === "world" ? ["122", "111", "~11"] : ["111", "111", "111"], shift = { ...v, at: (x, y, z) => v.at(x - 1, y - 1, z - 1), deep: v.deep, near: v.near }, things = section.kind === "world" ? [{ thing: { figure: "tree", colors: {} }, x: 2, y: 2, z: 0 }, { thing: M().player, x: 1, y: 1, z: 1 }] : [];
    Paint3D.level(g, shift, rows, world, things, { grid: false, time: App.clock });
    if (section.kind !== "world") Paint3D.figure(g, v, t, 0, Figures.LIST[t.figure]?.stretch ? .5 : 0, 0, { time: App.clock, run: ["player", "enemy"].includes(section.kind) && t.behaviour !== 2 ? 1 : 0, w: t.w ?? 1, d: t.d ?? 1 });
    redrawThumbs(side);
  }
  function refresh() {
    side.replaceChildren(...sections().map((section, i) => el("section", {}, el("h2", {}, section.title), picker(section.list().map(t => ({ id: t.id, name: t.name, draw: g => section.kind === "world" ? (g.fillStyle = t.ground, g.fillRect(3, 3, 26, 14), g.fillStyle = t.side, g.fillRect(3, 14, 26, 14)) : Paint3D.thumb(g, t) })), i === S.section ? item()?.id : null, id => { S.section = i; S.id = id; refresh(); }), section.add && button(`+ ${section.addLabel}`, () => { S.section = i; S.id = section.add().id; touch(); refresh(); }))));
    const section = all(), t = item(), fixed = section.fixed || section.list().length < 2;
    panel.replaceChildren(...[el("div", { className: "heading" }, el("h2", {}, t.name), !fixed && button(L("Apagar", "Delete"), () => { section.remove(t); S.id = null; touch(); refresh(); }, "danger small")), !section.fixed && Field.text(L("Nome", "Name"), t, "name", { done: () => { S.id = rename3d(section, t); refresh(); } }), ...PANELS3D[section.kind](t, refresh)].flat(2).filter(Boolean));
  }
  return { refresh, draw, state: S };
}
function rename3d(section, t) {
  const old = t.id, id = Model.slug(t.name, section.list().filter(x => x !== t).map(x => x.id)); if (id === old) return id;
  t.id = id;
  for (const l of M().levels) { for (const o of l.objects) if (o.type === section.kind && o.ref === old) o.ref = id; if (section.kind === "world" && l.world === old) l.world = id; }
  if (section.kind === "world") for (const s of Object.values(M().screens)) if (s.background.world === old) s.background.world = id;
  return id;
}
const num = (label, t, key, min, max, step = 1, hint) => Field.number(label, t, key, { min, max, step, hint });
const PANELS3D = {
  player: (p, refresh) => [lookFields(p, () => { if (Figures.HEROES.includes(p.figure)) M().hero = p.figure; refresh(); }, [...Figures.HEROES, "beetle", "plant"]),
    group(L("Como é", "What it's like"), pair(num(L("Corações", "Hearts"), p, "health", 1, 10), num(L("Velocidade", "Speed"), p, "speed", 1, 14, .5, L("Quadrados por segundo", "Squares per second"))), pair(num(L("Altura do salto", "Jump height"), p, "jump", .5, 8, .1, L("Em quadrados", "In squares")), num(L("Saltos no ar", "Air jumps"), p, "extraJumps", 0, 4)), Field.range(L("Tempo até ao topo (s)", "Time to the top (s)"), p, "jumpTime", { min: .2, max: .8, step: .02 }), Field.range(L("Segundos sem levar dano", "Safe seconds after a hit"), p, "safeTime", { min: 0, max: 4, step: .1 })),
    group(L("Câmara", "Camera"), el("p", { className: "hint" }, L("Quem joga vira-a com o rato, com as teclas, com o comando ou com o dedo. As teclas mudam-se na aba Ecrãs, em Controlos.", "Players turn it with the mouse, keys, a gamepad or a finger. Change the keys in the Screens tab, under Controls.")), Field.range(L("Distância", "Distance"), p, "cameraDistance", { min: 3, max: 14, step: .5 }), Field.check(L("Também se vira sozinha, se ninguém lhe mexer", "Also turns by itself if nobody moves it"), p, "cameraFollows"), Field.select(L("Começa em", "Starts in"), p, "firstPerson", [[false, L("Terceira pessoa", "Third person")], [true, L("Primeira pessoa", "First person")]]), Field.check(L("Quem joga pode trocar de vista", "Players can switch the view"), p, "viewSwitch")),
    group(L("Movimentos", "Moves"), [["attack", L("Rodopio: bate em volta e parte caixotes", "Spin: hits all around and breaks crates")], ["dash", L("Investida: avança depressa", "Dash: rushes forward")]].map(([id, text]) => {
      const m = p.moves.find(x => x.id === id), box = el("input", { type: "checkbox", checked: Boolean(m) });
      box.addEventListener("input", () => { if (box.checked) p.moves.push(structuredClone(Model3D.create(M().language).player.moves.find(x => x.id === id))); else p.moves = p.moves.filter(x => x.id !== id); touch(); refresh(); });
      return [el("label", { className: "check" }, box, el("span", {}, text)), m && pair(Field.text(L("Nome", "Name"), m, "name"), Field.select(L("Tecla", "Key"), m, "key", KEYS))];
    }))],
  enemy: (e, refresh) => [lookFields(e, () => { refresh(); }, ["beetle", "moth", "plant", "king", ...Figures.HEROES]),
    group(L("O que faz", "What it does"), Field.select(L("Comportamento", "Behaviour"), e, "behaviour", [[0, L("Anda de um lado para o outro", "Walks around")], [1, L("Voa", "Flies")], [2, L("Fica parado", "Stays still")], [3, L("Persegue", "Chases")]]), pair(num(L("Vida", "Health"), e, "health", 1, 99), num(L("Velocidade", "Speed"), e, "speed", 0, 14, .1)), pair(num(L("Vê até (quadrados)", "Sees up to (squares)"), e, "sight", 0, 40), num(L("Dano (corações)", "Damage (hearts)"), e, "damage", 0, 10)),
      Field.check(L("Dá para saltar em cima", "Can be stomped"), e, "stompable"), Field.check(L("Dispara", "Shoots"), e, "shoots", { after: refresh }), e.shoots && num(L("Segundos entre disparos", "Seconds between shots"), e, "every", .3, 20, .1)),
    group("Boss", Field.check(L("É um boss: tem barra de vida e fecha a saída", "It's a boss: has a health bar and locks the exit"), e, "boss", { after: refresh }), e.boss && pair(num(L("Fases", "Phases"), e, "phases", 1, 6), num(L("Fúria por fase", "Rage per phase"), e, "rage", 1, 3, .05))),
    group(L("Parte que toca", "Part that touches"), pair(num(L("Raio", "Radius"), e, "radius", .1, 3, .05), num(L("Altura", "Height"), e, "height", .1, 5, .05)))],
  prop: (p, refresh) => [lookFields(p, refresh), group(L("O que faz", "What it does"), Field.check(L("É sólido", "It's solid"), p, "solid", { after: refresh }), Field.check(L("Parte-se com um golpe", "Breaks when hit"), p, "breaks"), Field.check(L("Mexe-se", "Moves"), p, "moves", { after: refresh }), p.moves && pair(num(L("Velocidade", "Speed"), p, "speed", .1, 20, .1), num(L("Espera (s)", "Wait (s)"), p, "pause", 0, 10, .1)), p.moves && el("p", { className: "hint" }, L("O percurso escolhe-se em cada nível.", "The path is chosen in each level."))),
    p.solid && group(L("Tamanho sólido", "Solid size"), pair(num(L("Largura", "Width"), p, "w", .1, 20, .1), num(L("Fundo", "Depth"), p, "d", .1, 20, .1)), num(L("Altura", "Height"), p, "h", .1, 20, .1))],
  trap: (t, refresh) => [lookFields(t, refresh), group(L("O que faz", "What it does"), num(L("Dano (corações)", "Damage (hearts)"), t, "damage", 0, 10), num(L("Atira ao ar (quadrados)", "Launches up (squares)"), t, "launch", 0, 20, .5, L("Com 0 não atira. É assim que se faz um trampolim.", "0 means no launch. This is how a spring is made.")), Field.check(L("Mexe-se", "Moves"), t, "moves", { after: refresh }), t.moves && num(L("Velocidade", "Speed"), t, "speed", .1, 20, .1), pair(num(L("Ligada (s)", "On (s)"), t, "timeOn", 0, 20, .1, L("Com 0 está sempre ligada", "0 means always on")), num(L("Desligada (s)", "Off (s)"), t, "timeOff", .1, 20, .1))),
    group(L("Parte que toca", "Part that touches"), pair(num(L("Largura", "Width"), t, "w", .1, 10, .1), num(L("Fundo", "Depth"), t, "d", .1, 10, .1)), num(L("Altura", "Height"), t, "h", .1, 10, .1))],
  world: w => [group(L("Chão", "Ground"), pair(Field.color(L("Quadrados", "Squares"), w, "ground"), Field.color(L("Os outros", "The others"), w, "ground2")), pair(Field.color(L("Lados", "Sides"), w, "side"), Field.color(L("Fundo dos lados", "Bottom of the sides"), w, "deep")), Field.color(L("Água", "Water"), w, "water")), group(L("Até ao horizonte", "Out to the horizon"), Field.select(L("O que há à volta", "What is all around"), w, "around", [[0, L("Mar", "Sea")], [1, L("Nuvens", "Clouds")], [2, L("Terra lá em baixo", "Land far below")]])), group(L("Céu", "Sky"), pair(Field.color(L("Em cima", "Top"), w, "skyTop"), Field.color(L("Em baixo", "Bottom"), w, "skyLow")), pair(Field.color(L("Montes", "Hills"), w, "hills"), Field.color(L("Luz do sol", "Sunlight"), w, "sun")))],
  thing: (t, refresh) => [lookFields(t, refresh)]
};
const list3d = (kind, title, key, make, addLabel) => ({ kind, title, addLabel, list: () => M()[key], add() { const item = make(); item.id = Model.slug(item.name, M()[key].map(x => x.id)); M()[key].push(item); return item; },
  remove(t) { M()[key] = M()[key].filter(x => x !== t); for (const l of M().levels) { l.objects = l.objects.filter(o => !(o.type === kind && o.ref === t.id)); if (kind === "world" && l.world === t.id) l.world = M().worlds[0].id; } if (kind === "world") for (const s of Object.values(M().screens)) if (s.background.world === t.id) s.background.world = M().worlds[0].id; } });
const only3d = (kind, title, key, name) => ({ kind, title, fixed: true, list: () => [Object.assign(M()[key], { id: key, name })] });
const TABS3D = () => ({
  player: [L("Personagem", "Character"), root => studio3d(root, () => [only3d("player", "", "player", L("Boneco", "Character"))])],
  enemies: [L("Inimigos", "Enemies"), root => studio3d(root, () => [list3d("enemy", L("Inimigos", "Enemies"), "enemies", () => Model3D.make.enemy("", L("Inimigo novo", "New enemy"), {}), L("Novo inimigo", "New enemy"))])],
  world: [L("Mundo", "World"), root => studio3d(root, () => [list3d("prop", L("Objetos", "Props"), "props", () => Model3D.make.prop("", L("Objeto novo", "New prop"), {}), L("Novo objeto", "New prop")), list3d("trap", L("Armadilhas", "Traps"), "traps", () => Model3D.make.trap("", L("Armadilha nova", "New trap"), {}), L("Nova armadilha", "New trap")),
    list3d("world", L("Cenários", "Scenery"), "worlds", () => ({ ...M().worlds[0], name: L("Cenário novo", "New scenery") }), L("Novo cenário", "New scenery")), only3d("thing", L("Moeda", "Coin"), "coin", L("Moeda", "Coin")), only3d("thing", L("Ponto de controlo", "Checkpoint"), "checkpoint", L("Ponto de controlo", "Checkpoint")), only3d("thing", L("Saída", "Exit"), "exit", L("Saída", "Exit"))])],
  levels: [L("Níveis", "Levels"), levelEditor3d], screens: [L("Ecrãs", "Screens"), screenEditor], sounds: [L("Sons", "Sounds"), soundEditor]
});
