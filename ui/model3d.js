"use strict";
// Um jogo em 3D, só com dados. É à parte do 2D (model.js): um nunca se transforma no outro. Quem o passa para o Godot é godot3d.js.
globalThis.Model3D = (() => {
  const TEXTS = {
    pt: { walker: "Escaravelho", flyer: "Traça", plant: "Planta", king: "Rei Escaravelho", crate: "Caixote", platform: "Plataforma", lift: "Elevador", tree: "Árvore", cactus: "Cato", pine: "Pinheiro", rock: "Pedra", torch: "Tocha", spikes: "Espinhos", saw: "Serra", spring: "Trampolim", forest: "Floresta", desert: "Deserto", snow: "Neve", first: "O prado", second: "As ilhas", third: "O trono", up: "Em frente", down: "Para trás", turn_left: "Rodar a câmara para a esquerda", turn_right: "Rodar a câmara para a direita", attack: "Rodopio", dash: "Investida" },
    en: { walker: "Beetle", flyer: "Moth", plant: "Plant", king: "Beetle King", crate: "Crate", platform: "Platform", lift: "Lift", tree: "Tree", cactus: "Cactus", pine: "Pine", rock: "Rock", torch: "Torch", spikes: "Spikes", saw: "Saw", spring: "Spring", forest: "Forest", desert: "Desert", snow: "Snow", first: "The meadow", second: "The islands", third: "The throne", up: "Forward", down: "Back", turn_left: "Turn the camera left", turn_right: "Turn the camera right", attack: "Spin", dash: "Dash" },
    es: { walker: "Escarabajo", flyer: "Polilla", plant: "Planta", king: "Rey Escarabajo", crate: "Caja", platform: "Plataforma", lift: "Elevador", tree: "Árbol", cactus: "Cactus", pine: "Pino", rock: "Roca", torch: "Antorcha", spikes: "Pinchos", saw: "Sierra", spring: "Trampolín", forest: "Bosque", desert: "Desierto", snow: "Nieve", first: "El prado", second: "Las islas", third: "El trono", up: "Adelante", down: "Atrás", turn_left: "Girar la cámara a la izquierda", turn_right: "Girar la cámara a la derecha", attack: "Giro", dash: "Embestida" },
    fr: { walker: "Scarabée", flyer: "Mite", plant: "Plante", king: "Roi Scarabée", crate: "Caisse", platform: "Plateforme", lift: "Ascenseur", tree: "Arbre", cactus: "Cactus", pine: "Sapin", rock: "Rocher", torch: "Torche", spikes: "Pics", saw: "Scie", spring: "Trampoline", forest: "Forêt", desert: "Désert", snow: "Neige", first: "La prairie", second: "Les îles", third: "Le trône", up: "Avancer", down: "Reculer", turn_left: "Tourner la caméra à gauche", turn_right: "Tourner la caméra à droite", attack: "Tourbillon", dash: "Ruée" },
    de: { walker: "Käfer", flyer: "Motte", plant: "Pflanze", king: "Käferkönig", crate: "Kiste", platform: "Plattform", lift: "Aufzug", tree: "Baum", cactus: "Kaktus", pine: "Tanne", rock: "Felsen", torch: "Fackel", spikes: "Stacheln", saw: "Säge", spring: "Sprungfeder", forest: "Wald", desert: "Wüste", snow: "Schnee", first: "Die Wiese", second: "Die Inseln", third: "Der Thron", up: "Vorwärts", down: "Zurück", turn_left: "Kamera nach links drehen", turn_right: "Kamera nach rechts drehen", attack: "Wirbel", dash: "Sprint" }
  };
  // ---------- peças. As medidas são em quadrados: um quadrado do chão tem 1 por 1, e cada altura também é 1 ----------
  const sound = () => ({ id: "", volume: 1 });
  const look = (figure, values = {}) => ({ figure, colors: {}, model: "", size: 1, ...values });
  const enemy = (id, name, values) => ({ id, name, ...look("beetle"), health: 1, speed: 2, behaviour: 0, sight: 7, stompable: true, damage: 1, shoots: false, every: 2.2, boss: false, phases: 1, rage: 1.3, radius: .42, height: .75, ...values });
  const prop = (id, name, values) => ({ id, name, ...look("crate"), solid: true, breaks: false, moves: false, speed: 2.5, pause: .6, w: 1, h: 1, d: 1, ...values });
  const trap = (id, name, values) => ({ id, name, ...look("spikes"), damage: 1, launch: 0, moves: false, speed: 4, timeOn: 0, timeOff: 1.5, w: .9, h: .5, d: .9, ...values });
  const WORLDS = {
    forest: { ground: "#72c24e", ground2: "#66b545", side: "#9a6540", deep: "#5e3d33", water: "#4fb7dd", skyTop: "#5db7e8", skyLow: "#cdf0ea", hills: "#5ba487", sun: "#fff3d6" },
    desert: { ground: "#f0cd7c", ground2: "#e8c06a", side: "#cf8a4c", deep: "#8a4f3a", water: "#3fb8b0", skyTop: "#f29f63", skyLow: "#ffe9b8", hills: "#d98f5c", sun: "#ffe6b0" },
    snow: { ground: "#f4f9ff", ground2: "#e3eefb", side: "#8fa6c9", deep: "#4f6187", water: "#6fc3ee", skyTop: "#7ea6de", skyLow: "#e9f3ff", hills: "#a9c0e2", sun: "#ffffff" }
  };
  const HEIGHTS = "0123456789abcdefghijklmnopqrstuvwxyz", heightOf = c => Math.max(0, HEIGHTS.indexOf(c ?? "."));
  // ---------- níveis ----------
  const LETTERS = { P: { type: "player" }, F: { type: "exit" }, C: { type: "checkpoint" }, o: { type: "coin" }, w: { type: "enemy", ref: "walker" }, f: { type: "enemy", ref: "flyer" }, p: { type: "enemy", ref: "plant" }, B: { type: "enemy", ref: "king" }, "^": { type: "trap", ref: "spikes" }, s: { type: "trap", ref: "saw" }, S: { type: "trap", ref: "spring" }, c: { type: "prop", ref: "crate" }, "=": { type: "prop", ref: "platform" }, l: { type: "prop", ref: "lift" }, T: { type: "prop", ref: "tree" }, K: { type: "prop", ref: "cactus" }, N: { type: "prop", ref: "pine" }, R: { type: "prop", ref: "rock" }, t: { type: "prop", ref: "torch" } };
  const blank = (type, ref = "", x = 0, z = 0, values = {}) => ({ type, ref, x, z, y: null, dx: 0, dy: 0, dz: 0, to: -1, w: 0, d: 0, ...values });
  /** Um nível a partir de dois mapas vistos de cima: as alturas do chão e as coisas. extra são as que não cabem num quadrado: [letra ou objeto, x, z, valores]. */
  function level(title, world, heights, map, extra = []) {
    const width = Math.max(...heights.map(r => r.length)), tiles = heights.map(r => r.padEnd(width, ".")), objects = [];
    map.forEach((row, z) => [...row].forEach((c, x) => { const l = LETTERS[c]; if (l) objects.push(blank(l.type, l.ref, x, z)); }));
    for (const [letter, x, z, values] of extra) objects.push(blank(LETTERS[letter].type, LETTERS[letter].ref, x, z, values));
    return { title, world, music: sound(), tiles, objects };
  }
  const EXAMPLE = t => [
    level(t.first, "forest", [
      "...33333......", "...33333......", "...33333..222.", "..........222.", ".....222..222.", ".....222......", "..........111.", "..1111111.111.", "..1111111111..", "..1111..1111..", "..1111..~~11..", "..2211..~~11..", "..2211111111..", "...111111111..", "...1111.1111..", "...1111......."
    ], [
      "...T...T......", ".....F........", "............T.", "..............", "......o....w..", "..............", "...........o..", "...o..w.......", "..T.......o...", "..............", "....o.........", "..o.........T.", "..o....^......", "..........w...", "....P....o.T..", "..T..........."
    ], [["=", 3, 4, { y: 3, w: 2, d: 2 }], ["o", 3, 4, { y: 3 }], ["o", 9, 9, { y: 2.2 }]]),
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
      player: { ...look("sprout"), name: "Player", health: 3, speed: 6, jump: 2.3, jumpTime: .38, extraJumps: 1, safeTime: 1.3, moves: [{ id: "attack", name: t.attack, key: "J", effects: [] }, { id: "dash", name: t.dash, key: "L", effects: [] }] },
      enemies: [enemy("walker", t.walker, {}), enemy("flyer", t.flyer, { figure: "moth", behaviour: 1, speed: 2.2, radius: .4, height: .6 }), enemy("plant", t.plant, { figure: "plant", behaviour: 2, health: 2, shoots: true, height: 1.1 }),
        enemy("king", t.king, { figure: "king", behaviour: 3, health: 6, speed: 2.4, sight: 7, boss: true, phases: 3, rage: 1.25, shoots: true, every: 3, radius: .95, height: 1.7 })],
      props: [prop("crate", t.crate, { breaks: true }), prop("platform", t.platform, { figure: "platform", h: .3 }), prop("lift", t.lift, { figure: "lift", h: .3, moves: true }), prop("tree", t.tree, { figure: "tree", w: .4, h: 2, d: .4 }), prop("cactus", t.cactus, { figure: "cactus", w: .5, h: 1.6, d: .5 }),
        prop("pine", t.pine, { figure: "pine", w: .4, h: 2, d: .4 }), prop("rock", t.rock, { figure: "rock", w: .8, h: .5, d: .7 }), prop("torch", t.torch, { figure: "torch", solid: false, w: .3, h: 1, d: .3 })],
      traps: [trap("spikes", t.spikes, {}), trap("saw", t.saw, { figure: "saw", moves: true, w: .9, h: 1, d: .3 }), trap("spring", t.spring, { figure: "spring", damage: 0, launch: 5 })],
      worlds: Object.entries(WORLDS).map(([id, colors]) => ({ id, name: t[id], ...colors })),
      coin: look("coin"), exit: look("flag"), checkpoint: look("lantern"),
      levels: EXAMPLE(t), style: flat.style, screens,
      controlNames: { up: t.up, down: t.down, left: s.left, right: s.right, jump: s.jump, turn_left: t.turn_left, turn_right: t.turn_right, pause: s.pause }, keys: { up: "Up", down: "Down", left: "Left", right: "Right", jump: "Space", turn_left: "Q", turn_right: "E", pause: "Escape" },
      sounds: Object.fromEntries(Object.keys(Model.EVENTS).filter(e => e !== "wall_jump").map(e => [e, sound()])), volumes: flat.volumes
    };
  }

  // ---------- chegar a tudo ----------
  const LIST = { enemy: "enemies", prop: "props", trap: "traps" }, find = (model, o) => LIST[o.type] ? model[LIST[o.type]].find(t => t.id === o.ref) : model[o.type];
  const ground = (l, x, z) => { const c = l.tiles[z]?.[x]; return !c || c === "." || c === "~" ? null : heightOf(c); };
  /** A que altura está uma coisa: a dela, ou a do chão por baixo. Sem chão nenhum fica no 1. */
  const level_y = (l, o) => o.y ?? ground(l, Math.round(o.x), Math.round(o.z)) ?? 1;
  const spread = (model, o) => { const t = find(model, o); return { w: o.w || t?.w || 1, d: o.d || t?.d || 1, h: t?.h ?? 1 }; };
  /** Até onde se salta para um sítio que está dy mais acima. launch é a altura a que atira um trampolim. */
  function range(p, dy, launch = 0) {
    const g = 2 * p.jump / p.jumpTime ** 2, one = launch || p.jump, top = one + p.jump * .8 * p.extraJumps, rise = Math.sqrt(2 * one / g) + p.extraJumps * Math.sqrt(2 * p.jump * .8 / g);
    return dy > top - .35 ? -1 : (rise + Math.sqrt(2 * (top - dy) / g)) * p.speed * .78 - p.speed ** 2 / 64; // menos o que se perde a ganhar balanço
  }
  /** Os sítios onde se pode estar em cima de alguma coisa: { x, z, y, launch, from }. */
  function spots(model, l) {
    const all = [], at = (x, z) => all.filter(s => s.x === x && s.z === z), springs = l.objects.filter(o => o.type === "trap" && find(model, o)?.launch);
    l.tiles.forEach((row, z) => [...row].forEach((c, x) => { const y = ground(l, x, z); if (y !== null && !l.objects.some(o => o.type === "prop" && Math.round(o.x) === x && Math.round(o.z) === z && Math.abs(level_y(l, o) - y) < .5 && find(model, o)?.solid)) all.push({ x, z, y }); })); // ao pé de uma árvore não se conta com o quadrado dela
    for (const o of l.objects) {
      const t = find(model, o); if (o.type !== "prop" || !t?.solid || (t.w < .85 && !t.moves)) continue;
      const { w, d, h } = spread(model, o), flat = t.figure === "platform" || t.figure === "lift", top = level_y(l, o) + (flat ? 0 : h * t.size), ends = t.moves && (o.dx || o.dy || o.dz) ? [[0, 0, 0], [o.dx, o.dy, o.dz]] : [[0, 0, 0]], id = ends.length > 1 ? o : undefined;
      for (const [dx, dy, dz] of ends) for (let i = 0; i < Math.ceil(w); i++) for (let j = 0; j < Math.ceil(d); j++) all.push({ x: o.x + dx + i, z: o.z + dz + j, y: top + dy, ride: id });
    }
    for (const o of springs) for (const s of at(Math.round(o.x), Math.round(o.z))) if (Math.abs(s.y - level_y(l, o)) < .6) s.launch = find(model, o).launch;
    return all;
  }
  /** Corre o nível todo, a partir do começo, a andar sempre que dá e a saltar o menos possível. Devolve os sítios a que se chega; cada um diz de onde se veio (from). */
  function reach(model, l) {
    const start = l.objects.find(o => o.type === "player"); if (!start) return [];
    const p = model.player, all = spots(model, l), walls = (x, z) => ground(l, Math.round(x), Math.round(z)) ?? -9, y0 = level_y(l, start), cells = new Map(), key = (x, z) => `${Math.round(x)},${Math.round(z)}`, more = p.jump * .8 * p.extraJumps;
    for (const s of all) { const k = key(s.x, s.z); cells.set(k, [...cells.get(k) ?? [], s]); }
    // Um teto por cima do caminho não deixa saltar por ali
    const roofs = l.objects.filter(o => o.type === "prop" && find(model, o)?.solid && find(model, o).w >= .85).flatMap(o => { const { w, d, h } = spread(model, o), flat = Boolean(Figures.LIST[find(model, o).figure]?.stretch), y = level_y(l, o) - (flat ? h : 0); return (o.dx || o.dy || o.dz ? [0, .5, 1] : [0]).map(k => [o.x + o.dx * k - .8, o.x + o.dx * k + w - .2, o.z + o.dz * k - .8, o.z + o.dz * k + d - .2, y + o.dy * k, o]); });
    const roofed = (a, b, top) => roofs.some(([x0, x1, z0, z1, y, o]) => o !== a.ride && o !== b.ride && y > a.y + .3 && y < top + 1 && Array.from({ length: Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) * 2) + 1 }, (_, k, n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) * 2) || 1) => [a.x + (b.x - a.x) * k / n, a.z + (b.z - a.z) * k / n]).some(([x, z]) => x > x0 && x < x1 && z > z0 && z < z1));
    const waiting = [[]], done = [], put = (s, cost, from) => { if (s.from && s.cost <= cost) return; s.cost = cost; s.from = from; (waiting[cost] ??= []).push(s); };
    for (const s of all) if (Math.hypot(s.x - start.x, s.z - start.z) < .8 && Math.abs(s.y - y0) < .6) put(s, 0, s);
    for (let cost = 0; cost < waiting.length; cost++) for (const a of waiting[cost] ?? []) {
      if (a.cost !== cost || a.done) continue;
      a.done = true; done.push(a);
      const best = Math.max(range(p, -8), a.launch ? range(p, -8, a.launch) : 0), wide = Math.ceil(best) + 1, top = a.y + (a.launch || p.jump) + more;
      if (a.ride) for (const b of all) if (b.ride === a.ride) put(b, cost + 3, a);
      for (let i = -wide; i <= wide; i++) for (let j = -wide; j <= wide; j++) for (const b of cells.get(key(a.x + i, a.z + j)) ?? []) {
        if (b === a || b.done) continue;
        const dx = b.x - a.x, dz = b.z - a.z, far = Math.hypot(dx, dz), dy = b.y - a.y, walks = far < 1.1 && Math.abs(dy) < .1 && !a.launch;
        let ok = walks || far - .6 <= range(p, dy) || a.launch > 0 && far - .6 <= range(p, dy, a.launch);
        for (let k = 1; ok && k < far * 2; k++) ok = walls(a.x + dx * k / far / 2, a.z + dz * k / far / 2) <= Math.max(top - .2, b.y); // não se passa através de uma parede alta
        if (ok && !walks && (roofed(a, b, top) || b.ride && dy > p.jump)) ok = false; // um elevador foge enquanto se sobe para ele
        if (ok) put(b, cost + (walks ? 1 : 4 + Math.ceil(far * 2)), a);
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
      if (!l.tiles.some(r => /[0-9a-z]/.test(r))) out.push(["no_ground", { n }]);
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
    return old;
  }
  return { TEXTS, WORLDS, LETTERS, HEIGHTS, LIST, heightOf, create, upgrade, problems, level, blank, find, ground, y: level_y, spread, range, reach, missed, make: { enemy, prop, trap, look, sound } };
})();
