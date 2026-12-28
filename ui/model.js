"use strict";
// O jogo que se está a fazer, só com dados. Quem o transforma em ficheiros do Godot é godot.js.
globalThis.Model = (() => {
  const TILE = 16;
  // ---------- imagens que já vêm com a ferramenta: caminho no projeto -> tamanho ----------
  const IMAGES = { player: [544, 24], walker: [32, 16], flyer: [32, 16], plant: [32, 16], coin: [64, 16], exit: [32, 32], heart: [14, 13], heart_empty: [14, 13], spikes: [16, 8], saw: [48, 24], mud: [64, 16],
    bear_trap: [32, 16], electric: [64, 32], crate: [16, 16], lift: [96, 12], torch: [48, 24], bird: [32, 16], spark: [24, 12], seed: [24, 12], checkpoint: [48, 24], king: [88, 38] };
  const WORLDS = ["forest", "desert", "snow"], PARTS = { tiles: [64, 96], sky: [320, 180], far: [320, 180], near: [320, 180] };
  const BUILTIN = {};
  const builtin = (id, kind, path, src, [w, h] = []) => { BUILTIN[id] = { id, kind, name: id, path, src, w, h, builtin: true }; };
  for (const [name, size] of Object.entries(IMAGES)) builtin(name, "image", `assets/sprites/${name}.png`, `../common/assets/sprites/${name}.png`, size);
  for (const world of WORLDS) for (const [part, size] of Object.entries(PARTS)) builtin(`${world}_${part}`, "image", `assets/worlds/${world}/${part}.png`, `../common/assets/worlds/${world}/${part}.png`, size);

  // ---------- sons: não vem nenhum, junta-os a pessoa. Cada momento toca numa faixa, e as faixas passam todas pela principal ----------
  const EVENTS = { button_focus: "UI", button_press: "UI", pause: "UI", jump: "SFX", double_jump: "SFX", wall_jump: "SFX", land: "SFX", hurt: "SFX", die: "SFX", hit: "SFX", stomp: "SFX", enemy_hurt: "SFX", enemy_die: "SFX", trap: "SFX", boss_phase: "SFX", checkpoint: "SFX", coin: "SFX", exit: "SFX" };

  // ---------- partículas: cada uma diz em que momentos aparece. São os dos sons, sem os botões, e estes, que duram ----------
  const LASTING = ["run", "ice", "wall_slide", "wind"], MOMENTS = [...Object.keys(EVENTS).filter(e => EVENTS[e] !== "UI"), ...LASTING];

  // ---------- peças ----------
  const strip = (image, count, from = 0, to = count) => Array.from({ length: to - from }, (_, k) => ({ image, i: from + k, n: count }));
  const anim = (frames, fps = 6, loop = true) => ({ fps, loop, frames });
  const impact = (values = {}) => ({ damage: 1, kx: 90, ky: -150, stun: 0, root: 0, slow: 0, slowSpeed: 0.5, ...values });
  const sound = (id = "", volume = 1) => ({ id, volume });
  const effect = (values = {}) => ({ ...impact(), hits: false, x: 6, y: -18, w: 18, h: 18, projectile: "", px: 12, py: -8, moves: false, vx: 0, vy: 0, particles: "", sound: sound(), ...values });
  const move = (values = {}) => ({ id: "", name: "", key: "J", phase: 1, where: 0, cooldown: 0.3, canMove: false, range: 3, anim: anim([], 10, false), effects: [], ...values });
  const environment = (values = {}) => ({ gravity: 1, acceleration: 1, friction: 1, airControl: 1, maxFall: 1, speed: 1, jump: 1, windX: 0, windY: 0, ...values });
  const slug = (text, taken = []) => {
    const base = String(text).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").replace(/^(?=\d)/, "n").slice(0, 30) || "novo";
    let id = base;
    for (let n = 2; taken.includes(id); n++) id = `${base}_${n}`;
    return id;
  };
  const enemy = (id, name, image, count, values) => ({ id, name, health: 1, speed: 1.75, size: 1, body: { w: 12, h: 10 }, facesLeft: true, behaviour: 0, sight: 8, wave: 6, stompable: true, contact: impact(), boss: false, phases: 1, rage: 1.3, hurtSound: sound(), dieSound: sound(),
    anims: { idle: anim(strip(image, count)) }, moves: [], ...values });
  const prop = (id, name, image, count, values) => ({ id, name, size: 1, anim: anim(strip(image, count)), solid: 0, body: { w: 16, h: 16 }, front: false, moves: false, speed: 3, pause: 0.4, turns: false, ...values });
  const trap = (id, name, image, count, values) => ({ id, name, size: 1, anim: anim(strip(image, count)), off: anim([]), body: { w: 12, h: 6 }, impact: impact(), hitsEnemies: false, moves: false, speed: 3, timeOn: 0, timeOff: 1, closes: false, reopens: 3, sound: sound(), ...values });
  const projectile = (id, name, image, count, values) => ({ id, name, size: 1, anim: anim(strip(image, count), 10), body: { w: 8, h: 8 }, speed: 12, angle: 0, gravity: 0, lifetime: 1.2, pierces: false, bounces: 0, spin: 0, impact: impact({ ky: -60 }), trail: "", ...values });
  /** amount é quantas saem de cada vez, ou por segundo nas que duram. Os tamanhos são em pontos, a velocidade em quadrados por segundo e os ângulos em graus. */
  const particle = (id, name, values) => ({ id, name, shape: "square", image: null, color: "#ffffff", colorEnd: "#ffffff", amount: 8, size: 2, sizeEnd: 0, life: 0.5, speed: 3, angle: 90, spread: 60, gravity: 0, area: 0, spin: 0, fade: true, on: [], ...values });

  // ---------- níveis ----------
  const LETTERS = { P: ["player"], F: ["exit"], C: ["checkpoint"], o: ["coin"], "^": ["trap", "spikes"], w: ["enemy", "walker"], f: ["enemy", "flyer"], p: ["enemy", "plant"], m: ["trap", "mud"], b: ["trap", "bear_trap"], B: ["enemy", "king"], t: ["prop", "torch"], c: ["prop", "crate"] };
  const MAPS = [[
    { 4: "..........................................o.o", 5: ".............................................................f", 6: "...............o.o.......................=====............................o",
      7: "..........................o...............................o...o..........ooo", 8: "..............=====......###.......ot..............o......=====........#####",
      9: ".P..t...o.o.............####......###........w....###...............w.#######.t..F", 10: "##############################..########################...", 11: "##############################..########################..." }, 84],
  [{ 3: "............................o......................................o.o", 5: "..........................=====...........f.......................=====", 6: "...............o.................................o.o",
     7: ".....................==.............==..........................=...............................o", 8: "..............###...........................o...====.......................o.o...............######",
     9: ".P..t...w.....####..........w......###.....###..........^^......w.........####..b....^^.....######..t..F", 10: "####################..################...#####...########################.#######################", 11: "####################..################...#####...########################.#######################" }, 106],
  [{ 6: "..............o.o..........o.o", 7: ".............=====........=====", 9: ".P..t..C.........................B......t..F" }, 46]];

  function level(rows, width, title, world) {
    const tiles = Array.from({ length: 12 }, (_, y) => (rows[y] ?? "").padEnd(width, y > 9 ? "#" : ".")), objects = [];
    const clean = tiles.map((row, y) => row.replace(/[^.#=]/g, (letter, x) => { const [type, ref] = LETTERS[letter]; objects.push({ type, ref: ref ?? "", x, y, dx: 0, dy: 0, to: -1 }); return "."; }));
    return { title, world, music: sound(), tiles: clean, objects, zones: [], env: environment(), particles: "" };
  }

  // ---------- ecrãs ----------
  const text = (value, y, size, values) => ({ type: "text", text: value, x: 20, y, w: 280, h: size + 8, size, color: "#ffffff", outline: "#2b2238", align: 1, ...values });
  const button = (value, action, y, values) => ({ type: "button", text: value, action, x: 110, y, w: 100, h: 20, size: 10, ...values });
  const bossBar = () => ({ type: "boss", color: "#e4485a", x: 60, y: 154, w: 200, h: 20 });
  function screens(t) {
    const world = (dim = 0) => ({ kind: "world", world: "forest", color: "#2b2238", image: "", dim });
    const shade = { kind: "none", world: "forest", color: "#2b2238", image: "", dim: 0.6 };
    const volume = (label, bus, y) => [text(label, y, 9, { x: 60, w: 80, align: 0 }), { type: "volume", bus, x: 150, y: y + 1, w: 110, h: 14 }];
    return {
      main: { background: world(), music: sound(), sound: "", elements: [text("{game}", 14, 24), { type: "image", image: { image: "player", i: 0, n: 17 }, x: 128, y: 46, w: 64, h: 48 },
        ...[[t.go_on, "continue"], [t.play, "play"], [t.options, "options"], [t.quit, "quit"]].map(([name, action], i) => button(name, action, 95 + i * 20, { h: 18 }))] },
      options: { background: { ...shade, kind: "color", dim: 0 }, music: sound(), sound: "", elements: [text(t.options, 8, 16), ...volume(t.master, "Master", 33), ...volume(t.music, "Music", 50), ...volume(t.sfx, "SFX", 67), ...volume(t.ui, "UI", 84),
        text(t.fullscreen, 103, 9, { x: 60, w: 80, align: 0 }), { type: "fullscreen", x: 145, y: 101, w: 40, h: 20 }, button(t.controls, "controls", 128), button(t.back, "back", 151)] },
      controls: { background: { ...shade, kind: "color", dim: 0 }, music: sound(), sound: "", elements: [text(t.controls, 6, 16), { type: "keys", text: t.press_key, x: 60, y: 32, w: 200, h: 114 }, button(t.back, "back", 152)] },
      pause: { background: shade, music: sound(), sound: "", elements: [text(t.paused, 24, 20), button(t.resume, "resume", 60), button(t.options, "options", 84), button(t.retry_level, "restart", 108), button(t.menu, "menu", 132)] },
      hud: { background: { ...shade, dim: 0 }, music: sound(), sound: "", elements: [{ type: "hearts", full: { image: "heart", i: 0, n: 1 }, empty: { image: "heart_empty", i: 0, n: 1 }, x: 5, y: 4, w: 120, h: 14 },
        { type: "image", image: { image: "coin", i: 0, n: 4 }, x: 276, y: 3, w: 16, h: 16 }, text("{coins}", 3, 10, { x: 292, w: 26, align: 0 }), bossBar()] },
      won: { background: world(0.5), music: sound(), sound: "", elements: [text(t.won, 30, 22), text(t.coins, 66, 10), button(t.again, "play", 96), button(t.menu, "menu", 122)] },
      lost: { background: world(0.6), music: sound(), sound: "", elements: [text(t.lost, 30, 22), button(t.retry, "retry", 82), button(t.menu, "menu", 108)] }
    };
  }
  const SCREEN_TEXTS = {
    pt: { go_on: "Continuar", king: "Rei Escaravelho", play: "Jogar", options: "Opções", controls: "Controlos", quit: "Sair", back: "Voltar", master: "Volume geral", music: "Música", sfx: "Efeitos", ui: "Botões", fullscreen: "Ecrã inteiro", press_key: "Carrega...", paused: "Pausa", resume: "Continuar", retry_level: "Repetir nível",
      menu: "Menu", won: "Conseguiste!", coins: "Moedas: {coins}", again: "Jogar outra vez", lost: "Fim do jogo", retry: "Tentar outra vez", left: "Esquerda", right: "Direita", jump: "Saltar", pause: "Pausa",
      attack: "Golpe", shoot: "Disparo", dash: "Investida", walker: "Escaravelho", flyer: "Traça", plant: "Planta", spit: "Cuspir", spark: "Faísca", seed: "Semente", torch: "Tocha", crate: "Caixote", lift: "Elevador", bird: "Pássaro",
      spikes: "Espinhos", saw: "Serra", mud: "Lama", bear_trap: "Ratoeira", electric: "Choque", forest: "Floresta", desert: "Deserto", snow: "Neve", wind: "Vento", dust: "Poeira", sparkle: "Brilhos", shards: "Estilhaços", ice: "Lascas de gelo" },
    en: { go_on: "Continue", king: "Beetle King", play: "Play", options: "Options", controls: "Controls", quit: "Quit", back: "Back", master: "Master volume", music: "Music", sfx: "Effects", ui: "Buttons", fullscreen: "Full screen", press_key: "Press a key...", paused: "Paused", resume: "Resume", retry_level: "Restart level",
      menu: "Menu", won: "You made it!", coins: "Coins: {coins}", again: "Play again", lost: "Game over", retry: "Try again", left: "Left", right: "Right", jump: "Jump", pause: "Pause",
      attack: "Attack", shoot: "Shoot", dash: "Dash", walker: "Beetle", flyer: "Moth", plant: "Plant", spit: "Spit", spark: "Spark", seed: "Seed", torch: "Torch", crate: "Crate", lift: "Lift", bird: "Bird",
      spikes: "Spikes", saw: "Saw", mud: "Mud", bear_trap: "Bear trap", electric: "Shock", forest: "Forest", desert: "Desert", snow: "Snow", wind: "Wind", dust: "Dust", sparkle: "Sparkles", shards: "Shards", ice: "Ice chips" },
    es: { go_on: "Continuar", king: "Rey Escarabajo", play: "Jugar", options: "Opciones", controls: "Controles", quit: "Salir", back: "Volver", master: "Volumen general", music: "Música", sfx: "Efectos", ui: "Botones", fullscreen: "Pantalla completa", press_key: "Pulsa una...", paused: "Pausa", resume: "Continuar", retry_level: "Repetir nivel",
      menu: "Menú", won: "¡Lo lograste!", coins: "Monedas: {coins}", again: "Jugar otra vez", lost: "Fin del juego", retry: "Reintentar", left: "Izquierda", right: "Derecha", jump: "Saltar", pause: "Pausa",
      attack: "Golpe", shoot: "Disparo", dash: "Embestida", walker: "Escarabajo", flyer: "Polilla", plant: "Planta", spit: "Escupir", spark: "Chispa", seed: "Semilla", torch: "Antorcha", crate: "Caja", lift: "Elevador", bird: "Pájaro",
      spikes: "Pinchos", saw: "Sierra", mud: "Barro", bear_trap: "Cepo", electric: "Descarga", forest: "Bosque", desert: "Desierto", snow: "Nieve", wind: "Viento", dust: "Polvo", sparkle: "Destellos", shards: "Fragmentos", ice: "Astillas de hielo" },
    fr: { go_on: "Continuer", king: "Roi Scarabée", play: "Jouer", options: "Options", controls: "Commandes", quit: "Quitter", back: "Retour", master: "Volume général", music: "Musique", sfx: "Effets", ui: "Boutons", fullscreen: "Plein écran", press_key: "Appuie...", paused: "Pause", resume: "Continuer", retry_level: "Recommencer",
      menu: "Menu", won: "Bravo !", coins: "Pièces : {coins}", again: "Rejouer", lost: "Fin de partie", retry: "Réessayer", left: "Gauche", right: "Droite", jump: "Sauter", pause: "Pause",
      attack: "Coup", shoot: "Tir", dash: "Ruée", walker: "Scarabée", flyer: "Mite", plant: "Plante", spit: "Cracher", spark: "Étincelle", seed: "Graine", torch: "Torche", crate: "Caisse", lift: "Ascenseur", bird: "Oiseau",
      spikes: "Pics", saw: "Scie", mud: "Boue", bear_trap: "Piège à loup", electric: "Décharge", forest: "Forêt", desert: "Désert", snow: "Neige", wind: "Vent", dust: "Poussière", sparkle: "Étincelles", shards: "Éclats", ice: "Copeaux de glace" },
    de: { go_on: "Weiterspielen", king: "Käferkönig", play: "Spielen", options: "Optionen", controls: "Steuerung", quit: "Beenden", back: "Zurück", master: "Gesamt", music: "Musik", sfx: "Effekte", ui: "Knöpfe", fullscreen: "Vollbild", press_key: "Drücke...", paused: "Pause", resume: "Weiter", retry_level: "Neu starten",
      menu: "Menü", won: "Geschafft!", coins: "Münzen: {coins}", again: "Noch einmal", lost: "Game over", retry: "Neuer Versuch", left: "Links", right: "Rechts", jump: "Springen", pause: "Pause",
      attack: "Schlag", shoot: "Schuss", dash: "Sprint", walker: "Käfer", flyer: "Motte", plant: "Pflanze", spit: "Spucken", spark: "Funke", seed: "Samen", torch: "Fackel", crate: "Kiste", lift: "Aufzug", bird: "Vogel",
      spikes: "Stacheln", saw: "Säge", mud: "Schlamm", bear_trap: "Bärenfalle", electric: "Schock", forest: "Wald", desert: "Wüste", snow: "Schnee", wind: "Wind", dust: "Staub", sparkle: "Funkeln", shards: "Splitter", ice: "Eissplitter" }
  };

  /** O jogo de exemplo, com que toda a gente começa. */
  function create(language = "pt", own = {}) {
    const t = { ...(SCREEN_TEXTS[language] ?? SCREEN_TEXTS.en), ...own }, P = (from, to) => strip("player", 17, from, to);
    const [first, second, arena] = MAPS.map(([rows, width], i) => level(rows, width, String(i + 1), "forest"));
    const add = (l, type, ref, x, y, dx = 0, dy = 0) => l.objects.push({ type, ref, x, y, dx, dy, to: -1 });
    add(first, "prop", "bird", 9, 4, 14, 0); add(first, "prop", "lift", 60, 5, 0, -3);
    add(first, "checkpoint", "", 39, 9); add(second, "checkpoint", "", 52, 9); add(second, "prop", "bird", 60, 2, 20, 1); add(second, "enemy", "plant", 98, 7); add(second, "trap", "saw", 26, 4, 4, 0); add(second, "trap", "mud", 26, 9); add(second, "prop", "crate", 66, 9);
    second.objects.find(o => o.ref === "walker").dx = 3; second.objects.find(o => o.ref === "flyer").dx = 2.5; first.objects.find(o => o.ref === "flyer").dx = -5;
    second.zones.push({ name: t.wind, x: 82, y: 0, w: 9, h: 10, env: environment({ gravity: 0.5, windX: 30 }), particles: "" });
    return {
      version: 2, language, hero: "sprout", smooth: false, assets: {},
      player: { name: "Player", health: 3, speed: 7, size: 1, body: { w: 9, h: 13 }, facesLeft: false, jump: 3, jumpTime: 0.36, extraJumps: 0, wallJump: false, wallSlide: 2.5, safeTime: 1.3,
        anims: { idle: anim(P(0, 2), 2.5), run: anim(P(2, 6), 10), jump: anim(P(6, 7)), fall: anim(P(7, 8)), hurt: anim(P(8, 9)), win: anim(P(9, 10)), wall: anim(P(10, 11)) },
        moves: [
          move({ id: "attack", name: t.attack, key: "J", canMove: true, cooldown: 0.35, anim: anim(P(12, 15), 14, false), effects: [effect(), effect({ hits: true, x: 4, y: -22, w: 20, h: 22, kx: 120, ky: -110, sound: sound() }), effect()] }),
          move({ id: "shoot", name: t.shoot, key: "K", canMove: true, cooldown: 0.5, anim: anim(P(15, 17), 10, false), effects: [effect(), effect({ projectile: "spark", px: 14, py: -7, sound: sound() })] }),
          move({ id: "dash", name: t.dash, key: "L", cooldown: 0.8, anim: anim([...P(11, 12), ...P(11, 12), ...P(11, 12)], 16, false), effects: [effect({ moves: true, vx: 300, sound: sound() }), effect({ moves: true, vx: 300 }), effect({ moves: true, vx: 180 })] })
        ] },
      enemies: [
        enemy("walker", t.walker, "walker", 2, {}),
        enemy("flyer", t.flyer, "flyer", 2, { behaviour: 1, speed: 2, body: { w: 12, h: 9 }, anims: { idle: anim(strip("flyer", 2), 8) }, facesLeft: false }),
        enemy("plant", t.plant, "plant", 2, { behaviour: 2, health: 2, body: { w: 10, h: 13 }, anims: { idle: anim(strip("plant", 2), 2) },
          moves: [move({ id: "spit", name: t.spit, range: 6, cooldown: 2.2, anim: anim(strip("plant", 2), 5, false), effects: [effect(), effect({ projectile: "seed", px: 6, py: -10, sound: sound() })] })] }),
        enemy("king", t.king, "king", 2, { behaviour: 3, health: 6, speed: 2, sight: 16, body: { w: 30, h: 26 }, boss: true, phases: 3, rage: 1.25, contact: impact({ kx: 150 }), anims: { idle: anim(strip("king", 2), 2), run: anim(strip("king", 2), 6) },
          moves: [move({ id: "charge", name: t.dash, range: 9, cooldown: 3.5, where: 1, anim: anim([...strip("king", 2), ...strip("king", 2)], 7, false), effects: [effect({ sound: sound() }), effect(), effect({ moves: true, vx: 150 }), effect({ moves: true, vx: 150 })] }),
            move({ id: "spit", name: t.spit, range: 14, cooldown: 2.4, phase: 2, anim: anim(strip("king", 2), 4, false), effects: [effect(), effect({ projectile: "seed", px: 20, py: -20, sound: sound() })] })] })],
      projectiles: [projectile("spark", t.spark, "spark", 2, {}), projectile("seed", t.seed, "seed", 2, { speed: 7, angle: 30, gravity: 0.5, lifetime: 2 })],
      props: [prop("torch", t.torch, "torch", 3, { anim: anim(strip("torch", 3), 8) }), prop("crate", t.crate, "crate", 1, { solid: 1 }),
        prop("lift", t.lift, "lift", 2, { solid: 2, body: { w: 48, h: 7 }, moves: true, speed: 2.5 }), prop("bird", t.bird, "bird", 2, { anim: anim(strip("bird", 2), 7), moves: true, speed: 4, turns: true })],
      traps: [trap("spikes", t.spikes, "spikes", 1, {}), trap("saw", t.saw, "saw", 2, { anim: anim(strip("saw", 2), 14), body: { w: 18, h: 18 }, moves: true, speed: 4 }),
        trap("mud", t.mud, "mud", 2, { anim: anim(strip("mud", 2), 2), body: { w: 28, h: 7 }, impact: impact({ damage: 0, kx: 0, ky: 0, slow: 0.4, slowSpeed: 0.4 }) }),
        trap("bear_trap", t.bear_trap, "bear_trap", 2, { anim: anim(strip("bear_trap", 2, 0, 1)), off: anim(strip("bear_trap", 2, 1, 2)), closes: true, reopens: 2, impact: impact({ root: 1.2, kx: 0, ky: 0 }) }),
        trap("electric", t.electric, "electric", 4, { anim: anim(strip("electric", 4, 1, 4), 14), off: anim(strip("electric", 4, 0, 1)), body: { w: 8, h: 30 }, timeOn: 1.2, timeOff: 1.6, impact: impact({ stun: 0.8, kx: 60, ky: -80 }) })],
      particles: [particle("dust", t.dust, { shape: "circle", color: "#fff4da", colorEnd: "#d8c4a0", amount: 9, size: 4, life: 0.4, speed: 2.5, spread: 170, on: ["jump", "land", "run"] }),
        particle("sparkle", t.sparkle, { color: "#fff6b8", colorEnd: "#f6b52e", amount: 12, size: 3.5, life: 0.55, speed: 4, spread: 360, on: ["coin", "checkpoint", "exit"] }),
        particle("shards", t.shards, { color: "#ffe1b0", colorEnd: "#e4485a", amount: 12, size: 4.5, life: 0.45, speed: 7, spread: 200, gravity: 0.6, on: ["hit", "stomp", "enemy_die", "hurt"] }),
        particle("ice", t.ice, { color: "#ffffff", colorEnd: "#8fd8f2", amount: 24, size: 3, life: 0.45, speed: 4, angle: 35, spread: 50, gravity: 0.5, on: ["ice"] }),
        particle("wind", t.wind, { shape: "line", amount: 22, size: 1.5, sizeEnd: 1, life: 1.1, speed: 9, angle: 0, spread: 8, on: ["wind"] })],
      worlds: WORLDS.map(id => ({ id, name: t[id], tiles: `${id}_tiles`, sky: `${id}_sky`, far: `${id}_far`, near: `${id}_near` })),
      coin: { anim: anim(strip("coin", 4), 7), size: 1 }, exit: { anim: anim(strip("exit", 2), 4), size: 1 }, checkpoint: { anim: anim(strip("checkpoint", 3, 1, 3), 3), off: anim(strip("checkpoint", 3, 0, 1)), size: 1 },
      levels: [first, second, arena],
      style: { button: "#fff4da", chosen: "#f6c945", text: "#2b2238", border: "#2b2238", borderWidth: 1, radius: 0 },
      screens: screens(t), controlNames: { left: t.left, right: t.right, jump: t.jump, pause: t.pause }, keys: { left: "Left", right: "Right", jump: "Space", pause: "Escape" },
      sounds: Object.fromEntries(Object.keys(EVENTS).map(event => [event, sound()])),
      volumes: { master: 1, music: 0.6, sfx: 0.8, ui: 0.8 }
    };
  }

  create.texts = language => SCREEN_TEXTS[language]; create.letters = LETTERS;

  // ---------- azulejos ----------
  const at = (tiles, x, y) => tiles[y]?.[x] ?? ".";
  const solid = (tiles, x, y) => x < 0 || x >= tiles[0].length || y >= tiles.length || at(tiles, x, y) === "#"; // o chão continua para fora do mapa
  /** [x, y, coluna, linha] em tiles.png, do chão e dos enfeites. */
  function cells({ tiles, objects }) {
    const ground = [], decoration = [], busy = new Set(objects.map(o => `${Math.round(o.x)},${Math.round(o.y)}`));
    tiles.forEach((row, y) => { for (let x = 0; x < row.length; x++) {
      const key = row[x];
      if (key === "#") {
        const mask = (at(tiles, x, y - 1) === "#" ? 1 : 0) | (solid(tiles, x + 1, y) ? 2 : 0) | (solid(tiles, x, y + 1) ? 4 : 0) | (solid(tiles, x - 1, y) ? 8 : 0);
        ground.push([x, y, mask % 4, mask >> 2]);
      } else if (key === "=") {
        const left = at(tiles, x - 1, y) === "=", right = at(tiles, x + 1, y) === "=";
        ground.push([x, y, left ? (right ? 2 : 3) : (right ? 1 : 0), 4]);
      } else if (at(tiles, x, y + 1) === "#" && y > 0 && !busy.has(`${x},${y}`)) {
        const chance = (x * 7919 + y * 104729) % 17; // sempre igual, para não mudar cada vez que se cria
        if (chance < 6) decoration.push([x, y, [0, 0, 1, 2, 3, 0][chance], 5]);
      }
    } });
    return { ground, decoration };
  }

  // ---------- o que impede o jogo de se criar: [chave do texto, valores] ----------
  function problems(model) {
    const out = [];
    model.levels.forEach((l, i) => {
      const n = i + 1, count = type => l.objects.filter(o => o.type === type).length;
      if (count("player") !== 1) out.push(["one_player", { n }]);
      if (!count("exit")) out.push(["one_goal", { n }]);
      if (!l.tiles.some(r => /[#=]/.test(r))) out.push(["no_ground", { n }]);
      if (l.objects.some(o => o.type === "exit" && o.to > model.levels.length)) out.push(["bad_exit", { n }]);
    });
    for (const thing of [model.player, ...model.enemies]) {
      if (!thing.anims.idle?.frames.length) out.push(["no_idle", { name: thing.name }]);
      for (const m of thing.moves) if (!m.anim.frames.length) out.push(["no_frames", { name: `${thing.name}: ${m.name}` }]);
    }
    for (const p of model.particles) if (p.shape === "image" && !p.image) out.push(["no_frames", { name: p.name }]);
    for (const thing of [...model.props, ...model.traps, ...model.projectiles]) if (!thing.anim.frames.length) out.push(["no_frames", { name: thing.name }]);
    if (model.player.moves.length > 6) out.push(["many_moves", {}]);
    return out;
  }
  /** Junta o que faltar a um rascunho antigo. */
  function upgrade(old, language) {
    if (old?.version !== 2) return null;
    const fresh = create(language), fill = (a, b) => { for (const key in b) if (!(key in a)) a[key] = b[key]; else if (b[key] && typeof b[key] === "object" && !Array.isArray(b[key]) && a[key] && typeof a[key] === "object" && key !== "assets") fill(a[key], b[key]); return a; };
    const before = !("smooth" in old); // antes de haver bosses e pontos de controlo
    fill(old, fresh);
    if (!before) return old;
    for (const e of old.enemies) Object.assign(e, { boss: false, phases: 1, rage: 1.3 });
    for (const c of [old.player, ...old.enemies]) for (const m of c.moves) m.phase ??= 1;
    old.screens.hud.elements.push(bossBar());
    for (const e of old.screens.pause.elements) if (e.action === "retry") e.action = "restart";
    return old;
  }
  const asset = (model, id) => model.assets[id] ?? BUILTIN[id];
  return { TILE, BUILTIN, EVENTS, MOMENTS, LASTING, WORLDS, PARTS, create, upgrade, problems, cells, asset, slug, make: { anim, strip, impact, effect, move, environment, enemy, prop, trap, projectile, particle, sound, text, button } };
})();
