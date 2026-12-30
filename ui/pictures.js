"use strict";
// Imagens dos níveis, sem grelha nem marcas, para levar para a ferramenta Montra.
const Pictures = (() => {
  const W = 1280, H = 720, wait = ms => new Promise(r => setTimeout(r, ms));
  function flat(g, l, cx, cy) {
    const m = M(), zoom = 4, vw = W / zoom, vh = H / zoom, w = l.tiles[0].length * 16, h = l.tiles.length * 16, left = Math.round(Math.max(0, Math.min(w - vw, cx - vw / 2))), top = Math.round(h < vh ? h - vh : Math.max(0, Math.min(h - vh, cy - vh * .6))), world = Scenery.world(l.world), cells = Model.cells(l);
    const lists = { enemy: m.enemies, prop: m.props, trap: m.traps }, own = { player: { ...m.player, anim: m.player.anims.idle }, coin: m.coin, exit: m.exit, checkpoint: m.checkpoint }, thing = o => lists[o.type]?.find(t => t.id === o.ref) ?? own[o.type];
    g.setTransform(zoom, 0, 0, zoom, -left * zoom, -top * zoom); g.imageSmoothingEnabled = m.smooth; Scenery.background(g, world, left, top, vw, vh); for (const [x, y, column, row] of [...cells.decoration, ...cells.ground]) Scenery.tile(g, world, column, row, x * 16, y * 16);
    for (const type of ["prop", "trap", "coin", "checkpoint", "exit", "enemy", "player"]) for (const o of l.objects) if (o.type === type) { const t = thing(o), frame = Assets.frameAt(t?.anims?.idle ?? t?.anim, 0); if (frame) Assets.draw(g, frame, o.x * 16 + 8, (o.y + 1) * 16, { scale: t.size ?? 1, flip: type === "enemy" && ((o.dx || -1) > 0) === t.facesLeft }); }
  }
  function solid(g, l, yaw) {
    const m = M(), world = m.worlds.find(x => x.id === l.world) ?? m.worlds[0], cols = l.tiles[0].length, rows = l.tiles.length, tall = Math.max(1, ...[l, ...l.floors].flatMap(f => f.tiles.flatMap(r => [...r].map(Model3D.heightOf)))), pitch = .7, probe = Paint3D.view({ yaw, pitch, scale: 1 }), corners = [[0, 0], [cols, 0], [0, rows], [cols, rows]].flatMap(([x, z]) => [probe.at(x - .5, 0, z - .5), probe.at(x - .5, tall, z - .5)]), xs = corners.map(c => c[0]), ys = corners.map(c => c[1]), wide = Math.max(...xs) - Math.min(...xs), high = Math.max(...ys) - Math.min(...ys), scale = Math.min(W * .98 / wide, H * .94 / high) * 1.15;
    g.setTransform(1, 0, 0, 1, 0, 0); Paint3D.sky(g, W, H, world, true); const view = Paint3D.view({ yaw, pitch, scale, x: W / 2 - (Math.max(...xs) + Math.min(...xs)) / 2 * scale, y: H / 2 - (Math.max(...ys) + Math.min(...ys)) / 2 * scale });
    const things = l.objects.flatMap(o => { const t = Model3D.find(m, o); if (!t) return []; const { w, d } = Model3D.spread(m, o), long = o.type === "prop" && Figures.LIST[t.figure]?.stretch; return [{ o, thing: t, x: o.x + (long ? (w - 1) / 2 : 0), y: Model3D.y(l, o), z: o.z + (long ? (d - 1) / 2 : 0), w, d, turn: o.type === "player" ? Math.PI : 0, alpha: 1 }]; }); Paint3D.level(g, view, [{ tiles: l.tiles, thick: 0 }, ...l.floors], world, things, { picks: [], time: 0 });
  }
  /** [{ name, text, blob }], uma ou duas de cada nível, até quatro. */
  async function make() {
    const levels = M().levels.slice(0, 4), out = [], named = (l, i) => /^\d*$/.test(l.title ?? "") ? L("Nível {n}", "Level {n}", { n: i + 1 }) : l.title;
    const views = levels.flatMap((l, i) => { const name = named(l, i), p = l.objects.find(o => o.type === "player") ?? { x: 3, y: 5 }, w = l.tiles[0].length; if (is3d()) return [[name, g => solid(g, l, .45)], ...(levels.length === 1 ? [[`${name} (2)`, g => solid(g, l, .45 + Math.PI)]] : [])]; const at = x => { const y = l.tiles.findIndex((r, y) => y > 2 && r[x] === "#"); return y < 0 ? p.y : y - 1; }, far = [.5, .95].map(k => Math.round((w - 1) * k)).filter(x => x > p.x + 14); return [[name, g => flat(g, l, p.x * 16 + 72, p.y * 16)], ...(levels.length < 3 ? far.slice(0, 3 - levels.length) : []).map((x, n) => [`${name} (${n + 2})`, g => flat(g, l, x * 16, at(x) * 16)])]; }).slice(0, 4);
    for (const [name, paint] of views) { const c = el("canvas", { width: W, height: H }), g = c.getContext("2d"); paint(g); if (!is3d()) { await wait(250); paint(g); } let n = 2, own = name; while (out.some(o => o.name === own)) own = `${name} (${n++})`; out.push({ name: own, blob: await new Promise(r => c.toBlob(r, "image/png")) }); } // a primeira vez abre as imagens
    return out;
  }
  return { make };
})();
/** Leva as imagens e o nome para a Montra, que faz as capas, o vídeo e os textos. */
async function toShowcase() {
  settle(); notice(L("A tirar as imagens...", "Taking the pictures..."), 20000); const pics = await Pictures.make(), code = lang === "pt" ? "pt" : "en", T = (pt, en) => code === "pt" ? pt : en;
  const show = { name: M().project || L("O meu jogo", "My game"), languages: [code], controls: [[T("Setas ou WASD", "Arrows or WASD"), T("andar", "walk")], [T("Espaço", "Space"), T("saltar", "jump")]], tags: [T("jogo", "game"), T("plataformas", "platformer"), "godot"], shots: pics.map((p, i) => ({ name: p.name, image: `${i + 1}.png` })) };
  clearTimeout(saving); easytp.save(draftOf()); if (!await easytp.pass("showcase", show, Object.fromEntries(pics.map((p, i) => [`${i + 1}.png`, p.blob])))) notice(L("Não consegui passar para lá: este browser não deixa guardar. Experimenta fora do modo privado.", "I couldn't take it there: this browser won't store it. Try outside private mode."), 9000);
}
