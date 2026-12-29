"use strict";
// As imagens que vêm com a ferramenta, e as imagens e os sons da pessoa, que ficam no sítio deles no computador.
globalThis.Assets = (() => {
  const images = new Map(), sounds = new Map(), versions = new Map(), HEROES = {};
  const hero = name => HEROES[name] ??= { ...Model.BUILTIN.player, src: `../extras/hero/${name}/assets/sprites/player.png`, hero: name };
  let current = null; // o jogo aberto
  const use = model => { current = model; };
  const get = id => id === "player" && current ? hero(current.hero) : Model.asset(current, id);
  function source(asset) {
    if (asset.src) return asset.src;
    const url = easytp.url(asset.file);
    return url.startsWith("blob:") ? url : `${url}?${versions.get(asset.file) ?? 0}`; // um blob já muda de endereço sozinho
  }

  /** Um <img> para desenhar já, mesmo que ainda esteja a carregar. */
  function image(id) {
    const asset = typeof id === "string" ? get(id) : id;
    if (!asset || (!asset.src && !asset.file)) return null;
    const src = source(asset);
    if (!images.has(src)) { const img = new Image(); img.crossOrigin = "anonymous"; img.src = src; images.set(src, img); }
    return images.get(src);
  }
  const ready = img => Boolean(img?.complete && img.naturalWidth);
  async function bitmap(asset) { const img = image(asset); await img.decode(); return img; }
  /** Todos os pontos da imagem, com 4 bytes cada um. */
  async function pixels(asset) {
    const canvas = Object.assign(document.createElement("canvas"), { width: asset.w, height: asset.h }), g = canvas.getContext("2d");
    g.drawImage(await bitmap(asset), 0, 0);
    return new Uint8Array(g.getImageData(0, 0, asset.w, asset.h).data.buffer);
  }
  async function bytes(asset) { const r = await fetch(source(asset)); if (!r.ok) throw new Error(asset.name); return new Uint8Array(await r.arrayBuffer()); }
  function audio(asset) {
    const src = source(asset);
    if (!sounds.has(src)) sounds.set(src, bytes(asset).then(b => new OfflineAudioContext(1, 1, 44100).decodeAudioData(b.buffer)));
    return sounds.get(src);
  }

  /** Junta um ficheiro ao jogo e devolve o id. Guarda só a referência: o ficheiro é copiado quando se cria o projeto. */
  async function add(model, { file, name }, kind, track = "sfx") {
    const known = Object.values(model.assets).find(a => a.file === file && a.kind === kind);
    if (known) return known.id;
    const label = name.replace(/\.[^.]*$/, ""), extension = name.slice(label.length).toLowerCase(), id = Model.slug(label, [...Object.keys(model.assets), ...Object.keys(Model.BUILTIN)]);
    const asset = { id, kind, name: label, from: name, path: `assets/${kind === "image" ? "sprites" : kind === "model" ? "models" : `audio/${track}`}/${id}${extension}`, file };
    if (!await load(asset)) throw new Error("type");
    if (kind === "image" && (asset.w > 4096 || asset.h > 4096)) throw new Error("big");
    model.assets[id] = asset;
    return id;
  }
  /** Volta a ler o ficheiro, que pode ter mudado ou desaparecido. Diz se o conseguiu abrir. */
  async function load(asset) {
    if (!asset.file) return false;
    versions.set(asset.file, (versions.get(asset.file) ?? 0) + 1);
    try {
      if (asset.kind === "image") { const img = await bitmap(asset); asset.w = img.naturalWidth; asset.h = img.naturalHeight; } else if (asset.kind === "model") { const b = await bytes(asset); if (b.length > 20971520 || String.fromCharCode(...b.slice(0, 4)) !== "glTF") return false; } else await audio(asset);
      return true;
    } catch { return false; }
  }
  /** Os ficheiros usados que já não estão onde estavam. */
  async function lost(model) {
    await easytp.refresh();
    const all = Object.values(used(model)), found = await Promise.all(all.map(load));
    return all.filter((_, i) => !found[i]);
  }
  /** Tira do jogo o que já ninguém usa. */
  function used(model) {
    const { assets, ...rest } = model, text = JSON.stringify(rest);
    return Object.fromEntries(Object.entries(assets).filter(([id]) => text.includes(`"${id}"`)));
  }

  let playing = null;
  async function listen(ref) {
    playing?.stop(); playing = null;
    const asset = ref?.id && get(ref.id);
    if (!asset) return;
    const context = listen.context ??= new AudioContext(), node = context.createBufferSource(), gain = context.createGain();
    await context.resume();
    node.buffer = await audio(asset);
    gain.gain.value = ref.volume ?? 1;
    node.connect(gain).connect(context.destination);
    node.start(0, 0, 8);
    playing = node;
  }

  /** Desenha um quadro {image, i, n} com os pés em (x, y). */
  function draw(g, frame, x, y, { scale = 1, flip = false, center = false, alpha = 1 } = {}) {
    const asset = frame && get(frame.image), img = asset && image(asset);
    if (!ready(img)) return;
    const w = Math.floor(asset.w / frame.n), h = asset.h;
    g.save();
    g.globalAlpha *= alpha;
    g.translate(x, y);
    g.scale(flip ? -scale : scale, scale);
    g.drawImage(img, frame.i * w, 0, w, h, -w / 2, center ? -h / 2 : -h, w, h);
    g.restore();
  }
  const frameAt = (anim, clock) => { const f = anim?.frames; return f?.length ? f[Math.floor(clock * anim.fps) % f.length] : null; };
  const size = frame => { const a = frame && get(frame.image); return a ? [Math.floor(a.w / frame.n), a.h] : [16, 16]; };
  return { use, get, hero, image, ready, bitmap, pixels, bytes, audio, add, load, lost, used, listen, draw, frameAt, size };
})();
