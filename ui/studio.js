"use strict";
// O editor de personagens, inimigos, projéteis, objetos e armadilhas: imagens, quadros e o que cada um faz.
const STATES = () => ({ idle: L("Parado", "Idle"), run: L("Andar", "Run"), jump: L("Saltar", "Jump"), fall: L("Cair", "Fall"), wall: L("Na parede", "On a wall"), hurt: L("Magoado", "Hurt"), win: L("Vencer", "Win"), die: L("Morrer", "Die") });
const HEROES = () => [["sprout", L("Rebento", "Sprout")], ["cat", L("Gato", "Cat")], ["robot", L("Robô", "Robot")]];

/** groups(): [{ title, kind, list, add?, fixed? }]. Cada aba tem um. */
function studio(root, groups) {
  const S = { id: null, kind: null, part: "general", frame: 0, playing: true, start: 0, drag: null };
  const side = el("div", { className: "side" }), canvas = el("canvas", { width: 320, height: 200, className: "stage" }), strip = el("div", { className: "strip" }), panel = el("div", { className: "panel" });
  root.append(side, el("div", { className: "center" }, canvas, strip), panel);

  const found = () => { for (const g of groups()) for (const thing of g.list()) if (g.kind === S.kind && thing.id === S.id) return [thing, g]; const g = groups()[0]; S.kind = g.kind; S.id = g.list()[0]?.id; S.part = "general"; return [g.list()[0], g]; };
  const character = () => S.kind === "player" || S.kind === "enemy";
  const move = thing => character() ? thing.moves.find(m => m.id === S.part) : null;
  /** A animação que se está a ver. */
  function animation(thing) {
    if (!thing || S.kind === "world") return null;
    if (character()) return move(thing)?.anim ?? thing.anims[S.part] ?? (S.part === "general" ? thing.anims.idle : null);
    return S.part === "off" ? thing.off : thing.anim;
  }
  const scale = thing => (thing.size ?? 1);

  // ---------- à esquerda ----------
  function drawSide() {
    const [thing] = found();
    side.replaceChildren(...groups().map(g => {
      const items = g.list();
      return el("section", {}, (groups().length > 1 || g.add) && el("div", { className: "heading" }, el("h2", {}, g.title), g.add && button("+", () => { const fresh = g.add(); S.kind = g.kind; S.id = fresh.id; S.part = "general"; touch(); refresh(); }, "small", { title: g.addLabel, "aria-label": g.addLabel })),
        (items.length > 1 || groups().length > 1 || g.add) && picker(items.map(t => ({ id: t.id, name: t.name, draw: g.kind === "world" ? c => { c.drawImage(Assets.image(t.sky), 60, 60, 32, 32, 0, 0, 32, 32); Scenery.tile(c, t, 2, 2, 0, 20); Scenery.tile(c, t, 2, 2, 16, 20); } : thumb((t.anims?.idle ?? t.anim)?.frames[0]) })),
          g.kind === S.kind ? S.id : null, id => { S.kind = g.kind; S.id = id; S.part = "general"; S.frame = 0; refresh(); }));
    }));
    if (!thing || !character()) return;
    const states = STATES(), shown = S.kind === "player" ? ["idle", "run", "jump", "fall", "wall", "hurt", "win"] : ["idle", "run", "hurt", "die"];
    const go = part => { S.part = part; S.frame = 0; S.playing = true; S.start = App.clock; refresh(); };
    side.append(el("section", {}, el("h2", {}, thing.name), picker([{ id: "general", name: L("Geral", "General") }], S.part, go)),
      el("section", {}, el("h2", {}, L("Animações", "Animations")), picker(shown.map(id => ({ id, name: states[id] + (thing.anims[id]?.frames.length ? "" : " —") })), S.part, go)),
      el("section", {}, el("div", { className: "heading" }, el("h2", {}, L("Movimentos", "Moves")), button("+", () => {
        const id = Model.slug(L("movimento", "move"), [...thing.moves.map(m => m.id), ...Object.keys(states)]);
        thing.moves.push(Model.make.move({ id, name: L("Movimento novo", "New move"), key: "UIOPNM"[thing.moves.length % 6], anim: { ...structuredClone(thing.anims.idle), loop: false, fps: 8 }, effects: thing.anims.idle.frames.map(() => Model.make.effect()) }));
        touch(); go(id);
      }, "small", { disabled: S.kind === "player" && thing.moves.length >= 6, title: L("Novo movimento", "New move"), "aria-label": L("Novo movimento", "New move") })),
      thing.moves.length ? picker(thing.moves.map(m => ({ id: m.id, name: m.name })), S.part, go) : el("p", { className: "hint" }, L("Sem ataques.", "No attacks."))));
  }

  const smoothField = () => Field.check(L("Imagens suaves, para desenhos que não são pixel art", "Smooth images, for art that isn't pixel art"), M(), "smooth", { hint: L("Vale para o jogo todo", "Applies to the whole game") });

  // ---------- quadros ----------
  function drawStrip() {
    const [thing] = found(), anim = animation(thing), m = move(thing);
    strip.hidden = !anim || (character() && S.part === "general");
    if (strip.hidden) return;
    const frames = anim.frames, effects = m?.effects;
    S.frame = Math.max(0, Math.min(S.frame, frames.length - 1));
    const change = fn => { fn(); touch(); drawStrip(); drawPanel(); drawSide(); };
    const insert = (at, list) => { frames.splice(at, 0, ...list); effects?.splice(at, 0, ...list.map(() => Model.make.effect())); S.frame = at; };
    const badge = e => e && [e.hits && "⚔", e.projectile && "➶", e.moves && "⇢", e.sound?.id && "♪"].filter(Boolean).join("");
    const shift = by => change(() => { const to = S.frame + by; for (const list of [frames, effects]) if (list) [list[S.frame], list[to]] = [list[to], list[S.frame]]; S.frame = to; });
    strip.replaceChildren(
      button(S.playing ? "❚❚" : "▶", () => { S.playing = !S.playing; S.start = App.clock - S.frame / anim.fps; drawStrip(); }, "small", { "aria-label": S.playing ? L("Parar a animação", "Pause the animation") : L("Ver a animação", "Play the animation") }),
      picker(frames.map((f, i) => ({ id: i, name: String(i + 1) + (badge(effects?.[i]) ? " " + badge(effects[i]) : ""), draw: thumb(f) })), S.playing ? null : S.frame, i => { S.frame = i; S.playing = false; drawStrip(); drawPanel(); }, "frames"),
      el("div", { className: "bar" }, button(L("Juntar imagens", "Add images"), async () => { const list = await askImages(); if (list.length) change(() => insert(frames.length ? S.frame + 1 : 0, list)); }),
        button(L("Trocar todas", "Replace all"), async () => { const list = await askImages(); if (list.length) change(() => { frames.splice(0, frames.length, ...list); if (effects) { while (effects.length < list.length) effects.push(Model.make.effect()); effects.length = list.length; } S.frame = 0; }); }, "", { disabled: !frames.length }),
        !S.playing && frames.length > 0 && [button(L("Trocar este", "Replace this"), async () => { const [first] = await askImages(); if (first) change(() => { frames[S.frame] = first; }); }), button(L("Duplicar", "Duplicate"), () => change(() => { insert(S.frame + 1, [{ ...frames[S.frame - 0] }]); if (effects) effects[S.frame] = structuredClone(effects[S.frame - 1]); })),
          button("←", () => shift(-1), "small", { disabled: S.frame === 0, "aria-label": L("Mover para trás", "Move back") }), button("→", () => shift(1), "small", { disabled: S.frame >= frames.length - 1, "aria-label": L("Mover para a frente", "Move forward") }), button(L("Tirar", "Remove"), () => change(() => { frames.splice(S.frame, 1); effects?.splice(S.frame, 1); }))]));
  }

  // ---------- à direita ----------
  function drawPanel() {
    const [thing, g] = found();
    if (!thing) return void panel.replaceChildren();
    const anim = animation(thing), m = move(thing), again = () => { drawPanel(); drawStrip(); }, renamed = { after: () => { drawSide(); } };
    const remove = !g.fixed && button(L("Apagar", "Delete"), event => { if (!event.target.dataset.sure) { event.target.dataset.sure = 1; event.target.textContent = L("Apagar mesmo?", "Really delete?"); return; } g.remove(thing); S.id = null; touch(); refresh(); }, "danger", { disabled: g.list().length < 2 && g.kind !== "prop" && g.kind !== "trap" });
    const speedOf = () => anim && Field.range(L("Quadros por segundo", "Frames per second"), anim, "fps", { min: 1, max: 30, step: 0.5 });
    const parts = [];
    if (character() && S.part !== "general") {
      if (!m && !anim) {
        parts.push(el("p", { className: "hint" }, L("Esta animação não existe. Enquanto não a fizeres, aparece a mais parecida.", "This animation doesn't exist. Until you make it, the closest one is shown.")), button(L("Criar esta animação", "Create this animation"), () => { thing.anims[S.part] = Model.make.anim([], 8); touch(); refresh(); }, "main"));
      } else if (!m) parts.push(speedOf(), S.part !== "idle" && button(L("Apagar esta animação", "Delete this animation"), () => { delete thing.anims[S.part]; touch(); refresh(); }, "danger"));
      else {
        parts.push(Field.text(L("Nome", "Name"), m, "name", renamed), S.kind === "player" ? Field.select(L("Tecla", "Key"), m, "key", KEYS) : Field.number(L("Começa a quantos quadrados do boneco", "Starts how many tiles from the player"), m, "range", { min: 0.5, max: 40, step: 0.5 }), thing.boss && thing.phases > 1 && Field.number(L("Só a partir da fase", "Only from phase"), m, "phase", { min: 1, max: thing.phases }),
          pair(Field.select(L("Onde", "Where"), m, "where", [[0, L("Em todo o lado", "Anywhere")], [1, L("Só no chão", "Ground only")], [2, L("Só no ar", "Air only")]]), Field.number(L("Espera entre usos (s)", "Cooldown (s)"), m, "cooldown", { min: 0, max: 60, step: 0.1 })), speedOf(),
          S.kind === "player" && Field.check(L("Pode andar e saltar enquanto o faz", "Can walk and jump while doing it"), m, "canMove"));
        const e = m.effects[S.frame];
        parts.push(el("h2", {}, S.playing || !e ? L("O que faz cada quadro", "What each frame does") : L("Quadro {n}", "Frame {n}", { n: S.frame + 1 })));
        if (S.playing || !e) parts.push(el("p", { className: "hint" }, L("Escolhe um quadro em baixo, para dizer se nele o boneco anda, bate, dispara ou faz barulho.", "Choose a frame below to say whether it moves, hits, shoots or makes a sound.")));
        else parts.push(
          group(Field.check(L("Anda sozinho", "Moves by itself"), e, "moves", { after: again }), e.moves && pair(Field.number(L("Para a frente", "Forward"), e, "vx", { min: -2000, max: 2000, step: 10, hint: L("Pontos por segundo. Um quadrado tem 16", "Points per second. A tile is 16") }), Field.number(L("Para cima", "Up"), { get up() { return -e.vy; }, set up(v) { e.vy = -v; } }, "up", { min: -2000, max: 2000, step: 10 }))),
          group(Field.check(L("Bate em quem está perto", "Hits whoever is close"), e, "hits", { after: again }), e.hits && [el("p", { className: "hint" }, L("Arrasta o retângulo vermelho para onde o golpe acerta.", "Drag the red rectangle to where the attack hits.")), impactFields(e)]),
          group(Field.select(L("Dispara", "Shoots"), e, "projectile", [["", L("Nada", "Nothing")], ...M().projectiles.map(p => [p.id, p.name])], { after: again }), e.projectile && el("p", { className: "hint" }, L("Arrasta o círculo azul para onde sai. O que o projétil faz está na aba Projéteis.", "Drag the blue circle to where it comes out. What it does is in the Projectiles tab."))),
          group(Field.sound(L("Som", "Sound"), e, "sound")));
        parts.push(button(L("Apagar este movimento", "Delete this move"), () => { thing.moves.splice(thing.moves.indexOf(m), 1); S.part = "general"; touch(); refresh(); }, "danger"));
      }
      return void panel.replaceChildren(el("h2", {}, m ? m.name : STATES()[S.part]), ...parts.filter(Boolean));
    }

    if (S.kind !== "player" && !g.fixed) parts.push(Field.text(L("Nome", "Name"), thing, "name", { ...renamed, done: () => { S.id = g.rename(thing); touch(); drawSide(); } }));
    if (thing.size !== undefined) parts.push(Field.range(L("Tamanho do desenho", "Drawing size"), thing, "size", { min: 0.25, max: 6, step: 0.25 }));
    if (S.kind === "player") parts.push(
      el("div", {}, el("h2", {}, L("Desenho", "Look")), picker(HEROES().map(([id, name]) => ({ id, name, draw: thumb({ image: "player", i: 0, n: 17 }) })).map(h => ({ ...h, draw: c => { const img = Assets.image(Assets.hero(h.id)); if (Assets.ready(img)) c.drawImage(img, 8, 8, 16, 16, 0, 0, 32, 32); } })), M().hero, id => { M().hero = id; Assets.use(M()); touch(); refresh(); }, "cards"),
        smoothField(), el("p", { className: "hint" }, L("Para usares desenhos teus, escolhe cada animação à esquerda e troca as imagens.", "To use your own drawings, choose each animation on the left and replace its images."))),
      group(L("Corpo", "Body"), pair(Field.number(L("Corações", "Hearts"), thing, "health", { min: 1, max: 20 }), Field.number(L("Velocidade", "Speed"), thing, "speed", { min: 0, max: 40, step: 0.5, hint: L("Quadrados por segundo", "Tiles per second") })), Field.number(L("Segundos protegido depois de levar dano", "Seconds safe after being hurt"), thing, "safeTime", { min: 0, max: 10, step: 0.1 })),
      group(L("Saltos", "Jumps"), Field.range(L("Altura do salto, em quadrados", "Jump height, in tiles"), thing, "jump", { min: 1, max: 12, step: 0.25 }), Field.range(L("Segundos até ao ponto mais alto", "Seconds to the highest point"), thing, "jumpTime", { min: 0.15, max: 1, step: 0.01 }),
        Field.number(L("Saltos extra no ar (1 é salto duplo)", "Extra jumps in the air (1 is a double jump)"), thing, "extraJumps", { min: 0, max: 10 }), Field.check(L("Saltar nas paredes", "Wall jump"), thing, "wallJump", { after: again }), thing.wallJump && Field.range(L("Velocidade a escorregar na parede", "Wall sliding speed"), thing, "wallSlide", { min: 0, max: 12, step: 0.5 })));
    if (S.kind === "enemy") parts.push(
      group(L("O que faz", "Behaviour"), Field.select(L("Comportamento", "Behaviour"), thing, "behaviour", [[0, L("Anda no chão", "Walks on the ground")], [1, L("Voa", "Flies")], [2, L("Fica parado", "Stays still")], [3, L("Persegue o boneco", "Chases the player")]], { after: again }),
        pair(Field.number(L("Vida", "Health"), thing, "health", { min: 1, max: 99 }), Field.number(L("Velocidade", "Speed"), thing, "speed", { min: 0, max: 40, step: 0.25 })),
        thing.behaviour > 1 && Field.number(L("Vê o boneco a quantos quadrados", "Sees the player from how many tiles"), thing, "sight", { min: 1, max: 60 }), thing.behaviour === 1 && Field.number(L("Quanto sobe e desce", "How much it bobs"), thing, "wave", { min: 0, max: 100 }),
        Field.check(L("Leva dano se lhe saltarem em cima", "Takes damage when jumped on"), thing, "stompable"), el("p", { className: "hint" }, L("Por onde anda define-se em cada nível, na aba Níveis.", "Where it travels is set in each level, in the Levels tab."))),
      group(Field.check(L("É um boss", "It's a boss"), thing, "boss", { after: again }), thing.boss && [el("p", { className: "hint" }, L("Tem barra de vida, ninguém o empurra nem atordoa, e a saída do nível só abre quando ele morre.", "It has a health bar, can't be pushed or stunned, and the level's exit only opens when it dies.")),
        pair(Field.number(L("Fases", "Phases"), thing, "phases", { min: 1, max: 9, hint: L("A vida divide-se por elas", "Its health is split between them") }), Field.number(L("Mais rápido em cada fase", "Faster each phase"), thing, "rage", { min: 1, max: 3, step: 0.05, hint: L("1 é igual, 2 é o dobro", "1 is the same, 2 is twice as fast") }))]),
      group(Field.check(L("Magoa quem lhe toca", "Hurts whoever touches it"), { get on() { return Boolean(thing.contact); }, set on(v) { thing.contact = v ? Model.make.impact() : null; } }, "on", { after: again }), thing.contact && impactFields(thing.contact)),
      group(L("Sons", "Sounds"), Field.sound(L("Magoado", "Hurt"), thing, "hurtSound"), Field.sound(L("Morrer", "Die"), thing, "dieSound")));
    if (S.kind === "projectile") parts.push(speedOf(),
      group(L("Voo", "Flight"), pair(Field.number(L("Velocidade", "Speed"), thing, "speed", { min: 0, max: 80, step: 0.5 }), Field.number(L("Dura (s)", "Lasts (s)"), thing, "lifetime", { min: 0.1, max: 30, step: 0.1 })), pair(Field.number(L("Ângulo para cima", "Upward angle"), thing, "angle", { min: -90, max: 90, step: 5 }), Field.number(L("Peso", "Weight"), thing, "gravity", { min: 0, max: 5, step: 0.1, hint: L("0 vai a direito", "0 goes straight") })),
        pair(Field.number(L("Ressaltos", "Bounces"), thing, "bounces", { min: 0, max: 50 }), Field.number(L("Voltas por segundo", "Spins per second"), thing, "spin", { min: -20, max: 20, step: 0.5 })), Field.check(L("Atravessa quem atinge", "Goes through whoever it hits"), thing, "pierces")), group(L("Quando acerta", "When it hits"), impactFields(thing.impact)));
    if (S.kind === "prop") parts.push(speedOf(), group(L("No jogo", "In the game"), Field.select(L("Dá para bater ou subir?", "Can you bump into it or stand on it?"), thing, "solid", [[0, L("Não, é só enfeite", "No, just decoration")], [1, L("Sim, é sólido", "Yes, it is solid")], [2, L("Só por cima, como uma prancha", "Only from above, like a plank")]], { after: again }), !thing.solid && Field.check(L("À frente do boneco", "In front of the character"), thing, "front")),
      group(Field.check(L("Mexe-se", "Moves"), thing, "moves", { after: again }), thing.moves && [pair(Field.number(L("Velocidade", "Speed"), thing, "speed", { min: 0.1, max: 40, step: 0.5 }), Field.number(L("Para nas pontas (s)", "Stops at the ends (s)"), thing, "pause", { min: 0, max: 30, step: 0.1 })), Field.check(L("Vira-se para onde vai", "Turns to where it goes"), thing, "turns"), el("p", { className: "hint" }, L("O percurso define-se em cada nível.", "The path is set in each level."))]));
    if (S.kind === "trap") parts.push(el("div", { className: "tabs2" }, picker([{ id: "general", name: L("Ligada", "On") }, { id: "off", name: L("Desligada ou fechada", "Off or closed") }], S.part, id => { S.part = id; S.frame = 0; refresh(); }, "chips")), S.part === "off" && !thing.off.frames.length ? el("p", { className: "hint" }, L("Sem imagens próprias, fica igual a quando está ligada.", "Without its own images, it looks the same as when it is on.")) : speedOf(),
      group(L("O que faz", "What it does"), impactFields(thing.impact), Field.check(L("Também apanha inimigos", "Also catches enemies"), thing, "hitsEnemies"), Field.sound(L("Som", "Sound"), thing, "sound")),
      group(L("Quando", "When"), pair(Field.number(L("Ligada (s)", "On (s)"), thing, "timeOn", { min: 0, max: 60, step: 0.1, hint: L("0 é sempre ligada", "0 is always on") }), Field.number(L("Desligada (s)", "Off (s)"), thing, "timeOff", { min: 0.1, max: 60, step: 0.1 })), Field.check(L("Fecha quando apanha alguém", "Closes when it catches someone"), thing, "closes", { after: again }), thing.closes && Field.number(L("Abre outra vez ao fim de (s)", "Opens again after (s)"), thing, "reopens", { min: 0.1, max: 600, step: 0.5 })),
      group(Field.check(L("Mexe-se", "Moves"), thing, "moves", { after: again }), thing.moves && Field.number(L("Velocidade", "Speed"), thing, "speed", { min: 0.1, max: 40, step: 0.5 })));
    if (S.kind === "coin" || S.kind === "exit") parts.push(speedOf());
    if (S.kind === "exit") parts.push(el("p", { className: "hint" }, L("Num nível com um boss, só abre quando ele morre.", "In a level with a boss, it only opens when the boss dies.")));
    if (S.kind === "checkpoint") parts.push(el("p", { className: "hint" }, L("Quem lhe toca volta aqui quando perde, e o jogo fica guardado.", "Whoever touches it comes back here after losing, and the game is saved.")), el("div", { className: "tabs2" }, picker([{ id: "general", name: L("Aceso", "Lit") }, { id: "off", name: L("Apagado", "Unlit") }], S.part, id => { S.part = id; S.frame = 0; refresh(); }, "chips")), speedOf());
    if (S.kind === "world") parts.push(smoothField(), el("p", { className: "hint" }, L("O céu tem 320 por 180. Os montes repetem-se para o lado. Os azulejos têm 64 por 96: descarrega os de um jogo criado para veres a ordem.", "The sky is 320 by 180. The hills repeat sideways. The tiles are 64 by 96: see a created game for the layout.")),
      ...[["sky", L("Céu", "Sky")], ["far", L("Montes ao longe", "Far hills")], ["near", L("Montes ao perto", "Near hills")], ["tiles", L("Azulejos", "Tiles")]].map(([key, label]) => el("div", { className: "row" }, el("span", {}, label), button(L("Trocar imagem", "Replace image"), async () => {
        const [file] = await pickFiles("image"), id = file && await addFile(file, "image", () => {});
        if (!id) return;
        const a = M().assets[id];
        if (key === "tiles" && (a.w !== 64 || a.h !== 96)) return notice(L("Os azulejos têm de ter 64 por 96 pontos.", "The tiles must be 64 by 96 pixels."));
        thing[key] = id; touch(); drawSide();
      }))));
    if (thing.body) parts.push(group(L("Zona que toca nas coisas", "Collision area"), el("p", { className: "hint" }, L("É o retângulo branco. Não muda com o tamanho do desenho.", "The white rectangle. It doesn't change with the drawing size.")), pair(Field.number(L("Largura", "Width"), thing.body, "w", { min: 2, max: 400 }), Field.number(L("Altura", "Height"), thing.body, "h", { min: 2, max: 400 })),
      character() && Field.check(L("As imagens estão viradas para a esquerda", "The images face left"), thing, "facesLeft")));
    if (g.add) parts.push(el("div", { className: "bar" }, button(L("Duplicar", "Duplicate"), () => { const copy = structuredClone(thing); copy.id = Model.slug(thing.id, g.list().map(t => t.id)); copy.name = `${thing.name} 2`; g.insert(copy); S.id = copy.id; touch(); refresh(); }), remove));
    panel.replaceChildren(el("h2", {}, thing.name), ...parts.filter(Boolean));
  }

  // ---------- ao meio: o desenho, com as zonas que se arrastam ----------
  let zoom = 4;
  const origin = () => [canvas.width / 2, Math.round(canvas.height * 0.72)];
  function draw() {
    const [thing] = found(), g = canvas.getContext("2d");
    canvas.width = canvas.clientWidth; canvas.height = canvas.clientHeight;
    g.imageSmoothingEnabled = M().smooth;
    redrawThumbs(side); redrawThumbs(strip); redrawThumbs(panel);
    if (!thing) return;
    if (S.kind === "world") {
      const k = Math.max(1, Math.round(canvas.height / 180)); g.scale(k, k);
      const w = canvas.width / k, h = canvas.height / k;
      Scenery.background(g, thing, 0, 0, w, h, App.clock * 30);
      for (let x = 0; x < w; x += 16) { Scenery.tile(g, thing, 2, 2, x, h - 32); Scenery.tile(g, thing, 3, 3, x, h - 16); }
      return;
    }
    const anim = animation(thing), m = move(thing), size = scale(thing), frames = anim?.frames ?? [];
    const [fw, fh] = Assets.size(frames[0]), tall = Math.max(fh * size, 24), wide = Math.max(fw * size, 40);
    zoom = Math.max(0.25, Math.min(10, canvas.height * 0.55 / tall, canvas.width * 0.7 / wide)); if (zoom > 1) zoom = Math.floor(zoom);
    const [ox, oy] = origin(), centered = S.kind === "projectile";
    g.fillStyle = "#a9e0d4"; g.fillRect(0, 0, canvas.width, canvas.height);
    { // o mundo do primeiro nível, com o chão à altura dos pés
      const world = Scenery.world(M().levels[0].world), k = Math.max(1, Math.round(canvas.height / 220)), w = canvas.width / k, floor = Math.round(oy / k);
      g.save(); g.scale(k, k); g.translate(0, oy / k - floor);
      Scenery.background(g, world, 0, floor + 12 - 180, Math.max(w, 320), 180, 0);
      const sky = Assets.image(world.sky); if (floor > 168 && Assets.ready(sky)) g.drawImage(sky, 0, 0, sky.naturalWidth, 1, 0, 0, w, floor - 167);
      if (!centered) for (let x = 0; x < w; x += 16) for (let y = floor; y < canvas.height / k; y += 16) y === floor ? Scenery.tile(g, world, 2, 2, x, y) : Scenery.tile(g, world, 3, 3, x, y);
      g.restore();
    }
    if (!frames.length) return;
    const index = S.playing ? Math.floor((App.clock - S.start) * anim.fps) % frames.length : S.frame;
    const y = centered ? oy - canvas.height * 0.22 : oy;
    Assets.draw(g, frames[index], ox, y, { scale: zoom * size, center: centered, flip: character() && thing.facesLeft });
    const rect = (x, top, w, h, color, fill) => { g.fillStyle = fill; g.strokeStyle = color; g.lineWidth = 2; g.fillRect(ox + x * zoom, y + top * zoom, w * zoom, h * zoom); g.strokeRect(ox + x * zoom, y + top * zoom, w * zoom, h * zoom); };
    if (thing.body && !m) { const top = centered ? -thing.body.h / 2 : S.kind === "prop" ? -Assets.size(thing.anim.frames[0])[1] * size : S.kind === "trap" && thing.moves ? -Assets.size(thing.anim.frames[0])[1] * size / 2 - thing.body.h / 2 : -thing.body.h; if (S.kind !== "prop" || thing.solid) rect(-thing.body.w / 2, top, thing.body.w, thing.body.h, "#fff", "rgba(255,255,255,.18)"); }
    const e = m?.effects[index];
    if (e?.hits) { rect(e.x * size, e.y * size, e.w * size, e.h * size, "#e4485a", "rgba(228,72,90,.3)"); if (!S.playing) { g.fillStyle = "#e4485a"; g.fillRect(ox + (e.x + e.w) * size * zoom - 6, y + (e.y + e.h) * size * zoom - 6, 12, 12); } }
    if (e?.projectile) { const p = M().projectiles.find(x => x.id === e.projectile); if (p) Assets.draw(g, p.anim.frames[0], ox + e.px * size * zoom, y + e.py * size * zoom, { scale: zoom * p.size, center: true }); g.strokeStyle = "#2f62c4"; g.lineWidth = 3; g.beginPath(); g.arc(ox + e.px * size * zoom, y + e.py * size * zoom, 12, 0, 7); g.stroke(); }
    if (e?.moves) { const x2 = ox + e.vx * zoom * 0.08, y2 = y - 8 * zoom + e.vy * zoom * 0.08; g.strokeStyle = g.fillStyle = "#2b2238"; g.lineWidth = 3; g.beginPath(); g.moveTo(ox, y - 8 * zoom); g.lineTo(x2, y2); g.stroke(); g.beginPath(); g.arc(x2, y2, 5, 0, 7); g.fill(); }
  }
  canvas.addEventListener("pointerdown", event => {
    const [thing] = found(), e = !S.playing && move(thing)?.effects[S.frame];
    if (!e) return;
    const k = zoom * scale(thing), [ox, oy] = origin(), [mx, my] = mouse(event, canvas), x = (mx - ox) / k, y = (my - oy) / k, near = 14 / k;
    if (e.projectile && Math.hypot(x - e.px, y - e.py) < near) S.drag = (nx, ny) => { e.px = Math.round(nx); e.py = Math.round(ny); };
    else if (e.hits && Math.abs(x - e.x - e.w) < near && Math.abs(y - e.y - e.h) < near) S.drag = (nx, ny) => { e.w = Math.max(2, Math.round(nx - e.x)); e.h = Math.max(2, Math.round(ny - e.y)); };
    else if (e.hits && x > e.x && y > e.y && x < e.x + e.w && y < e.y + e.h) { const dx = x - e.x, dy = y - e.y; S.drag = (nx, ny) => { e.x = Math.round(nx - dx); e.y = Math.round(ny - dy); }; } else return;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", event => { if (!S.drag) return; const [thing] = found(), k = zoom * scale(thing), [ox, oy] = origin(), [mx, my] = mouse(event, canvas); S.drag((mx - ox) / k, (my - oy) / k); touch(); });
  for (const type of ["pointerup", "pointercancel"]) canvas.addEventListener(type, () => { if (S.drag) { S.drag = null; drawPanel(); } });

  function refresh() { const [thing] = found(); if (character() && S.part !== "general" && !STATES()[S.part] && !move(thing)) S.part = "general"; if (!character() && !["trap", "checkpoint"].includes(S.kind)) S.part = "general"; drawSide(); drawStrip(); drawPanel(); }
  return { refresh, draw, state: S };
}
