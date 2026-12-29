"use strict";
// Um jogo em 3D, só com dados. É à parte do 2D (model.js): um nunca se transforma no outro. Quem o passa para o Godot é godot3d.js.
globalThis.Model3D = (() => {
  const TEXTS = {
    pt: { walker: "Escaravelho", flyer: "Traça", plant: "Planta", king: "Rei Escaravelho", crate: "Caixote", platform: "Plataforma", lift: "Elevador", tree: "Árvore", cactus: "Cato", pine: "Pinheiro", rock: "Pedra", torch: "Tocha", spikes: "Espinhos", saw: "Serra", spring: "Trampolim", forest: "Floresta", desert: "Deserto", snow: "Neve", first: "O prado", second: "As ilhas", third: "O trono", up: "Em frente", down: "Para trás", turn_left: "Rodar a câmara para a esquerda", turn_right: "Rodar a câmara para a direita", look_up: "Subir a câmara", look_down: "Descer a câmara", view: "Trocar de vista", attack: "Rodopio", dash: "Investida", hint: "Botão direito do rato: virar a câmara. {key} troca entre primeira e terceira pessoa." },
    en: { walker: "Beetle", flyer: "Moth", plant: "Plant", king: "Beetle King", crate: "Crate", platform: "Platform", lift: "Lift", tree: "Tree", cactus: "Cactus", pine: "Pine", rock: "Rock", torch: "Torch", spikes: "Spikes", saw: "Saw", spring: "Spring", forest: "Forest", desert: "Desert", snow: "Snow", first: "The meadow", second: "The islands", third: "The throne", up: "Forward", down: "Back", turn_left: "Turn the camera left", turn_right: "Turn the camera right", look_up: "Raise the camera", look_down: "Lower the camera", view: "Switch view", attack: "Spin", dash: "Dash", hint: "Right mouse button: turn the camera. {key} switches between first and third person." },
    es: { walker: "Escarabajo", flyer: "Polilla", plant: "Planta", king: "Rey Escarabajo", crate: "Caja", platform: "Plataforma", lift: "Elevador", tree: "Árbol", cactus: "Cactus", pine: "Pino", rock: "Roca", torch: "Antorcha", spikes: "Pinchos", saw: "Sierra", spring: "Trampolín", forest: "Bosque", desert: "Desierto", snow: "Nieve", first: "El prado", second: "Las islas", third: "El trono", up: "Adelante", down: "Atrás", turn_left: "Girar la cámara a la izquierda", turn_right: "Girar la cámara a la derecha", look_up: "Subir la cámara", look_down: "Bajar la cámara", view: "Cambiar de vista", attack: "Giro", dash: "Embestida", hint: "Botón derecho del ratón: girar la cámara. {key} cambia entre primera y tercera persona." },
    fr: { walker: "Scarabée", flyer: "Mite", plant: "Plante", king: "Roi Scarabée", crate: "Caisse", platform: "Plateforme", lift: "Ascenseur", tree: "Arbre", cactus: "Cactus", pine: "Sapin", rock: "Rocher", torch: "Torche", spikes: "Pics", saw: "Scie", spring: "Trampoline", forest: "Forêt", desert: "Désert", snow: "Neige", first: "La prairie", second: "Les îles", third: "Le trône", up: "Avancer", down: "Reculer", turn_left: "Tourner la caméra à gauche", turn_right: "Tourner la caméra à droite", look_up: "Lever la caméra", look_down: "Baisser la caméra", view: "Changer de vue", attack: "Tourbillon", dash: "Ruée", hint: "Bouton droit de la souris : tourner la caméra. {key} passe de la première à la troisième personne." },
    de: { walker: "Käfer", flyer: "Motte", plant: "Pflanze", king: "Käferkönig", crate: "Kiste", platform: "Plattform", lift: "Aufzug", tree: "Baum", cactus: "Kaktus", pine: "Tanne", rock: "Felsen", torch: "Fackel", spikes: "Stacheln", saw: "Säge", spring: "Sprungfeder", forest: "Wald", desert: "Wüste", snow: "Schnee", first: "Die Wiese", second: "Die Inseln", third: "Der Thron", up: "Vorwärts", down: "Zurück", turn_left: "Kamera nach links drehen", turn_right: "Kamera nach rechts drehen", look_up: "Kamera heben", look_down: "Kamera senken", view: "Ansicht wechseln", attack: "Wirbel", dash: "Sprint", hint: "Rechte Maustaste: Kamera drehen. {key} wechselt zwischen Ego- und Verfolgeransicht." }
  };
  // ---------- peças. As medidas são em quadrados: um quadrado do chão tem 1 por 1, e cada altura também é 1 ----------
  const sound = () => ({ id: "", volume: 1 });
  const look = (figure, values = {}) => ({ figure, colors: {}, model: "", size: 1, ...values });
  const enemy = (id, name, values) => ({ id, name, ...look("beetle"), health: 1, speed: 2, behaviour: 0, sight: 7, stompable: true, damage: 1, shoots: false, every: 2.2, boss: false, phases: 1, rage: 1.3, radius: .42, height: .75, ...values });
  const prop = (id, name, values) => ({ id, name, ...look("crate"), solid: true, breaks: false, moves: false, speed: 2.5, pause: .6, w: 1, h: 1, d: 1, ...values });
  const trap = (id, name, values) => ({ id, name, ...look("spikes"), damage: 1, launch: 0, moves: false, speed: 4, timeOn: 0, timeOff: 1.5, w: .9, h: .5, d: .9, ...values });
  const WORLDS = {
    forest: { ground: "#72c24e", ground2: "#66b545", side: "#9a6540", deep: "#5e3d33", water: "#4fb7dd", skyTop: "#5db7e8", skyLow: "#cdf0ea", hills: "#5ba487", sun: "#fff3d6", around: 0 },
    desert: { ground: "#f0cd7c", ground2: "#e8c06a", side: "#cf8a4c", deep: "#8a4f3a", water: "#3fb8b0", skyTop: "#f29f63", skyLow: "#ffe9b8", hills: "#d98f5c", sun: "#ffe6b0", around: 2 },
    snow: { ground: "#f4f9ff", ground2: "#e3eefb", side: "#8fa6c9", deep: "#4f6187", water: "#6fc3ee", skyTop: "#7ea6de", skyLow: "#e9f3ff", hills: "#a9c0e2", sun: "#ffffff", around: 1 }
  };
  const HEIGHTS = "0123456789abcdefghijklmnopqrstuvwxyz", heightOf = c => Math.max(0, HEIGHTS.indexOf(c ?? "."));
  // ---------- níveis ----------
  const LETTERS = { P: { type: "player" }, F: { type: "exit" }, C: { type: "checkpoint" }, o: { type: "coin" }, w: { type: "enemy", ref: "walker" }, f: { type: "enemy", ref: "flyer" }, p: { type: "enemy", ref: "plant" }, B: { type: "enemy", ref: "king" }, "^": { type: "trap", ref: "spikes" }, s: { type: "trap", ref: "saw" }, S: { type: "trap", ref: "spring" }, c: { type: "prop", ref: "crate" }, "=": { type: "prop", ref: "platform" }, l: { type: "prop", ref: "lift" }, T: { type: "prop", ref: "tree" }, K: { type: "prop", ref: "cactus" }, N: { type: "prop", ref: "pine" }, R: { type: "prop", ref: "rock" }, t: { type: "prop", ref: "torch" } };
  /** Uma coisa num nível. y é a altura dela; sem ela, fica em cima do chão do andar floor: 0 é o chão, 1 o primeiro andar por cima... */
  const blank = (type, ref = "", x = 0, z = 0, values = {}) => ({ type, ref, x, z, floor: 0, y: null, dx: 0, dy: 0, dz: 0, to: -1, w: 0, d: 0, ...values });
  /** Um nível a partir de dois mapas vistos de cima: as alturas do chão e as coisas. extra são as que não cabem num quadrado: [letra ou objeto, x, z, valores]. */
  function level(title, world, heights, map, extra = [], floors = []) {
    const width = Math.max(...heights.map(r => r.length)), tiles = heights.map(r => r.padEnd(width, ".")), objects = [];
    map.forEach((row, z) => [...row].forEach((c, x) => { const l = LETTERS[c]; if (l) objects.push(blank(l.type, l.ref, x, z)); }));
    for (const [letter, x, z, values] of extra) objects.push(blank(LETTERS[letter].type, LETTERS[letter].ref, x, z, values));
    // Um andar é outro mapa por cima do chão: cada letra é a altura do topo, e thick a grossura. Podem ser quantos se quiser, uns por cima dos outros
    return { title, world, music: sound(), tiles, floors: floors.map(f => ({ thick: f.thick ?? 1, tiles: tiles.map((_, z) => (f.heights[z] ?? "").slice(0, width).padEnd(width, ".")) })), objects };
  }
  const EXAMPLE = t => [
    level(t.first, "forest", [
      "...33333......", "...33333......", "...33333..222.", "..........222.", ".....222..222.", ".....222......", "..........111.", "..1111111.111.", "..1111111111..", "..1111..1111..", "..1111..~~11..", "..2211..~~11..", "..2211111111..", "...111111111..", "...1111.1111..", "...1111......."
    ], [
      "...T...T......", ".....F........", "............T.", "..............", "......o....w..", "..............", "...........o..", "...o..w.......", "..T.......o...", "..............", "....o.........", "..o.........T.", "..o....^......", "..........w...", "....P....o.T..", "..T..........."
    ], [["=", 3, 4, { y: 3, w: 2, d: 2 }], ["o", 3, 4, { y: 3 }], ["o", 9, 9, { y: 2.2 }], ["c", 3, 8], ["o", 5, 8, { floor: 1 }], ["o", 7, 8, { floor: 1 }], ["w", 6, 8, { floor: 1, dx: 1.5 }]],
      [{ thick: .5, heights: ["", "", "", "", "", "", "", "....4444", "....4444"] }]),
    level(t.second, "desert", [
      "....22222......", "....22222......", "....22222......", "...............", "...............", "...............", "4444...........", "4444......111..", "4444......111..", "..........111..", "...............", "...............", "......1111.....", "......1111.....", "......1111.....", "...............", "...............", ".....11111.....", ".....11111.....", ".....11111....."
    ], [
      "....K...K......", "......F........", "...............", "...............", "...............", "...............", ".K.............", "..C........p...", "..........o....", "...............", "...............", "...............", "......K..S.....", ".......w.......", "...............", "...............", "...............", ".....R...o.....", ".......P.......", "...............",
    ], [["=", 7, 15, { y: 1, w: 2, d: 1 }], ["o", 7, 15, { y: 1 }], ["=", 10, 10, { y: 2, w: 1, d: 1 }], ["l", 5, 9, { y: 2, w: 2, d: 2, dy: 2.5 }], ["o", 5, 9, { y: 6 }], ["=", 4, 4, { y: 4, w: 1, d: 1 }], ["f", 4, 6, { y: 4.5, dx: 3 }], ["s", 1, 8, { dx: 2 }], ["=", 6, 4, { y: 3, w: 1, d: 1 }], ["o", 6, 4, { y: 3 }]]),
    level(t.third, "snow", [
      "....11111....", "....11111....", ".............", ".11111111111.", "1111111111111", "1111111111111", "1111111111111", "1111111111111", "1111111111111", ".11111111111.", ".............", "....111......", "....111......", "....111......"
    ], [
      "....N...N....", "......F......", ".............", ".N.........N.", ".............", "......B......", ".............", ".............", ".c.........c.", "..o..C....o..", ".............", ".............", ".....P.......", "............."
    ])
  ];

  /** O jogo de exemplo em 3D, com que toda a gente começa. */
  function create(language = "pt") {
    const t = TEXTS[language] ?? TEXTS.en, s = Model.create.texts(language) ?? Model.create.texts("en"), flat = Model.create(language), screens = flat.screens;
    for (const id of ["main", "won", "lost"]) Object.assign(screens[id].background, { kind: "world", world: id === "main" ? "forest" : "snow" });
    screens.main.elements = screens.main.elements.filter(e => e.type !== "image"); // o boneco aparece a sério, atrás do menu
    return {
      kind: "3d", version: 1, language, hero: "sprout", smooth: false, assets: {},
      player: { ...look("sprout"), name: "Player", health: 3, speed: 6, jump: 2.3, jumpTime: .38, extraJumps: 1, safeTime: 1.3, cameraDistance: 7.5, cameraFollows: true, firstPerson: false, viewSwitch: true, moves: [{ id: "attack", name: t.attack, key: "J", effects: [] }, { id: "dash", name: t.dash, key: "L", effects: [] }] },
      enemies: [enemy("walker", t.walker, {}), enemy("flyer", t.flyer, { figure: "moth", behaviour: 1, speed: 2.2, radius: .4, height: .6 }), enemy("plant", t.plant, { figure: "plant", behaviour: 2, health: 2, shoots: true, height: 1.1 }),
        enemy("king", t.king, { figure: "king", behaviour: 3, health: 6, speed: 2.4, sight: 7, boss: true, phases: 3, rage: 1.25, shoots: true, every: 3, radius: .95, height: 1.7 })],
      props: [prop("crate", t.crate, { breaks: true }), prop("platform", t.platform, { figure: "platform", h: .3 }), prop("lift", t.lift, { figure: "lift", h: .3, moves: true }), prop("tree", t.tree, { figure: "tree", w: .4, h: 2, d: .4 }), prop("cactus", t.cactus, { figure: "cactus", w: .5, h: 1.6, d: .5 }),
        prop("pine", t.pine, { figure: "pine", w: .4, h: 2, d: .4 }), prop("rock", t.rock, { figure: "rock", w: .8, h: .5, d: .7 }), prop("torch", t.torch, { figure: "torch", solid: false, w: .3, h: 1, d: .3 })],
      traps: [trap("spikes", t.spikes, {}), trap("saw", t.saw, { figure: "saw", moves: true, w: .9, h: 1, d: .3 }), trap("spring", t.spring, { figure: "spring", damage: 0, launch: 5 })],
      worlds: Object.entries(WORLDS).map(([id, colors]) => ({ id, name: t[id], ...colors })),
      coin: look("coin"), exit: look("flag"), checkpoint: look("lantern"),
      levels: EXAMPLE(t), style: flat.style, screens,
      controlNames: { up: t.up, down: t.down, left: s.left, right: s.right, jump: s.jump, turn_left: t.turn_left, turn_right: t.turn_right, look_up: t.look_up, look_down: t.look_down, view: t.view, pause: s.pause }, keys: { up: "Up", down: "Down", left: "Left", right: "Right", jump: "Space", turn_left: "Q", turn_right: "E", look_up: "R", look_down: "F", view: "V", pause: "Escape" },
      sounds: Object.fromEntries(Object.keys(Model.EVENTS).filter(e => e !== "wall_jump").map(e => [e, sound()])), volumes: flat.volumes
    };
  }

  // ---------- chegar a tudo ----------
  const LIST = { enemy: "enemies", prop: "props", trap: "traps" }, find = (model, o) => LIST[o.type] ? model[LIST[o.type]].find(t => t.id === o.ref) : model[o.type];
  const ground = (l, x, z, floor = 0) => { const c = (floor ? l.floors?.[floor - 1]?.tiles : l.tiles)?.[z]?.[x]; return !c || c === "." || c === "~" ? null : heightOf(c); };
  /** A que altura está uma coisa: a dela, ou a do chão por baixo. Sem chão nenhum fica no 1. */
  const level_y = (l, o) => o.y ?? ground(l, Math.round(o.x), Math.round(o.z), o.floor) ?? ground(l, Math.round(o.x), Math.round(o.z)) ?? 1;
  const spread = (model, o) => { const t = find(model, o); return { w: o.w || t?.w || 1, d: o.d || t?.d || 1, h: t?.h ?? 1 }; };
  /** Até onde se salta para um sítio que está dy mais acima. launch é a altura a que atira um trampolim. */
  function range(p, dy, launch = 0) {
    const g = 2 * p.jump / p.jumpTime ** 2, one = launch || p.jump, top = one + p.jump * .8 * p.extraJumps, rise = Math.sqrt(2 * one / g) + p.extraJumps * Math.sqrt(2 * p.jump * .8 / g);
    return dy > top - .35 ? -1 : (rise + Math.sqrt(2 * (top - dy) / g)) * p.speed * .78 - p.speed ** 2 / 64; // menos o que se perde a ganhar balanço
  }
  const BODY = 1.1; // a altura do boneco, com folga
  /** Tudo o que é sólido, por quadrado: { lo, hi, from }. from é o que se mexe. */
  function solids(model, l) {
    const cells = new Map(), put = (x, z, lo, hi, from) => { const k = `${x},${z}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push({ lo, hi, from }); };
    [{ tiles: l.tiles, thick: 0 }, ...l.floors ?? []].forEach(f => f.tiles.forEach((row, z) => [...row].forEach((c, x) => { if (c !== "." && c !== "~") put(x, z, f.thick ? heightOf(c) - f.thick : -9, heightOf(c)); })));
    for (const o of l.objects) {
      const t = find(model, o); if (o.type !== "prop" || !t?.solid) continue;
      const { w, d, h } = spread(model, o), flat = Boolean(Figures.LIST[t.figure]?.stretch), y = level_y(l, o), rides = t.moves && (o.dx || o.dy || o.dz), size = flat ? 1 : t.size;
      for (const k of rides ? [0, .5, 1] : [0]) for (let i = 0; i < Math.ceil(flat ? w : 1); i++) for (let j = 0; j < Math.ceil(flat ? d : 1); j++) put(Math.round(o.x + o.dx * k) + i, Math.round(o.z + o.dz * k) + j, y + o.dy * k - (flat ? h : 0), y + o.dy * k + (flat ? 0 : h * size), rides ? o : undefined);
    }
    return cells;
  }
  /** Os sítios onde se pode estar em cima de alguma coisa: { x, z, y, launch, from }. */
  function spots(model, l, cells) {
    const all = [], free = (x, z, y) => !(cells.get(`${x},${z}`) ?? []).some(s => !s.from && s.lo < y + BODY && s.hi > y + .1);
    [l.tiles, ...(l.floors ?? []).map(f => f.tiles)].forEach((tiles, floor) => tiles.forEach((row, z) => [...row].forEach((c, x) => { const y = ground(l, x, z, floor); if (y !== null && free(x, z, y)) all.push({ x, z, y }); })));
    for (const o of l.objects) {
      const t = find(model, o); if (o.type !== "prop" || !t?.solid || (t.w < .85 && !t.moves)) continue;
      const { w, d, h } = spread(model, o), flat = Boolean(Figures.LIST[t.figure]?.stretch), top = level_y(l, o) + (flat ? 0 : h * t.size), ends = t.moves && (o.dx || o.dy || o.dz) ? [[0, 0, 0], [o.dx, o.dy, o.dz]] : [[0, 0, 0]], id = ends.length > 1 ? o : undefined;
      for (const [dx, dy, dz] of ends) for (let i = 0; i < Math.ceil(flat ? w : 1); i++) for (let j = 0; j < Math.ceil(flat ? d : 1); j++) if (id || free(Math.round(o.x) + i, Math.round(o.z) + j, top)) all.push({ x: o.x + dx + i, z: o.z + dz + j, y: top + dy, ride: id });
    }
    for (const o of l.objects) if (o.type === "trap" && find(model, o)?.launch) for (const s of all) if (s.x === Math.round(o.x) && s.z === Math.round(o.z) && Math.abs(s.y - level_y(l, o)) < .6) s.launch = find(model, o).launch;
    return all;
  }
  /** Se se consegue ir de a para b com um salto, com o que houver pelo caminho e por cima. Devolve { hold }: até que distância se pode ir antes de estar à altura de b, para não bater com a cabeça no andar para onde se sobe. */
  function leaps(p, cells, a, b, launch) {
    const dx = b.x - a.x, dz = b.z - a.z, far = Math.hypot(dx, dz), dy = b.y - a.y, up = (launch || p.jump) + p.jump * .8 * p.extraJumps, most = far - .6;
    if (most > range(p, dy, launch)) return false;
    if ((cells.get(`${Math.round(b.x)},${Math.round(b.z)}`) ?? []).some(s => !s.from && s.lo > b.y + .1 && s.lo <= a.y + .3)) return false; // de cima não se cai para baixo de um andar
    const g = 2 * p.jump / p.jumpTime ** 2; let roof = Infinity, hold = Infinity, wall = -Infinity;
    for (let k = 0, n = Math.max(1, Math.ceil(far * 3)); k <= n; k++) {
      const x = Math.round(a.x + dx * k / n), z = Math.round(a.z + dz * k / n), here = Math.hypot(x - a.x, z - a.z) < .6;
      for (const s of cells.get(`${x},${z}`) ?? []) {
        if (s.from && (s.from === a.ride || s.from === b.ride)) continue;
        if (s.lo <= a.y + .3) { if (s.hi > Math.max(a.y + up - .4, b.y + .1)) return false; wall = Math.max(wall, s.hi); } // uma parede alta demais
        else if (here || s.hi > b.y + .1) roof = Math.min(roof, s.lo); // um teto
        else hold = Math.min(hold, Math.max(0, far * k / n - .4)); // o andar para onde se vai: primeiro sobe-se, e só depois se entra
      }
    }
    if (hold < Infinity && far - hold - .4 > Math.sqrt(2 * (up - dy) / g) * p.speed * .75) return false;
    if (roof > a.y + up + BODY) return { hold };
    const high = roof - a.y - BODY, v = Math.sqrt(2 * g * (launch || p.jump)), rise = h => (v - Math.sqrt(Math.max(0, v * v - 2 * g * h))) / g; // bate com a cabeça e cai logo
    if (high < .25 || dy > high - .3 || wall > Math.max(a.y + .1, a.y + high - .3)) return false; // nem se passa entre uma parede e o teto
    if (hold < Infinity) { // sobe, com outro salto no ar se couber, e entra antes de voltar a descer
      const one = launch || p.jump, twice = high > one && p.extraJumps > 0, top = twice ? Math.min(high, one + p.jump * .8) : Math.min(high, one), base = twice ? one : 0;
      if (dy > top - .3 || most > (rise(base) + rise(top - base) + Math.sqrt(2 * (top - dy) / g)) * p.speed * .7) return false;
      return far - hold - .4 <= (rise(top - base) - rise(Math.max(0, dy + .1 - base)) + Math.sqrt(2 * (top - dy) / g)) * p.speed * .45 && { hold };
    }
    return most <= (rise(high) + Math.sqrt(2 * (high - dy) / g)) * p.speed * .7 - p.speed ** 2 / 64 && { hold };
  }
  /** Corre o nível todo, a partir do começo, a andar sempre que dá e a saltar o menos possível. Devolve os sítios a que se chega; cada um diz de onde se veio (from). */
  function reach(model, l) {
    const start = l.objects.find(o => o.type === "player"); if (!start) return [];
    const p = model.player, cells = solids(model, l), all = spots(model, l, cells), y0 = level_y(l, start), near = new Map(), key = (x, z) => `${Math.round(x)},${Math.round(z)}`;
    for (const s of all) { const k = key(s.x, s.z); if (!near.has(k)) near.set(k, []); near.get(k).push(s); }
    const waiting = [[]], done = [], put = (s, cost, from, hold = Infinity) => { if (s.from && s.cost <= cost) return; s.cost = cost; s.from = from; s.hold = hold; (waiting[cost] ??= []).push(s); };
    for (const s of all) if (Math.hypot(s.x - start.x, s.z - start.z) < .8 && Math.abs(s.y - y0) < .6) put(s, 0, s);
    for (let cost = 0; cost < waiting.length; cost++) for (const a of waiting[cost] ?? []) {
      if (a.cost !== cost || a.done) continue;
      a.done = true; done.push(a);
      const wide = Math.ceil(Math.max(range(p, -8), a.launch ? range(p, -8, a.launch) : 0)) + 1;
      if (a.ride) for (const b of all) if (b.ride === a.ride) put(b, cost + 3, a);
      for (let i = -wide; i <= wide; i++) for (let j = -wide; j <= wide; j++) for (const b of near.get(key(a.x + i, a.z + j)) ?? []) {
        if (b === a || b.done) continue;
        const far = Math.hypot(b.x - a.x, b.z - a.z), dy = b.y - a.y; if (far < .1) continue;
        const walks = far < 1.1 && Math.abs(dy) < .1 && !a.launch;
        if (b.ride && b.ride !== a.ride && dy > p.jump) continue; // um elevador foge enquanto se sobe para ele
        const way = walks ? {} : leaps(p, cells, a, b, 0) || a.launch && leaps(p, cells, a, b, a.launch);
        if (way) put(b, cost + (walks ? 1 : 4 + Math.ceil(far * 2)), a, way.hold);
      }
    }
    return done;
  }
  /** O que não se consegue apanhar ou alcançar: [objeto]. */
  function missed(model, l) {
    const been = reach(model, l), p = model.player;
    return l.objects.filter(o => ["coin", "exit", "checkpoint"].includes(o.type) && !been.some(s => { const dy = level_y(l, o) - s.y, far = Math.hypot(o.x - s.x, o.z - s.z); return far < .8 && dy > -1 && dy < 1 || o.type === "coin" && range(p, dy, s.launch) > 0 && far - .6 <= range(p, dy, s.launch) / 2; }));
  }

  // ---------- o que impede o jogo de se criar: [chave do texto, valores] ----------
  function problems(model) {
    const out = [];
    model.levels.forEach((l, i) => {
      const n = i + 1, count = type => l.objects.filter(o => o.type === type).length;
      if (count("player") !== 1) out.push(["one_player", { n }]);
      if (!count("exit")) out.push(["one_goal", { n }]);
      if (![l, ...l.floors ?? []].some(f => f.tiles.some(r => /[0-9a-z]/.test(r)))) out.push(["no_ground", { n }]);
      if (l.objects.some(o => o.type === "exit" && o.to > model.levels.length)) out.push(["bad_exit", { n }]);
    });
    return out;
  }
  /** Junta o que faltar a um rascunho antigo. */
  function upgrade(old, language) {
    if (old?.kind !== "3d" || !Array.isArray(old.levels?.[0]?.tiles)) return null;
    const fresh = create(old.language ?? language), fill = (a, b) => { for (const key in b) if (!(key in a)) a[key] = b[key]; else if (b[key] && typeof b[key] === "object" && !Array.isArray(b[key]) && a[key] && typeof a[key] === "object" && key !== "assets" && key !== "colors") fill(a[key], b[key]); return a; };
    fill(old, fresh);
    for (const [key, make] of [["enemies", enemy], ["props", prop], ["traps", trap]]) for (const x of old[key]) fill(x, make(x.id, x.name, {}));
    Figures.use(old.figures);
    for (const w of old.worlds) w.around ??= WORLDS[w.id]?.around ?? 0;
    for (const l of old.levels) { l.floors ??= []; for (const o of l.objects) o.floor ??= 0; }
    return old;
  }
  return { TEXTS, WORLDS, LETTERS, HEIGHTS, LIST, heightOf, create, upgrade, problems, level, blank, find, ground, y: level_y, spread, range, reach, missed, make: { enemy, prop, trap, look, sound } };
})();
