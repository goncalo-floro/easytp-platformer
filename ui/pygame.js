"use strict";
// Transforma o jogo (model.js) nos ficheiros de data/ que a versão em Pygame lê. O código dela está em bases/pygame.
globalThis.Pygame = (() => {
  const snake = key => key.replace(/[A-Z]/g, c => "_" + c.toLowerCase());
  /** JSON arrumado: o que cabe numa linha fica numa linha. */
  function text(value, pad = "") {
    if (value === null || typeof value !== "object") return JSON.stringify(value);
    const list = Array.isArray(value), [open, close] = list ? "[]" : "{}", write = inner => list ? value.map(v => text(v, inner)) : Object.entries(value).map(([k, v]) => `${JSON.stringify(k)}: ${text(v, inner)}`);
    const flat = open + write(pad + "  ").join(", ") + close;
    return !flat.includes("\n") && (flat === open + close || pad && flat.length + pad.length < 150) ? flat : `${open}\n${write(pad + "  ").map(line => `${pad}  ${line}`).join(",\n")}\n${pad}${close}`;
  }

  /** {caminho: texto} de data/. wrap troca um número por uma opção do tool.json, no jogo de exemplo. */
  function build(model, { wrap = (_, value) => value } = {}) {
    const files = {}, asset = id => id ? Model.asset(model, id) : null;
    const put = (path, value) => { files[`data/${path}.json`] = text(value) + "\n"; };
    const frame = f => f && asset(f.image) ? [asset(f.image).path, f.i, f.n] : null;
    const anim = (a, loop = a.loop) => ({ fps: a.fps, loop: Boolean(loop), frames: a.frames.map(frame).filter(Boolean) });
    const sound = s => s?.id && asset(s.id) ? { file: asset(s.id).path, volume: s.volume ?? 1 } : null;
    const env = e => Object.fromEntries(Object.entries(e).map(([k, v]) => [snake(k), v]));
    const impact = v => ({ damage: v.damage, knockback: [v.kx, v.ky], stun: v.stun, root: v.root, slow: v.slow, slow_speed: v.slowSpeed });
    const rename = (thing, own = {}) => ({ ...Object.fromEntries(Object.entries(thing).filter(([k]) => k !== "id").map(([k, v]) => [snake(k), v])), ...own });
    const effect = (e, index) => ({ frame: index, ...(e.hits && { hitbox: [e.x, e.y, e.w, e.h], ...impact(e) }), ...(e.projectile && { projectile: e.projectile, projectile_position: [e.px, e.py] }), ...(e.moves && { velocity: [e.vx, e.vy] }), ...(e.particles && { particles: e.particles }), ...(sound(e.sound) && { sound: sound(e.sound) }) });
    const character = (c, isPlayer, own) => rename(c, { anims: Object.fromEntries(Object.entries(c.anims).filter(([, a]) => a?.frames.length).map(([k, a]) => [k, anim(a)])),
      moves: c.moves.map(m => { const { key, range, ...rest } = m; return { id: m.id, ...rename(rest, { ...(isPlayer ? {} : { range }), anim: anim(m.anim, false), effects: m.effects.slice(0, m.anim.frames.length).map(effect).filter(e => Object.keys(e).length > 1) }) }; }), ...own });

    const p = model.player;
    put("player", character(p, true, { health: wrap("lives", p.health), speed: wrap("speed", p.speed), jump: wrap("jump", p.jump), extra_jumps: wrap("double-jump", p.extraJumps), wall_jump: wrap("wall-jump", p.wallJump) }));
    for (const e of model.enemies) put(`enemies/${e.id}`, character(e, false, { contact: e.contact ? impact(e.contact) : null, hurt_sound: sound(e.hurtSound), die_sound: sound(e.dieSound) }));
    for (const x of model.projectiles) put(`projectiles/${x.id}`, rename(x, { anim: anim(x.anim), impact: impact(x.impact) }));
    for (const x of model.particles) put(`particles/${x.id}`, rename(x, { image: frame(x.image), amount: Math.max(1, Math.round(x.amount)) }));
    for (const x of model.props) put(`props/${x.id}`, rename(x, { anim: anim(x.anim, true) }));
    for (const x of model.traps) put(`traps/${x.id}`, rename(x, { anim: anim(x.anim, true), off: anim(x.off, true), impact: impact(x.impact), sound: sound(x.sound) }));
    for (const id of ["coin", "exit", "checkpoint"]) put(id, { size: model[id].size, anim: anim(model[id].anim, true), ...(model[id].off && { off: anim(model[id].off, true) }) });
    for (const w of model.worlds) put(`worlds/${w.id}`, { name: w.name, ...Object.fromEntries(["tiles", "sky", "far", "near"].map(part => [part, asset(w[part])?.path ?? null])) });
    const world = id => (model.worlds.find(w => w.id === id) ?? model.worlds[0]).id, KNOWN = { enemy: model.enemies, prop: model.props, trap: model.traps };
    model.levels.forEach((l, i) => put(`levels/level_${i + 1}`, { title: l.title, world: world(l.world), music: sound(l.music), env: env(l.env), particles: l.particles || null, tiles: l.tiles, zones: l.zones.map(z => ({ ...z, env: env(z.env) })),
      objects: l.objects.filter(o => !KNOWN[o.type] || KNOWN[o.type].some(k => k.id === o.ref)).map(o => ({ type: o.type, ...(KNOWN[o.type] && { ref: o.ref }), x: o.x, y: o.y, ...(KNOWN[o.type] && (o.dx || o.dy) && { dx: o.dx, dy: o.dy }), ...(o.type === "exit" && o.to >= 0 && { to: o.to }), ...(o.type === "trap" && o.delay && { delay: o.delay }) })) }));
    for (const [id, s] of Object.entries(model.screens)) put(`screens/${id}`, { background: { ...s.background, world: world(s.background.world), image: asset(s.background.image)?.path ?? null }, music: sound(s.music), sound: s.sound || null,
      elements: s.elements.map(e => e.type === "image" ? { ...e, image: frame(e.image) } : e.type === "hearts" ? { ...e, full: frame(e.full), empty: frame(e.empty) } : e) });
    const n = model.controlNames, k = model.keys;
    put("game", { smooth: model.smooth, style: env(model.style), volumes: model.volumes,
      controls: [["move_left", n.left, k.left], ["move_right", n.right, k.right], ["jump", n.jump, k.jump], ...p.moves.map((m, i) => [`action_${i + 1}`, m.name, m.key]), ["pause", n.pause, k.pause]].map(([action, label, key]) => ({ action, label, key })),
      sounds: Object.fromEntries(Object.entries(model.sounds).filter(([, s]) => sound(s)).map(([event, s]) => [event, { ...sound(s), track: (Model.EVENTS[event] ?? "SFX").toLowerCase() }])) });
    return files;
  }
  return { build };
})();
