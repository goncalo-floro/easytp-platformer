"use strict";
// As imagens e os sons: os que vêm com a ferramenta e os que a pessoa junta.
globalThis.Assets = (() => {
  const images = new Map(), sounds = new Map(), HEROES = {};
  const hero = name => HEROES[name] ??= { ...Model.BUILTIN.player, src: `../extras/hero/${name}/assets/sprites/player.png`, hero: name };
  let current = null; // o jogo aberto
  const use = model => { current = model; };
  const get = id => id === "player" && current ? hero(current.hero) : Model.asset(current, id);
  const source = asset => asset.data ?? asset.src;

  /** Um <img> para desenhar já, mesmo que ainda esteja a carregar. */
  function image(id) {
    const asset = typeof id === "string" ? get(id) : id;
    if (!asset) return null;
    const src = source(asset);
    if (!images.has(src)) { const img = new Image(); img.crossOrigin = "anonymous"; img.src = src; images.set(src, img); }
    return images.get(src);
  }
  const ready = img => Boolean(img?.complete && img.naturalWidth);
  async function bitmap(asset) { const img = image(asset); await img.decode(); return img; }
  async function bytes(asset) { return new Uint8Array(await (await fetch(source(asset))).arrayBuffer()); }
  function audio(asset) {
    const src = source(asset);
    if (!sounds.has(src)) sounds.set(src, bytes(asset).then(b => new OfflineAudioContext(1, 1, 44100).decodeAudioData(b.buffer)));
    return sounds.get(src);
  }

  const read = file => new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = () => reject(r.error); r.readAsDataURL(file); });
  const EXTENSIONS = { image: { "image/png": "png", "image/webp": "webp", "image/jpeg": "jpg" }, sound: { "audio/wav": "wav", "audio/x-wav": "wav", "audio/wave": "wav", "audio/ogg": "ogg", "application/ogg": "ogg", "video/ogg": "ogg", "audio/mpeg": "mp3", "audio/mp3": "mp3" } };
  /** Junta um ficheiro ao jogo e devolve o id. */
  async function add(model, file, kind) {
    const extension = EXTENSIONS[kind][file.type] ?? (kind === "sound" ? /\.(wav|ogg|mp3)$/i.exec(file.name)?.[1].toLowerCase() : undefined);
    if (!extension) throw new Error("type");
    const label = file.name.replace(/\.[^.]*$/, ""), id = Model.slug(label, [...Object.keys(model.assets), ...Object.keys(Model.BUILTIN)]);
    const asset = { id, kind, name: label, path: `assets/${kind === "image" ? "sprites" : "sounds"}/${id}.${extension}`, data: await read(file) };
    if (kind === "image") {
      const img = await bitmap(asset);
      if (img.naturalWidth > 4096 || img.naturalHeight > 4096) throw new Error("big");
      Object.assign(asset, { w: img.naturalWidth, h: img.naturalHeight });
    } else await audio(asset);
    model.assets[id] = asset;
    return id;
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
  return { use, get, hero, image, ready, bitmap, bytes, audio, add, used, listen, draw, frameAt, size };
})();
