"use strict";
// Transforma um jogo em 3D (model3d.js) em cenas e recursos do Godot. Os menus, as teclas e os sons são os mesmos do 2D (godot.js).
globalThis.Godot3D = (() => {
  const { File, str, color, name } = Godot, num = v => +Number(v).toFixed(4), v3 = (x, y, z) => `Vector3(${num(x)}, ${num(y)}, ${num(z)})`, at = (x, y, z) => `Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, ${num(x)}, ${num(y)}, ${num(z)})`;
  function build(model, { preview = false } = {}) {
    Figures.use(model.figures);
    return Godot.build(model, { preview, three({ files, stream, screens, controls }) {
      const FIGURES = "src/core/figures.tres", file = (id, t) => { const a = t.model && model.assets[t.model]; return a ? str(`res://${a.path}`) : undefined; };
      // ---------- as formas: uma entrada por cada coisa, já com as cores dela ----------
      const all = { player: model.player, coin: model.coin, exit: model.exit, checkpoint: model.checkpoint, seed: { figure: "seed", colors: {} }, ...Object.fromEntries(["enemies", "props", "traps"].flatMap(k => model[k].map(t => [`${k}/${t.id}`, t]))) };
      const list = Object.entries(all).map(([id, t]) => `${str(id)}: [\n${Figures.parts(t).map(([shape, c, ...rest]) => `[${str(shape)}, ${color(c)}, ${rest.map(v => typeof v === "string" ? str(v) : num(v)).join(", ")}]`).join(",\n")}\n]`);
      { const f = new File(); files[FIGURES] = f.toString("Resource", { class: "Figures", script: f.script("core/figures.gd"), parts: `{\n${list.join(",\n")}\n}` }); }
      const figure = (f, id, t, parent = ".", values = {}) => f.node("Figure", "Node3D", parent, { transform: t.size && t.size !== 1 ? `Transform3D(${t.size}, 0, 0, 0, ${t.size}, 0, 0, 0, ${t.size}, 0, 0, 0)` : undefined, script: f.script("world/figure.gd"), kind: str(id), model: file(id, t), tall: t.model ? num(Figures.tall(t)) : undefined, ...values });
      const box = (f, w, h, d, y = h / 2, parent = ".", x = 0, z = 0) => f.node("Shape", "CollisionShape3D", parent, { transform: at(x, y, z), shape: f.sub("BoxShape3D", { size: v3(w, h, d) }) });
      const capsule = (f, r, h) => f.node("Shape", "CollisionShape3D", ".", { transform: at(0, h / 2, 0), shape: f.sub("CapsuleShape3D", { radius: num(r), height: num(Math.max(h, r * 2)) }) });

      // ---------- boneco ----------
      {
        const p = model.player, f = new File(), action = id => { const i = p.moves.findIndex(m => m.id === id); return i < 0 ? undefined : str(`action_${i + 1}`); };
        f.node("Player", "CharacterBody3D", undefined, { collision_layer: 2, collision_mask: 1, floor_snap_length: .25, script: f.script("characters/player.gd"), max_health: p.health, speed: p.speed, jump_height: p.jump, jump_time: p.jumpTime, extra_jumps: p.extraJumps, safe_time: p.safeTime, attack_action: action("attack"), dash_action: action("dash") }, { groups: ["player"] });
        capsule(f, .32, 1.05);
        figure(f, "player", p);
        f.node("Reach", "Area3D", ".", { collision_layer: 0, collision_mask: 5, monitorable: false });
        f.node("Shape", "CollisionShape3D", "Reach", { transform: at(0, .5, 0), shape: f.sub("CylinderShape3D", { height: 1.2, radius: 1.25 }) });
        f.node("Camera", "Node3D", ".", { script: f.script("characters/follow_camera.gd"), distance: p.cameraDistance, follows: p.cameraFollows ? .7 : 0, first_person: p.firstPerson || undefined, switches: p.viewSwitch ? undefined : false, hint: str((Model3D.TEXTS[model.language] ?? Model3D.TEXTS.en).hint.split(p.viewSwitch ? "\n" : /(?<=\.) /)[0]) });
        files["src/characters/player.tscn"] = f.toString();
      }
      for (const e of model.enemies) {
        const f = new File();
        f.node(name(e.id), "CharacterBody3D", undefined, { collision_layer: 4, collision_mask: 1, script: f.script("characters/enemy.gd"), title: str(e.name), max_health: e.health, speed: e.speed, behaviour: e.behaviour, sight: e.sight, can_be_stomped: e.stompable, damage: e.damage, shoots: e.shoots, every: e.every, ...(e.boss && { boss: true, phases: e.phases, rage: e.rage }), radius: num(e.radius * e.size), tall: num(e.height * e.size) }, { groups: ["enemies"] });
        capsule(f, e.radius * e.size, e.height * e.size);
        figure(f, `enemies/${e.id}`, e);
        files[`src/characters/enemies/${e.id}.tscn`] = f.toString();
      }
      for (const p of model.props) {
        const f = new File(), flat = Figures.LIST[p.figure]?.stretch;
        f.node(name(p.id), "AnimatableBody3D", undefined, { collision_layer: p.solid ? 1 : 0, collision_mask: 0, script: f.script("world/prop.gd"), speed: p.speed, pause: p.pause, breaks: p.breaks || undefined });
        if (p.solid) box(f, p.w * (flat ? 1 : p.size), p.h * p.size, p.d * (flat ? 1 : p.size), flat ? -p.h / 2 : undefined);
        figure(f, `props/${p.id}`, flat ? { ...p, size: 1 } : p, ".", flat ? { stretch: v3(p.w, 1, p.d) } : {});
        files[`src/world/props/${p.id}.tscn`] = f.toString();
      }
      for (const t of model.traps) {
        const f = new File();
        f.node(name(t.id), "Area3D", undefined, { collision_layer: 8, collision_mask: 2, script: f.script("world/trap.gd"), damage: t.damage, launch: t.launch || undefined, speed: t.speed, time_on: t.timeOn || undefined, time_off: t.timeOn ? t.timeOff : undefined });
        box(f, t.w * t.size, t.h * t.size, t.d * t.size);
        figure(f, `traps/${t.id}`, t);
        files[`src/world/traps/${t.id}.tscn`] = f.toString();
      }
      for (const [id, w, h] of [["coin", .75, 1.1], ["exit", .9, 2], ["checkpoint", .9, 1.6]]) {
        const f = new File();
        f.node(name(id), "Area3D", undefined, { collision_layer: 8, collision_mask: 2, script: f.script(`world/${id}.gd`) });
        box(f, w, h, w); figure(f, id, model[id]);
        files[`src/world/${id}.tscn`] = f.toString();
      }
      { const f = new File(); f.node("Seed", "Area3D", undefined, { collision_layer: 0, collision_mask: 3, script: f.script("world/seed.gd") }); box(f, .3, .3, .3, .18); figure(f, "seed", { size: 1 }); files["src/world/seed.tscn"] = f.toString(); }

      // ---------- mundos e níveis ----------
      const world = id => model.worlds.find(w => w.id === id) ?? model.worlds[0];
      for (const w of model.worlds) { const f = new File(); files[`src/world/scenery/${w.id}.tres`] = f.toString("Resource", { class: "Scenery", script: f.script("core/scenery.gd"), ...Object.fromEntries([["ground", "ground"], ["ground2", "ground2"], ["side", "side"], ["deep", "deep"], ["water", "water"], ["sky_top", "skyTop"], ["sky_low", "skyLow"], ["hills", "hills"], ["sun", "sun"]].map(([key, own]) => [key, color(w[own])])), around: w.around || undefined }); }
      const scenery = (f, id) => f.ext("Resource", `src/world/scenery/${world(id).id}.tres`), rows = list => `PackedStringArray(${list.map(str).join(", ")})`;
      const PATHS = { player: () => "src/characters/player.tscn", enemy: r => `src/characters/enemies/${r}.tscn`, prop: r => `src/world/props/${r}.tscn`, trap: r => `src/world/traps/${r}.tscn`, coin: () => "src/world/coin.tscn", exit: () => "src/world/exit.tscn", checkpoint: () => "src/world/checkpoint.tscn" };
      const GROUPS = { player: ".", coin: "Coins", exit: "Exits", checkpoint: "Checkpoints", enemy: "Enemies", prop: "Props", trap: "Traps" };
      model.levels.forEach((l, index) => {
        const f = new File();
        f.node(`Level${index + 1}`, "Node3D", undefined, { script: f.script("levels/level.gd"), title: str(l.title), scenery: scenery(f, l.world), music: stream(f, l.music), music_volume: l.music.id ? l.music.volume : undefined });
        f.node("Ground", "StaticBody3D", ".", { collision_layer: 17, collision_mask: 0, script: f.script("world/ground.gd"), rows: rows(l.tiles), scenery: scenery(f, l.world) });
        l.floors.forEach((floor, i) => f.node(`Floor${i + 1}`, "StaticBody3D", ".", { collision_layer: 17, collision_mask: 0, script: f.script("world/ground.gd"), rows: rows(floor.tiles), thick: num(floor.thick), scenery: scenery(f, l.world) }));
        for (const group of ["Props", "Traps", "Coins", "Checkpoints", "Exits", "Enemies"]) f.node(group, "Node3D", ".");
        for (const type of ["prop", "trap", "coin", "checkpoint", "exit", "enemy", "player"]) for (const o of l.objects) {
          const t = o.type === type && Model3D.find(model, o); if (!t) continue;
          const { w, d } = Model3D.spread(model, o), flat = type === "prop" && Figures.LIST[t.figure]?.stretch, x = o.x + (flat ? (w - 1) / 2 : 0), z = o.z + (flat ? (d - 1) / 2 : 0), own = flat && (w !== t.w || d !== t.d), travels = o.dx || o.dy || o.dz;
          const id = f.node(name(o.ref || type), "", GROUPS[type], { transform: at(x, Model3D.y(l, o) + (type === "player" ? .05 : 0), z), travel: travels && ["enemy", "prop", "trap"].includes(type) ? v3(o.dx, o.dy, o.dz) : undefined, destination: type === "exit" && o.to >= 0 ? o.to : undefined, delay: type === "trap" && o.delay ? o.delay : undefined }, { instance: f.ext("PackedScene", PATHS[type](o.ref)) });
          if (own) { // uma plataforma com outra largura: muda-se a forma e o desenho só nesta
            f.nodes.push(`[node name="Shape" parent="Props/${id}" index="0"]\nshape = ${f.sub("BoxShape3D", { size: v3(w, t.h, d) })}\n`, `[node name="Figure" parent="Props/${id}" index="1"]\nstretch = ${v3(w, 1, d)}\n`);
            f.edited = [...f.edited ?? [], `Props/${id}`];
          }
        }
        for (const path of f.edited ?? []) f.nodes.push(`[editable path="${path}"]\n`);
        files[`src/levels/level_${index + 1}.tscn`] = f.toString();
      });

      // ---------- menus: por trás há uma ilha a sério ----------
      {
        const f = new File();
        f.node("Scene", "Node3D", undefined, { script: f.script("ui/menu_view.gd") });
        f.node("Ground", "StaticBody3D", ".", { script: f.script("world/ground.gd"), rows: rows(["...22..", "..2222.", ".112221", ".111111", ".111111", "..1111.", "...11.."]) });
        for (const [id, type, x, y, z] of [["player", "", 3, 1, 3.6], ["coin", "", 1.4, 1, 4], ["coin", "", 4.6, 1, 4.2], [`enemies/${model.enemies[0]?.id}`, "", 4.9, 1, 2.6]]) if (list.some(t => t.startsWith(str(id)))) f.node("Figure", "Node3D", ".", { transform: at(x, y, z), script: f.script("world/figure.gd"), kind: str(id), ...(id === "player" && model.player.model && { model: file(id, model.player), tall: num(Figures.tall(model.player)) }) });
        files["src/ui/menu_view.tscn"] = f.toString();
      }
      screens((f, id) => f.node("Scene", "", ".", { scenery: scenery(f, id) }, { instance: f.ext("PackedScene", "src/ui/menu_view.tscn") }));
      const n = model.controlNames, k = model.keys;
      controls([["move_up", n.up, k.up], ["move_down", n.down, k.down], ["move_left", n.left, k.left], ["move_right", n.right, k.right], ["jump", n.jump, k.jump], ...model.player.moves.map((m, i) => [`action_${i + 1}`, m.name, m.key]), ["turn_left", n.turn_left, k.turn_left], ["turn_right", n.turn_right, k.turn_right], ["look_up", n.look_up, k.look_up], ["look_down", n.look_down, k.look_down], ...(model.player.viewSwitch ? [["view", n.view, k.view]] : []), ["pause", n.pause, k.pause]]);
      return files;
    } });
  }
  return { build };
})();
