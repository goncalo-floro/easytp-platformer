"use strict";
// Transforma o jogo (model.js) em cenas e recursos do Godot, iguais aos que se fazem no editor.
globalThis.Godot = (() => {
  const str = value => JSON.stringify(String(value));
  const vec = (x, y) => `Vector2(${x}, ${y})`;
  const color = (hex, alpha = 1) => `Color(${[1, 3, 5].map(i => +(parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(4)).join(", ")}, ${alpha})`;
  const props = values => Object.entries(values).filter(([, v]) => v !== undefined && v !== null).map(([key, v]) => `${key} = ${v}\n`).join("");
  const name = text => String(text).normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^A-Za-z0-9]+/).filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).join("") || "Node";

  /** Um ficheiro .tscn ou .tres a ser escrito. */
  class File {
    constructor() { this.outside = new Map(); this.inside = []; this.nodes = []; this.taken = {}; }
    ext(type, path) {
      const key = type + path;
      if (!this.outside.has(key)) this.outside.set(key, { type, path, id: `${this.outside.size + 1}_${path.split("/").pop().replace(/\W/g, "_").slice(0, 24)}` });
      return `ExtResource("${this.outside.get(key).id}")`;
    }
    script(path) { return this.ext("Script", `src/${path}`); }
    sub(type, values) {
      const id = `${type}_${this.inside.length + 1}`;
      this.inside.push(`[sub_resource type="${type}" id="${id}"]\n${props(values)}`);
      return `SubResource("${id}")`;
    }
    node(wanted, type, parent, values = {}, { instance, groups } = {}) {
      const place = parent ?? "", count = this.taken[`${place}/${wanted}`] = (this.taken[`${place}/${wanted}`] ?? 0) + 1, own = count > 1 ? wanted + count : wanted;
      this.nodes.push(`[node name="${own}"${instance ? "" : ` type="${type}"`}${parent === undefined ? "" : ` parent="${parent}"`}${groups ? ` groups=[${groups.map(str)}]` : ""}${instance ? ` instance=${instance}` : ""}]\n${props(values)}`);
      return own;
    }
    toString(resource, values) {
      const steps = this.outside.size + this.inside.length + 1;
      const head = resource ? `[gd_resource type="${resource}"${resource === "Resource" ? ` script_class="${values.class}"` : ""} load_steps=${steps} format=3]\n` : `[gd_scene load_steps=${steps} format=3]\n`;
      const list = [...this.outside.values()].map(({ type, path, id }) => `[ext_resource type="${type}" path="res://${path}" id="${id}"]\n`).join("");
      const body = resource ? [`[resource]\n${props({ ...values, class: undefined })}`] : this.nodes;
      return [head, ...(list ? [list] : []), ...this.inside, ...body].join("\n");
    }
  }

  /** preview: true escreve para correr dentro da interface, onde as imagens e os sons da pessoa vão como recursos .tres. */
  function build(model, { preview = false, wrap = (_, value) => value, three } = {}) {
    const files = {};
    const asset = id => Model.asset(model, id);
    const raw = a => preview && (!a.builtin || (a.id === "player" && model.hero !== "sprout"));
    const image = (f, id) => { const a = asset(id); return a ? f.ext("Texture2D", raw(a) ? a.path + ".tres" : a.path) : "null"; };
    const stream = (f, s) => { const a = s?.id && asset(s.id); return a ? f.ext("AudioStream", raw(a) ? a.path + ".tres" : a.path) : undefined; };
    const texture = (f, frame) => {
      const a = asset(frame.image);
      if (!a) return "null";
      if (frame.n === 1) return image(f, frame.image);
      const key = `${frame.image}/${frame.i}/${frame.n}`, width = Math.floor(a.w / frame.n);
      f.atlas ??= {};
      return f.atlas[key] ??= f.sub("AtlasTexture", { atlas: image(f, frame.image), region: `Rect2(${frame.i * width}, 0, ${width}, ${a.h})`, filter_clip: model.smooth || undefined });
    };
    /** Animações num SpriteFrames, que se abre no editor de animações do Godot. */
    const spriteFrames = (path, anims) => {
      const f = new File();
      const list = Object.entries(anims).filter(([, a]) => a?.frames.length).map(([key, a]) =>
        `{\n"frames": [${a.frames.map(frame => `{\n"duration": 1.0,\n"texture": ${texture(f, frame)}\n}`).join(", ")}],\n"loop": ${Boolean(a.loop)},\n"name": &${str(key)},\n"speed": ${Number(a.fps).toFixed(2)}\n}`);
      files[path] = f.toString("SpriteFrames", { animations: `[${list.join(", ")}]` });
      return path;
    };
    const size = anim => { const a = asset(anim.frames[0]?.image); return a ? [Math.floor(a.w / anim.frames[0].n), a.h] : [16, 16]; };
    const impact = v => ({ damage: v.damage, knockback: vec(v.kx, v.ky), stun: v.stun, root: v.root, slow: v.slow, slow_speed: v.slowSpeed });
    const impactOf = (f, v) => f.sub("Resource", { script: f.script("core/impact.gd"), ...impact(v) });
    const settings = (f, e) => f.sub("Resource", { script: f.script("core/level_settings.gd"), gravity: e.gravity, acceleration: e.acceleration, friction: e.friction, air_control: e.airControl, max_fall: e.maxFall, speed: e.speed, jump: e.jump, wind: vec(e.windX, e.windY) });
    const puff = (f, id) => model.particles.some(p => p.id === id) ? f.ext("PackedScene", `src/effects/${id}.tscn`) : undefined;
    const idle = e => !e.hits && !e.projectile && !e.moves && !e.sound?.id && !puff(new File(), e.particles);
    const moves = (f, thing, isPlayer) => {
      const list = thing.moves.map((m, i) => {
        const effects = m.effects.slice(0, m.anim.frames.length).map((e, frame) => idle(e) ? "" : f.sub("Resource", {
          script: f.script("core/frame_effect.gd"), frame, hits: e.hits, hitbox: `Rect2(${e.x}, ${e.y}, ${e.w}, ${e.h})`, projectile: e.projectile ? f.ext("PackedScene", `src/projectiles/${e.projectile}.tscn`) : undefined, projectile_position: vec(e.px, e.py),
          moves: e.moves, velocity: vec(e.vx, e.vy), particles: puff(f, e.particles), sound: stream(f, e.sound), volume: e.sound?.volume ?? 1, ...impact(e) })).filter(Boolean);
        return f.sub("Resource", { script: f.script("core/move.gd"), resource_name: str(m.name), animation: `&${str(m.id)}`, phase: isPlayer || m.phase < 2 ? undefined : m.phase, action: isPlayer ? `&"action_${i + 1}"` : undefined, where: m.where, cooldown: m.cooldown, can_move: m.canMove, attack_range: m.range,
          effects: effects.length ? `Array[${f.script("core/frame_effect.gd")}]([${effects.join(", ")}])` : undefined });
      });
      return list.length ? `Array[${f.script("core/move.gd")}]([${list.join(", ")}])` : undefined;
    };
    const anims = thing => ({ ...thing.anims, ...Object.fromEntries(thing.moves.map(m => [m.id, { ...m.anim, loop: false }])) });
    const sprite = (f, frames, values = {}) => f.node("Sprite", "AnimatedSprite2D", ".", { sprite_frames: f.ext("SpriteFrames", frames), animation: '&"idle"', ...values });
    const box = (f, w, h, x, y, parent = ".", extra = {}) => f.node("Shape", "CollisionShape2D", parent, { position: vec(x, y), shape: f.sub("RectangleShape2D", { size: vec(w, h) }), ...extra });

    if (three) return three({ files, image, stream, texture, screens, controls });
    // ---------- boneco ----------
    {
      const p = model.player, f = new File(), frames = spriteFrames("src/characters/player/player_frames.tres", anims(p));
      f.node("Player", "CharacterBody2D", undefined, { z_index: 2, collision_layer: 2, script: f.script("characters/player/player.gd"), jump_height: wrap("jump", p.jump), jump_time: p.jumpTime, extra_jumps: wrap("double-jump", p.extraJumps), wall_jump: wrap("wall-jump", p.wallJump),
        wall_slide_speed: p.wallSlide, safe_time: p.safeTime, max_health: wrap("lives", p.health), speed: wrap("speed", p.speed), size: p.size, faces_left: p.facesLeft, moves: moves(f, p, true) }, { groups: ["player"] });
      sprite(f, frames);
      box(f, p.body.w, p.body.h, 0, -p.body.h / 2);
      for (const [side, x] of [["Left", -1], ["Right", 1]]) f.node(`Ground${side}`, "RayCast2D", ".", { position: vec(x * (p.body.w / 2 + 2.5), -2), target_position: vec(0, 6) });
      f.node("Camera", "Camera2D", ".", { position: vec(0, -24), position_smoothing_enabled: true, position_smoothing_speed: 6 });
      files["src/characters/player/player.tscn"] = f.toString();
    }
    // ---------- inimigos ----------
    for (const e of model.enemies) {
      const folder = `src/characters/enemies/${e.id}`, f = new File(), frames = spriteFrames(`${folder}/${e.id}_frames.tres`, anims(e));
      f.node(name(e.id), "CharacterBody2D", undefined, { z_index: 1, collision_layer: 4, script: f.script("characters/enemies/enemy.gd"), behaviour: e.behaviour, sight: e.sight, wave: e.wave, can_be_stomped: e.stompable, contact: e.contact ? impactOf(f, e.contact) : undefined,
        hurt_sound: stream(f, e.hurtSound), die_sound: stream(f, e.dieSound), max_health: e.health, speed: e.speed, size: e.size, faces_left: e.facesLeft, moves: moves(f, e, false), targets: '"player"', target_layer: 2, ...(e.boss && { boss: true, title: str(e.name), phases: e.phases, rage: e.rage }) }, { groups: ["enemies"] });
      sprite(f, frames);
      box(f, e.body.w, e.body.h, 0, -e.body.h / 2);
      f.node("Hitbox", "Area2D", ".", { collision_layer: 0, collision_mask: 2 });
      box(f, e.body.w, e.body.h, 0, -e.body.h / 2, "Hitbox");
      f.node("Edge", "RayCast2D", ".", { position: vec(e.body.w / 2 + 1, -2), target_position: vec(0, 8) });
      files[`${folder}/${e.id}.tscn`] = f.toString();
    }
    // ---------- projéteis, objetos, armadilhas, moeda e saída ----------
    for (const p of model.projectiles) {
      const f = new File(), frames = spriteFrames(`src/projectiles/${p.id}_frames.tres`, { idle: p.anim });
      f.node(name(p.id), "Area2D", undefined, { z_index: 3, collision_layer: 0, script: f.script("projectiles/projectile.gd"), speed: p.speed, angle: p.angle, gravity_scale: p.gravity, lifetime: p.lifetime, pierces: p.pierces, bounces: p.bounces, spin: p.spin, size: p.size, impact: impactOf(f, p.impact), trail: puff(f, p.trail) });
      sprite(f, frames);
      box(f, p.body.w, p.body.h, 0, 0);
      files[`src/projectiles/${p.id}.tscn`] = f.toString();
    }
    const grounded = (f, frames, thing) => sprite(f, frames, { position: vec(0, -size(thing.anim)[1] / 2 * thing.size), scale: vec(thing.size, thing.size) }); // os pés a meio em baixo
    for (const p of model.props) {
      const f = new File(), frames = spriteFrames(`src/world/props/${p.id}_frames.tres`, { idle: { ...p.anim, loop: true } });
      f.node(name(p.id), "AnimatableBody2D", undefined, { z_index: p.front ? 4 : p.solid ? 0 : -1, collision_layer: p.solid ? 1 : 0, collision_mask: 0, sync_to_physics: false, script: f.script("world/prop.gd"), speed: p.speed, pause: p.pause, turns: p.turns });
      grounded(f, frames, p);
      const top = -size(p.anim)[1] * p.size; // a parte sólida começa em cima, para se poder andar lá
      box(f, p.body.w, p.body.h, 0, top + p.body.h / 2, ".", { disabled: p.solid ? undefined : true, one_way_collision: p.solid === 2 ? true : undefined });
      files[`src/world/props/${p.id}.tscn`] = f.toString();
    }
    for (const t of model.traps) {
      const f = new File(), frames = spriteFrames(`src/world/traps/${t.id}_frames.tres`, { idle: { ...t.anim, loop: true }, off: { ...t.off, loop: true } });
      f.node(name(t.id), "Area2D", undefined, { collision_layer: 8, collision_mask: 6, script: f.script("world/trap.gd"), impact: impactOf(f, t.impact), hits_enemies: t.hitsEnemies, speed: t.speed, time_on: t.timeOn, time_off: t.timeOff, closes: t.closes, reopens: t.reopens, sound: stream(f, t.sound) });
      grounded(f, frames, t);
      box(f, t.body.w, t.body.h, 0, t.moves ? -size(t.anim)[1] * t.size / 2 : -t.body.h / 2);
      files[`src/world/traps/${t.id}.tscn`] = f.toString();
    }
    for (const [id, thing, w, h] of [["coin", model.coin, 10, 11], ["exit", model.exit, 8, 30], ["checkpoint", model.checkpoint, 12, 28]]) {
      const f = new File(), frames = spriteFrames(`src/world/${id}_frames.tres`, { idle: { ...thing.anim, loop: true }, ...(thing.off && { off: { ...thing.off, loop: true } }) });
      f.node(name(id), "Area2D", undefined, { collision_layer: 8, collision_mask: 2, script: f.script(`world/${id}.gd`) });
      grounded(f, frames, thing);
      box(f, w, h, 0, id === "coin" ? -8 : -h / 2);
      files[`src/world/${id}.tscn`] = f.toString();
    }
    // ---------- partículas ----------
    {
      const gradient = (f, stops) => f.sub("Gradient", { offsets: `PackedFloat32Array(${stops.map(s => s[0]).join(", ")})`, colors: `PackedColorArray(${stops.map(s => s[1].replace(/^Color\(|\)$/g, "")).join(", ")})` });
      for (const p of model.particles) {
        const f = new File(), most = Math.max(p.size, p.sizeEnd, 0.01), turn = p.angle * Math.PI / 180, speed = p.speed * 16, round = n => +n.toFixed(3);
        const [w, h] = p.image ? size({ frames: [p.image] }) : [1, 1];
        const look = { square: () => [undefined, 1], line: () => [f.sub("GradientTexture2D", { gradient: gradient(f, [[0, color("#ffffff")], [1, color("#ffffff")]]), width: 1, height: 6 }), 1],
          circle: () => [f.sub("GradientTexture2D", { gradient: gradient(f, [[0, color("#ffffff")], [0.96, color("#ffffff")], [1, color("#ffffff", 0)]]), width: 16, height: 16, fill: 1, fill_from: vec(0.5, 0.5), fill_to: vec(1, 0.5) }), 16], image: () => p.image ? [texture(f, p.image), Math.max(w, h)] : [undefined, 1] }[p.shape]();
        f.node(name(p.id), "CPUParticles2D", undefined, { emitting: false, amount: Math.max(1, Math.round(p.amount)), texture: look[0], lifetime: p.life, one_shot: true, explosiveness: 1, randomness: undefined, emission_shape: p.area ? 3 : undefined, emission_rect_extents: p.area ? vec(p.area / 2, p.area / 2) : undefined, particle_flag_align_y: p.shape === "line" || undefined,
          direction: vec(round(Math.cos(turn)), round(-Math.sin(turn))), spread: p.spread / 2, gravity: vec(0, 700 * p.gravity), initial_velocity_min: speed / 2, initial_velocity_max: speed, angular_velocity_min: p.spin ? 360 * p.spin : undefined, angular_velocity_max: p.spin ? 360 * p.spin : undefined,
          scale_amount_min: round(most / look[1]), scale_amount_max: round(most / look[1]), scale_amount_curve: f.sub("Curve", { _data: `[Vector2(0, ${round(p.size / most)}), 0.0, ${((p.sizeEnd - p.size) / most).toFixed(3)}, 0, 1, Vector2(1, ${round(p.sizeEnd / most)}), ${((p.sizeEnd - p.size) / most).toFixed(3)}, 0.0, 1, 0]`, point_count: 2 }),
          color_ramp: gradient(f, [[0, color(p.shape === "image" ? "#ffffff" : p.color)], [1, color(p.shape === "image" ? "#ffffff" : p.colorEnd, p.fade ? 0 : 1)]]) });
        files[`src/effects/${p.id}.tscn`] = f.toString();
      }
      const f = new File(), events = Model.MOMENTS.map(e => [e, model.particles.filter(p => p.on.includes(e))]).filter(([, list]) => list.length);
      files["src/core/particles.tres"] = f.toString("Resource", { class: "ParticleBank", script: f.script("core/particle_bank.gd"), events: `{\n${events.map(([e, list]) => `${str(e)}: [${list.map(p => puff(f, p.id)).join(", ")}]`).join(",\n")}\n}` });
    }
    // ---------- mundos e níveis ----------
    for (const w of model.worlds) {
      const f = new File();
      image(f, w.tiles);
      files[`src/levels/${w.id}_tiles.tres`] = TILESET.replace(/res:\/\/TILES|TILES/, [...f.outside.values()][0]?.path.replace(/^/, "res://") ?? "");
    }
    const bytes = list => list.flatMap(([x, y, column, row]) => [x, y, 0, column, row, 0].flatMap(n => [n & 255, n >> 8 & 255]));
    const PATHS = { player: () => "src/characters/player/player.tscn", coin: () => "src/world/coin.tscn", exit: () => "src/world/exit.tscn", checkpoint: () => "src/world/checkpoint.tscn", enemy: r => `src/characters/enemies/${r}/${r}.tscn`, prop: r => `src/world/props/${r}.tscn`, trap: r => `src/world/traps/${r}.tscn` };
    const background = (f, w, parent = ".") => f.node("Background", "", parent, { sky: image(f, w.sky), far: image(f, w.far), near: image(f, w.near) }, { instance: f.ext("PackedScene", "src/world/background.tscn") });
    model.levels.forEach((l, index) => {
      const f = new File(), w = model.worlds.find(x => x.id === l.world) ?? model.worlds[0], { ground, decoration } = Model.cells(l);
      f.node(`Level${index + 1}`, "Node2D", undefined, { script: f.script("levels/level.gd"), title: str(l.title), size: `Vector2i(${l.tiles[0].length}, ${l.tiles.length})`, settings: settings(f, l.env), particles: puff(f, l.particles), music: stream(f, l.music), music_volume: l.music.volume });
      background(f, w);
      for (const [title, list, z] of [["Decoration", decoration, -2], ["Ground", ground, undefined]]) f.node(title, "TileMapLayer", ".", { z_index: z, tile_map_data: `PackedByteArray(${[0, 0, ...bytes(list)].join(", ")})`, tile_set: f.ext("TileSet", `src/levels/${w.id}_tiles.tres`) });
      for (const group of ["Zones", "Props", "Traps", "Coins", "Checkpoints", "Exits", "Enemies"]) f.node(group, "Node2D", ".");
      for (const z of l.zones) {
        const own = f.node(name(z.name || "Zone"), "Area2D", "Zones", { position: vec((z.x + z.w / 2) * 16, (z.y + z.h / 2) * 16), collision_layer: 0, collision_mask: 6, script: f.script("world/zone.gd"), settings: settings(f, z.env), particles: puff(f, z.particles) });
        box(f, z.w * 16, z.h * 16, 0, 0, `Zones/${own}`);
      }
      const GROUPS = { player: ".", coin: "Coins", exit: "Exits", checkpoint: "Checkpoints", enemy: "Enemies", prop: "Props", trap: "Traps" }, KNOWN = { enemy: model.enemies, prop: model.props, trap: model.traps };
      for (const type of ["prop", "trap", "coin", "checkpoint", "exit", "enemy", "player"]) for (const o of l.objects) {
        if (o.type !== type || (KNOWN[type] && !KNOWN[type].some(k => k.id === o.ref))) continue;
        const at = vec(o.x * 16 + 8, (o.y + 1) * 16), travels = o.dx || o.dy ? vec(o.dx * 16, o.dy * 16) : undefined;
        f.node(name(o.ref || type), "", GROUPS[type], { position: at, travel: KNOWN[type] ? travels : undefined, destination: type === "exit" && o.to >= 0 ? o.to : undefined, delay: type === "trap" && o.delay ? o.delay : undefined }, { instance: f.ext("PackedScene", PATHS[type](o.ref)) });
      }
      files[`src/levels/level_${index + 1}.tscn`] = f.toString();
    });

    // ---------- ecrãs ----------
    screens((f, id) => background(f, model.worlds.find(w => w.id === id) ?? model.worlds[0]));
    function screens(world) {
    {
      const f = new File(), s = model.style, pad = { content_margin_left: 6, content_margin_top: 2, content_margin_right: 6, content_margin_bottom: 2 };
      const edges = (n, bottom = n) => ({ border_width_left: n, border_width_top: n, border_width_right: n, border_width_bottom: bottom });
      const corners = Object.fromEntries(["top_left", "top_right", "bottom_right", "bottom_left"].map(c => [`corner_radius_${c}`, s.radius || undefined]));
      const flat = c => f.sub("StyleBoxFlat", { ...pad, bg_color: color(c), ...edges(s.borderWidth, s.borderWidth ? s.borderWidth + 1 : 0), border_color: color(s.border), ...corners });
      const normal = flat(s.button), chosen = flat(s.chosen), empty = f.sub("StyleBoxEmpty", {}), values = { default_font_size: 10 };
      for (const kind of ["", "_focus", "_hover", "_pressed", "_hover_pressed"]) values[`Button/colors/font${kind}_color`] = color(s.text);
      values["Button/colors/font_disabled_color"] = color(s.text, 0.45);
      Object.assign(values, { "Button/styles/disabled": f.sub("StyleBoxFlat", { ...pad, bg_color: color(s.button, 0.35), ...edges(s.borderWidth, s.borderWidth ? s.borderWidth + 1 : 0), border_color: color(s.border, 0.5), ...corners }), "Button/styles/focus": empty, "Button/styles/hover": chosen, "Button/styles/normal": normal, "Button/styles/pressed": chosen, "Label/colors/font_color": color("#ffffff"), "Label/colors/font_outline_color": color(s.border), "Label/constants/outline_size": 4,
        "HSlider/styles/slider": f.sub("StyleBoxFlat", { content_margin_top: 2, content_margin_bottom: 2, bg_color: color(s.border), ...edges(1), border_color: color(s.button) }), "HSlider/styles/grabber_area": f.sub("StyleBoxFlat", { content_margin_top: 2, content_margin_bottom: 2, bg_color: color(s.chosen) }) });
      files["src/ui/theme.tres"] = f.toString("Theme", values);
    }
    const OVERLAYS = ["options", "controls"];
    for (const [id, s] of Object.entries(model.screens)) {
      const f = new File(), theme = f.ext("Theme", "src/ui/theme.tres"), root = { main: "Main", options: "Options", controls: "Controls", pause: "Pause", hud: "HUD", won: "Won", lost: "Lost" }[id];
      f.node(root, "CanvasLayer", undefined, { process_mode: OVERLAYS.includes(id) || id === "pause" ? 3 : undefined, layer: OVERLAYS.includes(id) ? 20 : id === "pause" ? 10 : undefined, script: id === "hud" ? undefined : f.script(id === "pause" ? "ui/pause.gd" : "ui/screen.gd"),
        ...(id !== "pause" && id !== "hud" && { music: stream(f, s.music), music_volume: s.music.id ? s.music.volume : undefined, sound: s.sound ? str(s.sound) : undefined }) }, { groups: OVERLAYS.includes(id) ? ["overlay"] : id === "pause" ? ["pause"] : undefined });
      const full = { offset_right: 320, offset_bottom: 180 }, b = s.background;
      if (b.kind === "world") world(f, b.world);
      if (b.kind === "color") f.node("Color", "ColorRect", ".", { ...full, color: color(b.color) });
      if (b.kind === "image" && b.image) f.node("Picture", "TextureRect", ".", { ...full, texture: image(f, b.image), expand_mode: 1, stretch_mode: 6 });
      if (b.dim > 0) f.node("Shade", "ColorRect", ".", { ...full, color: color("#191323", b.dim) });
      for (const e of s.elements) {
        const place = { offset_left: e.x, offset_top: e.y, offset_right: e.x + e.w, offset_bottom: e.y + e.h, theme };
        if (e.type === "text") f.node("Text", "Label", ".", { ...place, theme_override_colors_font: undefined, "theme_override_colors/font_color": color(e.color), "theme_override_colors/font_outline_color": color(e.outline), "theme_override_constants/outline_size": Math.max(3, Math.round(e.size / 3)),
          "theme_override_font_sizes/font_size": e.size, text: str(e.text), horizontal_alignment: e.align, vertical_alignment: 1, script: /\{\w+\}/.test(e.text) ? f.script("ui/counter.gd") : undefined });
        if (e.type === "button") f.node(name(e.action), "Button", ".", { ...place, "theme_override_font_sizes/font_size": e.size, text: str(e.text), script: f.script("ui/choice.gd"), action: str(e.action) });
        if (e.type === "image") f.node("Image", "TextureRect", ".", { ...place, theme: undefined, texture: texture(f, e.image), expand_mode: 1, stretch_mode: 5 });
        if (e.type === "hearts") f.node("Hearts", "HBoxContainer", ".", { ...place, theme: undefined, "theme_override_constants/separation": 0, script: f.script("ui/hearts.gd"), full: texture(f, e.full), empty: texture(f, e.empty) });
        if (e.type === "boss") f.node("Boss", "Control", ".", { ...place, script: f.script("ui/boss.gd"), color: color(e.color), back: color(model.style.border) });
        if (e.type === "volume") f.node(e.bus, "HSlider", ".", { ...place, script: f.script("ui/volume.gd"), bus: str(e.bus) });
        if (e.type === "fullscreen") f.node("Fullscreen", "CheckButton", ".", { ...place, script: f.script("ui/fullscreen.gd") });
        if (e.type === "keys") f.node("Keys", "ScrollContainer", ".", { ...place, script: f.script("ui/keys.gd"), waiting_text: str(e.text) });
      }
      files[`src/ui/${id}.tscn`] = f.toString();
    }
    }
    // ---------- controlos e sons ----------
    const n = model.controlNames, k = model.keys;
    controls([["move_left", n.left, k.left], ["move_right", n.right, k.right], ["jump", n.jump, k.jump], ...model.player.moves.map((m, i) => [`action_${i + 1}`, m.name, m.key]), ["pause", n.pause, k.pause]]);
    function controls(list) {
      const f = new File(), dict = o => `{\n${Object.entries(o).map(([a, b]) => `${str(a)}: ${b}`).join(",\n")}\n}`;
      files["src/core/controls.tres"] = (f.script("core/controls.gd"), f.toString("Resource", { class: "Controls", script: f.script("core/controls.gd"), actions: `[${list.map(([action, label, key]) => dict({ action: str(action), label: str(label), key: str(key) })).join(", ")}]`, smooth: model.smooth || undefined }));
      const g = new File(), sounds = Object.entries(model.sounds).filter(([, s]) => s.id && asset(s.id)).map(([event, s]) => `${str(event)}: ${dict({ stream: stream(g, s), volume: s.volume, bus: str(Model.EVENTS[event] ?? "SFX") })}`);
      files["src/core/sounds.tres"] = g.toString("Resource", { class: "SoundBank", script: g.script("core/sound_bank.gd"), sounds: `{\n${sounds.join(",\n")}\n}`, ...model.volumes });
    }
    return files;
  }
  return { build, File, str, color, name };
})();
